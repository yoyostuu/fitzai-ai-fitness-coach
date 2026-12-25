// Spoken rep count and one short form correction (browser speechSynthesis; no-op where unsupported).
const FIX_GAP_MS = 6000;
const SOFT = [/Sonia|Libby|Jenny|Aria/i, /Google UK English Female/i, /Samantha|Serena|Karen|Moira|Tessa/i, /Neerja|Veena|Heera|Zira/i, /female/i];
function pickVoice(voices) {
  const en = voices.filter((v) => v.lang?.startsWith('en'));
  for (const re of SOFT) { const v = en.find((x) => re.test(x.name)); if (v) return v; }
  return null;
}
export class VoiceCoach {
  constructor(muted = false) {
    this.synth = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;
    this.muted = muted; this.lastFix = -Infinity;
  }
  get supported() { return !!this.synth; }
  _say(text) { if (this.synth && !this.muted) {
    const u = new SpeechSynthesisUtterance(text);
    const voice = pickVoice(this.synth.getVoices?.() ?? []);
    if (voice) { u.voice = voice; u.lang = voice.lang; }
    u.rate = 0.92; u.pitch = 1.1;
    this.synth.speak(u);
  } }
  _fix(text) {
    if (!text || performance.now() - this.lastFix < FIX_GAP_MS) return '';
    this.lastFix = performance.now();
    return text.split(/ [—–-] |[.;:(]/)[0];
  }
  unlock() { this._say(''); } // iOS only allows speech after a tap
  stop() { this.synth?.cancel(); }
  /** A new count replaces anything still queued, so the voice never lags behind. */
  rep(n, fix) { if (this.muted) return; this.stop(); this._say([n, this.mode === 'count' ? '' : this._gentle(this._fix(fix))].filter(Boolean).join('. ')); }
  correct(text) { if (this.muted || this.mode === 'count' || this.synth?.speaking) return; const t = this._fix(text); if (t) this._say(this._gentle(t)); }
  _gentle(t) { return t ? `Gently now. ${t}` : ''; }
}
