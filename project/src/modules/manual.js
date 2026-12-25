// Book-style exercise manual: a native <dialog> with skeleton drawings (start pose faded, end pose solid).
// Each pose is a list of limbs; each limb is a list of "x,y" joints in a 120×100 box.
const CARDS = [
  { name: 'Squat', view: 'Side or 45°', distance: '2–3 m', place: 'Camera at hip height, whole body in frame.',
    steps: 'Stand with feet shoulder-width. Sit your hips back and down, then stand tall.',
    a: ['60,24 60,52 60,72 60,92 68,92', '60,30 70,42 82,44'], b: ['66,38 48,66 74,70 62,92 70,92', '64,44 78,52 94,50'], h: ['60,15', '70,30'] },
  { name: 'Push Up', view: 'Side', distance: '2–3 m', place: 'Camera low, near floor level, head to feet in frame.',
    steps: 'Hands under shoulders, body straight. Lower your chest, then press up.',
    a: ['86,52 56,66 36,76 14,88', '86,52 86,70 86,90'], b: ['88,76 56,80 36,83 14,88', '88,76 70,72 86,90'], h: ['96,46', '99,72'] },
  { name: 'Lunge', view: 'Side or 45°', distance: '2.5–3 m', place: 'Camera at hip height, leave room to step.',
    steps: 'Step forward and lower both knees, then push back up. Do both legs.',
    a: ['60,24 60,52 60,72 60,92 68,92'], b: ['60,36 60,64 84,68 84,92 92,92', '60,64 46,86 26,90'], h: ['60,15', '60,27'] },
  { name: 'Lateral Arm Raise', view: 'Front', distance: '2–3 m', place: 'Camera at chest height. Keep head, hips and hands in frame.',
    steps: 'Arms by your sides. Raise them out to shoulder height, then lower. No weights needed.',
    a: ['60,24 60,56', '48,92 54,56 66,56 72,92', '48,30 72,30', '48,30 44,46 42,62', '72,30 76,46 78,62'], b: ['48,30 30,31 14,32', '72,30 90,31 106,32'], h: ['60,16'] },
  { name: 'Dumbbell Bicep Curl', view: 'Side or 45° (front also works)', distance: '2–2.5 m', place: 'Camera at chest height, hips to head in frame.',
    steps: 'Keep your elbow by your side. Curl up, then lower until the arm is nearly straight.',
    a: ['60,24 60,56 60,74 60,92 68,92', '60,30 60,48 64,68'], b: ['60,48 76,34'], h: ['60,15'] },
];

const limbs = (list, color, opacity) => list.map((l) => {
  const joints = l.split(' ').map((p) => p.split(','));
  return `<g opacity="${opacity}"><polyline points="${l}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>${joints.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${color}"/>`).join('')}</g>`;
}).join('');

const draw = (c) => `<svg viewBox="0 0 120 100" role="img" aria-label="${c.name}: start and end positions" class="w-full h-32 rounded-DEFAULT bg-surface-container-lowest">
  ${limbs(c.a, '#B4BCD3', 0.45)}${limbs(c.b, '#8E9DFF', 1)}
  ${c.h.map((p, i) => { const [x, y] = p.split(','); const end = i === c.h.length - 1; return `<circle cx="${x}" cy="${y}" r="6" fill="none" stroke="${end ? '#8E9DFF' : '#838BA6'}" stroke-width="2.5"/>`; }).join('')}
</svg>`;

export function initManual(dialog, openButton) {
  dialog.querySelector('[data-cards]').innerHTML = CARDS.map((c) => `
    <article class="flex flex-col gap-2 p-3 rounded-md bg-surface-container border border-outline-variant">
      ${draw(c)}
      <h3 class="font-headline text-title-md text-primary">${c.name}</h3>
      <p class="font-body text-body-sm text-on-surface-variant">${c.steps}</p>
      <p class="font-body text-body-sm text-on-surface-variant"><span class="text-accent">Angle:</span> ${c.view} · <span class="text-accent">Distance:</span> ${c.distance}<br>${c.place}</p>
    </article>`).join('') + '<p class="flex items-center justify-center p-3 rounded-md border border-dashed border-outline-variant font-headline text-title-md text-on-surface-variant">More exercises coming soon</p>';
  openButton.addEventListener('click', () => dialog.showModal());
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
}
