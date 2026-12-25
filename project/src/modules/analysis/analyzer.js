// Orchestrates Session 3: metrics → recognition → rep counters → form feedback.
// Pure logic (no DOM, no MediaPipe import) so it can be unit-tested with simulated landmarks.
import { LM, REPS, FORM, VISIBILITY } from './config.js';
import { MetricsEngine } from './metrics.js';
import { ExerciseRecognizer, ARM_EXERCISES, EXERCISES, EXERCISE_NAMES } from './recognition.js';
import { RepCounter, CurlCounter } from './repCounter.js';
import { RepRecorder, evaluateRep, LiveCue, Cooldown, MESSAGES } from './formFeedback.js';

const ROW_LABELS = {
  squat: ['Knee Flexion', 'Hip Angle', 'Torso Lean'],
  pushup: ['Elbow Angle', 'Shoulder Angle', 'Body Line'],
  lunge: ['Front Knee', 'Rear Knee', 'Torso Lean'],
  raise: ['Left Shoulder', 'Right Shoulder', 'Torso Lean'],
  curl: ['Left Elbow', 'Right Elbow', 'Torso Lean'],
};
const UPRIGHT_MAX_TILT = 75; // gating for the squat/lunge counters (deep forward lean still counts)
const PUSHUP_MIN_TILT = 45;  // gating for the push up counter (also needs straight legs)
const PUSHUP_LEGS_STRAIGHT = 135; // knee angle above this = legs straight (not a squat/lunge)

// Leg exercises use one counter; arm exercises use one per arm so alternating or one-arm reps count.
const TRACKS = EXERCISES.flatMap((ex) => (ARM_EXERCISES.includes(ex) ? ['L', 'R'].map((side) => ({ key: ex + side, ex, side })) : [{ key: ex, ex, side: null }]));
const BOTH_ARMS_MS = 700; // both arms finishing this close together is one rep
const SHALLOW = { raise: MESSAGES.higher, curl: MESSAGES.curlUp };

const emptyTally = () => ({ reps: [], left: 0, right: 0 });

/** True when this arm is doing something other than a curl, e.g. putting an earphone in. */
function isNotCurl(lm, size, m, s) {
  if (!m || !lm) return false;
  if (m[`shoulder${s}`] > FORM.curl.armAwayMax) return true;
  const sh = lm[LM[`${s.toLowerCase()}Sh`]], hip = lm[LM[`${s.toLowerCase()}Hip`]], wr = lm[LM[`${s.toLowerCase()}Wr`]];
  const seen = (p) => p && (p.visibility ?? 1) >= VISIBILITY.min;
  const dist = (a, b) => Math.hypot((a.x - b.x) * size.w, (a.y - b.y) * size.h);
  if (![sh, hip, wr].every(seen)) return false;
  return [lm[7], lm[8]].some((ear) => seen(ear) && dist(wr, ear) < FORM.curl.earNearMax * dist(sh, hip));
}

export class WorkoutAnalyzer {
  constructor() {
    this.metrics = new MetricsEngine();
    this.recognizer = new ExerciseRecognizer();
    this.counters = Object.fromEntries(TRACKS.map((k) => [k.key, k.ex === 'curl' ? new CurlCounter() : new RepCounter(k.ex)]));
    this.recorders = Object.fromEntries(TRACKS.map((k) => [k.key, Object.assign(new RepRecorder(k.ex), { side: k.side })]));
    this.live = new LiveCue();
    this.cool = new Cooldown();
    this.tallies = Object.fromEntries(EXERCISES.map((e) => [e, emptyTally()]));
    this.rec = { exercise: null, confidence: 0, status: 'no-pose', evidence: {} };
    /** When false (e.g. during rest) reps are tracked but never committed or reported. */
    this.countingEnabled = true;
    /** Exercise chosen by the user, or null for automatic recognition. */
    this.selected = null;
  }

  select(exercise) { this.selected = EXERCISES.includes(exercise) ? exercise : null; this.pause(); }

  /** Pause / lost camera: drop in-progress state but keep the counted reps. */
  pause() {
    this.metrics.reset(); this.recognizer.reset(); this.live.reset(); this.cool.reset();
    TRACKS.forEach(({ key }) => { this.counters[key].reset(); this.recorders[key].reset(); });
    this.lastArm = null;
    this.rec = { exercise: null, confidence: 0, status: 'no-pose', evidence: {} };
  }
  /** New session: also clears tallies. */
  resetAll() { this.pause(); this.tallies = Object.fromEntries(EXERCISES.map((e) => [e, emptyTally()])); }

  signals(m) {
    if (!m) return {};
    const upright = m.tilt != null && m.tilt <= UPRIGHT_MAX_TILT;
    const armsOk = m.tilt != null && m.tilt <= 45 && (m.kneeMin == null || m.kneeMin >= 145);
    const raise = (v) => (armsOk && v != null ? 180 - v : null);
    return {
      raiseL: raise(m.shoulderL), raiseR: raise(m.shoulderR),
      curlL: armsOk ? m.elbowL : null, curlR: armsOk ? m.elbowR : null,
      squat: upright ? m.knee.value : null,
      lunge: upright ? m.kneeMin : null,
      pushup: m.tilt != null && m.tilt >= PUSHUP_MIN_TILT && (m.kneeMin == null || m.kneeMin >= PUSHUP_LEGS_STRAIGHT) ? m.elbow.value : null,
    };
  }

  /**
   * @param {object[]|null} landmarks normalised MediaPipe landmarks (first pose) or null
   * @param {{w:number,h:number}} size video size in px   @param {number} t timestamp ms
   */
  update(landmarks, size, t) {
    const m = this.metrics.compute(landmarks, size.w, size.h, t);
    const rec = this.selected
      ? { exercise: this.selected, confidence: 1, status: 'recognised', evidence: {} }
      : this.recognizer.update(m, t);
    this.rec = rec;
    const sig = this.signals(m);
    let notCurl = false;
    for (const s of ['L', 'R']) {
      if (!isNotCurl(landmarks, size, m, s)) continue;
      notCurl = true; sig[`curl${s}`] = null;
      this.counters[`curl${s}`].reset(); this.recorders[`curl${s}`].reset();
    }
    const feed = [];

    for (const { key, ex, side } of TRACKS) {
      const counter = this.counters[key];
      const ev = counter.update(sig[key] ?? null, t);
      const recorder = this.recorders[key];
      if (ev?.type === 'start') recorder.reset();
      if (m && counter.state !== 'top') recorder.add(m, sig[key], REPS[ex].bottomAngle);
      if (!ev || ev.type === 'start') continue;
      const active = rec.exercise === ex;
      if (!this.countingEnabled) continue;
      if (ev.type === 'rep' && active) {
        if (side && this.lastArm?.ex === ex && this.lastArm.side !== side && t - this.lastArm.t < BOTH_ARMS_MS) continue;
        if (side) this.lastArm = { ex, side, t };
        if (ex === 'curl') recorder.startAngle = ev.startAngle;
        feed.push(this._commitRep(ex, ev, recorder, t));
      } else if (ev.type === 'partial' && active && ev.reason === 'shallow' && this.cool.allow('shallow', t)) {
        feed.push({ kind: 'partial', ok: false, title: SHALLOW[ex] ?? MESSAGES.shallow, detail: 'Partial rep, not counted' });
      }
    }

    const ex = rec.exercise;
    const keys = TRACKS.filter((k) => k.ex === ex).map((k) => k.key);
    const state = keys.map((k) => this.counters[k].state).find((v) => v !== 'top') ?? (ex ? 'top' : null);
    const moving = ex ? state !== 'top' : false;
    const cue = this.live.update(ex, m, ex ? sig[ex] ?? null : null, ex ? REPS[ex].bottomAngle : 0, moving);
    let liveCue = null;
    if (cue && !(ex === 'curl' && notCurl) && this.cool.allow(`live:${cue.id}`, t)) feed.push({ kind: 'cue', ok: false, title: cue.text, detail: 'Live check' });
    if (cue && !(ex === 'curl' && notCurl)) liveCue = cue;

    return {
      m, selected: this.selected, exercise: ex, exerciseName: ex ? EXERCISE_NAMES[ex] : null,
      confidence: rec.confidence, status: rec.status,
      rows: this._rows(ex, m), annotations: this._annotations(ex, m),
      state,
      tally: ex ? this.tallies[ex] : null, tallies: this.tallies,
      cue: liveCue, feed,
    };
  }

  _commitRep(ex, ev, recorder, t) {
    const verdict = evaluateRep(ex, recorder, ev.minAngle);
    const tally = this.tallies[ex];
    const side = ex === 'lunge' ? recorder.frontSide : null;
    if (side === 'L') tally.left++; else if (side === 'R') tally.right++;
    const rep = { n: tally.reps.length + 1, verdict: verdict.verdict, score: verdict.score, side, minAngle: ev.minAngle, issues: verdict.issues.map((i) => i.id) };
    tally.reps.push(rep);
    const sideTxt = side ? ` · ${side === 'L' ? 'left' : 'right'} leg forward` : '';
    if (verdict.verdict === 'valid') {
      return { kind: 'rep', exercise: ex, ok: true, title: `Rep ${rep.n} · Good form`, detail: verdict.passes.slice(0, 2).join(' · ') + sideTxt, rep };
    }
    if (verdict.verdict === 'incorrect') {
      const rest = verdict.issues.slice(1).map((i) => i.text).join(' · ');
      return { kind: 'rep', exercise: ex, ok: false, title: verdict.issues[0].text, detail: `Rep ${rep.n}${rest ? ' · ' + rest : ''}${sideTxt}`, rep };
    }
    return { kind: 'rep', exercise: ex, ok: null, title: `Rep ${rep.n} counted`, detail: 'Form not checked: ' + verdict.notChecked[0] + sideTxt, rep };
  }

  _rows(ex, m) {
    const key = ex || 'squat';
    const labels = ROW_LABELS[key];
    let v = [null, null, null];
    if (m) {
      if (key === 'squat') v = [m.knee.value, m.hip.value, m.tilt];
      else if (key === 'pushup') v = [m.elbow.value, m.shoulder.value, m.bodyLine.value];
      else if (key === 'raise') v = [m.shoulderL, m.shoulderR, m.tilt];
      else if (key === 'curl') v = [m.elbowL, m.elbowR, m.tilt];
      else v = [m.kneeFront, m.kneeRear, m.tilt];
    }
    return labels.map((label, i) => ({ label, value: v[i] }));
  }

  /** Angle indicators drawn on the skeleton (landmark indices, resolved by the overlay). */
  _annotations(ex, m) {
    if (!ex || !m) return [];
    const idx = {
      L: { sh: LM.lSh, el: LM.lEl, wr: LM.lWr, hip: LM.lHip, kn: LM.lKn, an: LM.lAn },
      R: { sh: LM.rSh, el: LM.rEl, wr: LM.rWr, hip: LM.rHip, kn: LM.rKn, an: LM.rAn },
    };
    const out = [];
    const good = '#4AE176', plain = '#8E9DFF';
    if (ex === 'squat') {
      const s = m.knee.side === 'R' ? 'R' : 'L'; // best-visible side (or left when both agree)
      const sides = m.knee.side === 'both' ? ['L', 'R'] : [s];
      for (const side of sides) {
        const v = side === 'L' ? m.kneeL : m.kneeR;
        if (v != null) out.push({ a: idx[side].hip, b: idx[side].kn, c: idx[side].an, text: `${Math.round(v)}° KNEE`, color: v <= FORM.squat.depthKnee ? good : plain });
      }
    } else if (ex === 'pushup') {
      const side = m.elbow.side === 'R' ? 'R' : 'L';
      if (m.elbow.value != null) out.push({ a: idx[side].sh, b: idx[side].el, c: idx[side].wr, text: `${Math.round(m.elbow.value)}° ELBOW`, color: m.elbow.value <= FORM.pushup.depthElbow ? good : plain });
    } else if (ARM_EXERCISES.includes(ex)) {
      for (const s of ['L', 'R']) {
        const p = idx[s], v = m[`${ex === 'curl' ? 'elbow' : 'shoulder'}${s}`];
        if (v != null) out.push({ ...(ex === 'curl' ? { a: p.sh, b: p.el, c: p.wr } : { a: p.hip, b: p.sh, c: p.el }), text: `${Math.round(v)}°`, color: plain });
      }
    } else {
      const f = m.frontSide;
      if (f && m.kneeFront != null) out.push({ a: idx[f].hip, b: idx[f].kn, c: idx[f].an, text: `${Math.round(m.kneeFront)}° FRONT`, color: m.kneeFront <= FORM.lunge.depthKnee ? good : plain });
      const r = f === 'L' ? 'R' : f === 'R' ? 'L' : null;
      if (r && m.kneeRear != null) out.push({ a: idx[r].hip, b: idx[r].kn, c: idx[r].an, text: `${Math.round(m.kneeRear)}° REAR`, color: plain });
    }
    return out;
  }
}
export { EXERCISE_NAMES, EXERCISES };
