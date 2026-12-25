// Explainable, rule based form feedback from 2D landmarks. Wording is advice, not diagnosis:
// FITZAI is not a medical device and cannot guarantee injury prevention.
// Every rule states what it measures; checks the camera angle cannot support are reported as
// “not checked” instead of being guessed.
import { FORM, VIEW } from './config.js';

const MSG = {
  shallow: 'Go a little lower',
  chest: 'Keep your chest up',
  knees: 'Push your knees out',
  hips: 'Keep your body in one straight line',
  hipsUp: 'Lower your hips, keep a straight line',
  hipsDown: 'Lift your hips, keep a straight line',
  kneeOver: 'Keep your front knee over your ankle',
  steady: 'Stay steady and controlled',
  torsoUp: 'Keep your torso upright',
  higher: 'Raise your arms to shoulder height',
  tooHigh: 'Stop at shoulder height',
  straight: 'Keep your arms straighter',
  curlUp: 'Partial rep: curl higher',
  extend: 'Partial rep: lower your arm further',
  elbowSide: 'Keep your elbow by your side',
  swing: 'Don’t swing your body',
  turn: 'Turn about 45° to the camera so your joints are visible',
};
export const MESSAGES = MSG;

/** Percentile (0–1) of a list: ignores one-frame spikes that min/max would pick up. */
export const percentile = (a, p) => (a.length ? [...a].sort((x, y) => x - y)[Math.round((a.length - 1) * p)] : null);

/** Collects per-frame extremes while one rep is in progress. */
export class RepRecorder {
  constructor(exercise) { this.exercise = exercise; this.reset(); }
  reset() {
    this.frames = 0; this.keyFrames = 0;
    this.tiltMax = -Infinity; this.tiltMin = Infinity; // torso lean over the rep
    this.tiltBottomMax = -Infinity;                     // torso lean near the bottom
    this.kneeSepMin = Infinity;                         // knee gap ÷ ankle gap near the bottom
    this.bodyLineMin = Infinity; this.sagMax = 0; this.sagMin = 0;
    this.kneeOverMax = -Infinity;
    this.ratioMax = 0;                                  // widest shoulder ratio seen (front-on = large)
    this.frontSides = { L: 0, R: 0 };
    this.startAngle = null; this.tilts = []; this.kneeOvers = []; this.shoulders = []; this.elbows = [];
  }
  /** @param {object} m metrics @param {number|null} signal @param {number} bottomAngle */
  add(m, signal, bottomAngle) {
    this.frames++;
    const near = signal != null && signal <= bottomAngle + 20;
    if (m.viewRatio != null) this.ratioMax = Math.max(this.ratioMax, m.viewRatio);
    if (m.tilt != null) {
      this.tilts.push(m.tilt);
      this.tiltMax = Math.max(this.tiltMax, m.tilt); this.tiltMin = Math.min(this.tiltMin, m.tilt);
      if (near) this.tiltBottomMax = Math.max(this.tiltBottomMax, m.tilt);
    }
    let key = false;
    if (this.exercise === 'squat') {
      key = m.knee.value != null;
      if (near && m.kneeSep != null && m.viewRatio != null && m.viewRatio >= VIEW.kneeAlignMin) this.kneeSepMin = Math.min(this.kneeSepMin, m.kneeSep);
    } else if (this.exercise === 'pushup') {
      key = m.elbow.value != null && m.bodyLine.value != null;
      if (m.bodyLine.value != null) this.bodyLineMin = Math.min(this.bodyLineMin, m.bodyLine.value);
      if (m.sag != null) { this.sagMax = Math.max(this.sagMax, m.sag); this.sagMin = Math.min(this.sagMin, m.sag); }
    } else if (this.exercise === 'raise' || this.exercise === 'curl') {
      const sh = m[`shoulder${this.side}`], el = m[`elbow${this.side}`];
      key = sh != null && el != null;
      if (sh != null) this.shoulders.push(sh);
      // elbow straightness is only judged while the arm is well away from the body
      if (el != null && (this.exercise === 'curl' || sh > 45)) this.elbows.push(el);
    } else {
      key = m.kneeFront != null;
      if (m.kneeOverToe != null) this.kneeOvers.push(m.kneeOverToe);
      if (near && m.frontSide) this.frontSides[m.frontSide]++;
    }
    if (key) this.keyFrames++;
  }
  get visibleFraction() { return this.frames ? this.keyFrames / this.frames : 0; }
  get frontSide() { return this.frontSides.L === 0 && this.frontSides.R === 0 ? null : this.frontSides.L >= this.frontSides.R ? 'L' : 'R'; }
}

/**
 * Judge a completed (counted) rep.
 * @returns {{verdict:'valid'|'incorrect'|'unverified', score:number|null, issues:{id:string,text:string}[], passes:string[], notChecked:string[]}}
 */
export function evaluateRep(exercise, rec, minAngle) {
  const issues = [], passes = [], notChecked = [];
  const add = (id, text) => issues.push({ id, text });
  const reliable = rec.visibleFraction >= FORM.minVisibleFraction;

  if (exercise === 'squat') {
    const R = FORM.squat;
    if (minAngle <= R.depthKnee) passes.push('Good depth'); else add('depth', MSG.shallow);
    if (rec.ratioMax <= VIEW.frontMin && rec.tiltBottomMax > -Infinity) {
      if (rec.tiltBottomMax > R.torsoLeanMax) add('torso', MSG.chest); else passes.push('Chest up');
    } else notChecked.push('torso position (needs a side or diagonal view)');
    if (rec.kneeSepMin !== Infinity) {
      if (rec.kneeSepMin < R.kneeCaveMin) add('knees', MSG.knees); else passes.push('Knees tracking well');
    } else notChecked.push('knee alignment (needs a diagonal or front view)');
  } else if (exercise === 'pushup') {
    const R = FORM.pushup;
    if (minAngle <= R.depthElbow) passes.push('Good depth'); else add('depth', MSG.shallow);
    if (rec.ratioMax <= R.sideViewMax && rec.bodyLineMin !== Infinity) {
      const sag = rec.sagMax > -rec.sagMin ? rec.sagMax : rec.sagMin;
      if (rec.bodyLineMin < R.bodyLineMin || Math.abs(sag) > R.sagMax) add('line', Math.abs(sag) > 0.01 ? (sag > 0 ? MSG.hipsDown : MSG.hipsUp) : MSG.hips);
      else passes.push('Straight body line');
    } else notChecked.push('body alignment (needs a side view)');
  } else if (exercise === 'raise' || exercise === 'curl') {
    const R = FORM[exercise];
    const peak = percentile(rec.shoulders, 0.9);
    if (exercise === 'raise') {
      if (peak > R.shoulderMax) add('high', MSG.tooHigh); else passes.push('Shoulder height');
      if (percentile(rec.elbows, 0.2) < R.elbowMin) add('straight', MSG.straight); else passes.push('Arms long');
    } else {
      if (minAngle > R.fullElbow) add('range', MSG.curlUp);
      if (rec.startAngle != null && rec.startAngle < R.extendElbow) add('extend', MSG.extend);
      if (!issues.length) passes.push('Full curl');
      if (peak > R.shoulderMax) add('elbow', MSG.elbowSide); else passes.push('Elbow steady');
    }
    if (percentile(rec.tilts, 0.95) - percentile(rec.tilts, 0.05) > R.swayMax) add('swing', MSG.swing); else passes.push('No swinging');
  } else {
    const R = FORM.lunge;
    const lean = percentile(rec.tilts, 0.9) ?? 0, kneeOver = percentile(rec.kneeOvers, 0.8);
    if (minAngle <= R.depthKnee) passes.push('Good depth'); else add('depth', MSG.shallow);
    if (lean > R.torsoLeanMax) add('torso', MSG.torsoUp); else passes.push('Upright torso');
    if (lean - (percentile(rec.tilts, 0.1) ?? 0) > R.steadyMax) add('steady', MSG.steady); else passes.push('Steady balance');
    if (rec.ratioMax <= R.sideViewMax && kneeOver != null) {
      if (kneeOver > R.kneeOverToeMax) add('kneeOver', MSG.kneeOver); else passes.push('Knee over ankle');
    } else notChecked.push('front-knee position (needs a side view)');
  }

  const weight = (i) => (i.id === 'depth' ? 30 : 20);
  const score = Math.max(0, 100 - issues.reduce((s, i) => s + weight(i), 0));
  if (!reliable) return { verdict: 'unverified', score: null, issues: [], passes: [], notChecked: ['landmarks were not visible enough during this rep'] };
  return { verdict: issues.length ? 'incorrect' : 'valid', score, issues, passes, notChecked };
}

/** Per-frame issue detection while a rep is in progress → short live cue (persistent issues only). */
export class LiveCue {
  constructor() { this.reset(); }
  reset() { this.counts = {}; this.cue = null; }
  update(exercise, m, signal, bottomAngle, moving) {
    const found = {};
    if (exercise && m && moving) {
      const near = signal != null && signal <= bottomAngle + 25;
      if (exercise === 'squat') {
        if (m.viewRatio <= VIEW.frontMin && near && m.tilt > FORM.squat.torsoLeanMax) found.torso = MSG.chest;
        if (near && m.kneeSep != null && m.viewRatio >= VIEW.kneeAlignMin && m.kneeSep < FORM.squat.kneeCaveMin) found.knees = MSG.knees;
      } else if (exercise === 'pushup') {
        if (m.viewRatio <= FORM.pushup.sideViewMax && m.sag != null && Math.abs(m.sag) > FORM.pushup.sagMax) found.line = m.sag > 0 ? MSG.hipsDown : MSG.hipsUp;
      } else if (exercise === 'lunge') {
        if (m.tilt > FORM.lunge.torsoLeanMax) found.torso = MSG.torsoUp;
        if (m.viewRatio <= FORM.lunge.sideViewMax && m.kneeOverToe != null && m.kneeOverToe > FORM.lunge.kneeOverToeMax) found.kneeOver = MSG.kneeOver;
      }
    }
    if (exercise && !['raise', 'curl'].includes(exercise) && m && m.viewRatio != null && m.viewRatio > VIEW.frontMin) found.view = MSG.turn;
    for (const id of Object.keys(this.counts)) if (!found[id]) delete this.counts[id];
    let cue = null;
    for (const [id, text] of Object.entries(found)) {
      this.counts[id] = (this.counts[id] || 0) + 1;
      if (!cue && this.counts[id] >= FORM.liveCueFrames) cue = { id, text };
    }
    this.cue = cue;
    return cue;
  }
}

/** Suppresses the same message being logged repeatedly. */
export class Cooldown {
  constructor(ms = FORM.messageCooldownMs) { this.ms = ms; this.last = new Map(); }
  reset() { this.last.clear(); }
  allow(key, t) {
    const prev = this.last.get(key);
    if (prev != null && t - prev < this.ms) return false;
    this.last.set(key, t); return true;
  }
}
