// Session recap card. Uses only landmark points held in memory, never video frames.
const BONES = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,31],[28,32]];
const DISPLAY = '"Wix Madefor Display", system-ui, sans-serif';

export class RepTrail {
  constructor() { this.reset(); }
  reset() { this.frames = []; this.best = null; }
  frame(lm, w, h, mirrored) {
    if (!lm) return;
    this.frames.push(lm.map((p) => ({ x: (mirrored ? 1 - p.x : p.x) * w, y: p.y * h, v: p.visibility ?? 1 })));
    if (this.frames.length > 90) this.frames.shift();
  }
  rep(rep) {
    const rank = rep.score == null ? null : rep.score + (rep.verdict === 'valid' ? 1000 : 0);
    if (rank != null && this.frames.length && (!this.best || rank > this.best.rank)) this.best = { rank, frames: this.frames };
    this.frames = [];
  }
}

function text(c, str, x, y, size, color, max = 980) {
  c.font = `800 ${size}px ${DISPLAY}`; c.fillStyle = color; c.textAlign = 'center'; c.fillText(str, x, y, max);
}

function star(c, x, y, r, color) {
  c.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, k = i % 2 ? r * 0.3 : r; c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
  c.closePath(); c.fillStyle = color; c.fill();
}

function trail(c, frames) {
  const picks = Array.from({ length: 7 }, (_, i) => frames[Math.round((i * (frames.length - 1)) / 6)]);
  const pts = picks.flatMap((f) => BONES.flat().map((i) => f[i])).filter((p) => p.v >= 0.4);
  if (!pts.length) return;
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const k = Math.min(820 / (x1 - x0 || 1), 860 / (y1 - y0 || 1));
  const X = (p) => 540 + (p.x - (x0 + x1) / 2) * k, Y = (p) => 850 + (p.y - (y0 + y1) / 2) * k;
  c.lineCap = 'round';
  picks.forEach((f, n) => {
    const color = `hsl(${300 - n * 28} 100% ${n === 6 ? 72 : 62}%)`;
    c.globalAlpha = 0.18 + (0.82 * n) / 6; c.strokeStyle = color; c.shadowColor = color; c.shadowBlur = 36; c.lineWidth = n === 6 ? 22 : 9;
    c.beginPath();
    for (const [a, b] of BONES) if (f[a].v >= 0.4 && f[b].v >= 0.4) { c.moveTo(X(f[a]), Y(f[a])); c.lineTo(X(f[b]), Y(f[b])); }
    c.stroke();
  });
  c.globalAlpha = 1; c.shadowBlur = 0;
}

export function drawRecap(canvas, { best, score, reps, streak, exercise }) {
  canvas.width = 1080; canvas.height = 1920;
  const c = canvas.getContext('2d');
  const bg = c.createLinearGradient(0, 0, 1080, 1920);
  bg.addColorStop(0, '#3b0a78'); bg.addColorStop(0.55, '#14104a'); bg.addColorStop(1, '#a8155f');
  c.fillStyle = bg; c.fillRect(0, 0, 1080, 1920);
  c.strokeStyle = 'rgba(255,255,255,0.07)'; c.lineWidth = 34;
  for (let r = 180; r < 1100; r += 120) { c.beginPath(); c.arc(540, 850, r, 0, Math.PI * 2); c.stroke(); }
  [[110,330,46,'#ffe14a'],[965,420,70,'#3df5c4'],[130,1180,62,'#ff5fb0'],[950,1260,40,'#ffe14a']].forEach((s) => star(c, ...s));

  text(c, 'FITZAI', 540, 190, 150, '#fff');
  c.save(); c.translate(540, 300); c.rotate(-0.04);
  c.fillStyle = '#ffe14a'; c.fillRect(-390, -52, 780, 100);
  text(c, `${exercise.toUpperCase()} ${best ? 'BEST REP' : 'DAY'} ⚡`, 0, 17, 52, '#14104a', 740);
  c.restore();

  if (best) trail(c, best.frames);
  else { text(c, '💪', 540, 900, 360, '#fff'); text(c, 'I SHOWED UP', 540, 1140, 110, '#3df5c4'); }

  const stats = [[score == null ? '—' : `${score}%`, 'form score', '#3df5c4'], [String(reps), reps === 1 ? 'rep' : 'reps', '#ffe14a'], [`${streak}🔥`, 'day streak', '#ff8ac6']];
  stats.forEach(([value, label, color], i) => {
    const x = 210 + i * 330;
    c.fillStyle = 'rgba(8,6,35,0.75)'; c.beginPath(); c.roundRect(x - 150, 1400, 300, 270, 44); c.fill();
    text(c, value, x, 1550, 108, color, 270);
    text(c, label, x, 1625, 40, '#fff', 270);
  });
  text(c, score == null ? 'No reps scored this time. Next one counts.' : 'Built one rep at a time ✨', 540, 1780, 46, '#fff');
}

/** Draws the card into the summary dialog with Share and Download buttons. */
export async function showRecap(anchor, data) {
  let box = document.getElementById('recap');
  if (!box) {
    box = document.createElement('div'); box.id = 'recap'; box.className = 'flex flex-col items-center gap-2';
    box.innerHTML = '<canvas role="img" aria-label="Your session recap card" class="rounded-md" style="width:min(100%,260px);height:auto"></canvas><div class="flex gap-2"><button type="button" class="px-gutter-md py-2 rounded-full bg-accent text-on-accent font-label text-label-lg">Share</button><button type="button" class="px-gutter-md py-2 rounded-full border border-outline-variant text-primary font-label text-label-lg">Download</button></div>';
    anchor.after(box);
  }
  await document.fonts?.load(`800 100px ${DISPLAY}`).catch(() => {});
  const canvas = box.querySelector('canvas'), [share, download] = box.querySelectorAll('button');
  drawRecap(canvas, data);
  const blob = () => new Promise((res) => canvas.toBlob(res, 'image/png'));
  const ready = await blob();
  if (!ready) return;
  const file = new File([ready], 'fitza-recap.png', { type: 'image/png' });
  share.hidden = !navigator.canShare?.({ files: [file] });
  share.onclick = () => navigator.share({ files: [file], title: 'My FITZAI session' }).catch(() => {});
  download.onclick = () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(ready); a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
}
