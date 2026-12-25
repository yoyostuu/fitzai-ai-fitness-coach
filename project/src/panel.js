import { prefs, savePrefs } from './modules/prefs.js';
const $ = (id) => document.getElementById(id);
// Each pose: head point, then limb chains. A leading ~ marks the far side limb.
const stand = ['40,14', '40,22 40,48', '40,25 42,38 43,50', '40,48 41,66 40,84'];
const front = ['40,14', '40,22 40,48', '32,25 48,25', '40,48 34,66 32,84', '40,48 46,66 48,84'];
const DEMO = {
  squat: [stand, ['47,29', '43,37 30,58', '43,39 56,44 68,43', '30,58 52,64 42,84'], 'Side on', 'Push your hips back, bend your knees, then stand tall.'],
  pushup: [['68,39', '59,45 35,57', '59,45 60,63 60,82', '35,57 23,68 11,82'], ['68,63', '59,68 35,73', '59,68 46,70 60,82', '35,73 23,77 11,82'], 'Side on', 'Keep a straight line from head to heels as you lower and press.'],
  lunge: [stand, ['40,24', '40,32 40,57', '40,35 42,47 41,58', '40,57 58,62 57,84', '~40,57 31,77 17,82'], 'Side on', 'Step forward, drop the back knee, then push back to standing.'],
  raise: [[...front, '32,25 28,39 27,51', '48,25 52,39 53,51'], [...front, '32,25 21,26 9,26', '48,25 59,26 71,26'], 'Facing you', 'Lift straight arms to shoulder height, then lower slowly.'],
  curl: [stand, ['40,14', '40,22 40,48', '40,25 41,39 51,29', '40,48 41,66 40,84'], 'Side on', 'Keep your elbow by your side, curl up, then lower fully.'],
};
const pose = ([head, ...limbs], label) => {
  const [x, y] = head.split(',');
  const body = limbs.map((l) => {
    const pts = l.replace('~', '');
    return `<g opacity="${l[0] === '~' ? 0.45 : 1}"><polyline points="${pts}"/>${pts.split(' ').map((q) => `<circle cx="${q.split(',')[0]}" cy="${q.split(',')[1]}" r="1.7" fill="#fff" stroke="none"/>`).join('')}</g>`;
  }).join('');
  return `<figure class="fx-pose"><svg viewBox="0 0 80 90" fill="none" stroke="#8E9DFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 86H74" stroke-width="1" opacity=".3"/><circle cx="${x}" cy="${y}" r="5.5"/>${body}</svg><figcaption>${label}</figcaption></figure>`;
};
export function initPanel({ coach, select }) {
  $('rest-panel').insertAdjacentHTML('beforebegin', `<div class="flex flex-col gap-2 text-body-sm">
  <div class="flex flex-wrap gap-2"><select id="p-voice" class="bg-surface-container-high border border-outline-variant rounded-full text-label-lg text-primary py-1.5 pl-3 pr-8" aria-label="Voice"><option value="count">Count only</option><option value="full">Count and corrections</option><option value="silent">Silent</option></select>
  <select id="p-level" class="bg-surface-container-high border border-outline-variant rounded-full text-label-lg text-primary py-1.5 pl-3 pr-8" aria-label="Mode"><option value="beginner">Beginner</option><option value="regular">Regular</option></select></div>
  <label><input type="checkbox" id="p-tempo"> Tempo guide</label><p id="p-tempo-text" role="status"></p><p>Hold one hand above your head for 2 seconds to finish a set or end a rest.</p></div>`);
  const side = $('rep-total').closest('article').parentElement;
  side.insertAdjacentHTML('beforeend', `<article class="fx-card fx-challenge">
  <svg viewBox="0 0 64 64" width="56" fill="none" aria-hidden="true"><circle cx="32" cy="32" r="28" stroke="#8E9DFF" opacity=".18" stroke-width="4"/><path d="M32 4a28 28 0 1 1-26 38" stroke="#8E9DFF" stroke-width="4" stroke-linecap="round"/><path d="M35 17 22 35h9l-3 13 14-19h-9z" fill="#5CE1FF"/></svg>
  <div><h2>Challenge a friend</h2><p id="p-goal" role="status">Send your reps as the score to beat.</p><button id="p-share" type="button">Copy challenge link</button></div></article>
  <article class="fx-card"><div id="p-demo"></div></article>`);
  const privacy = [...document.querySelectorAll('details')].find((d) => d.querySelector('summary')?.textContent.includes('Privacy'));
  if (privacy) side.append(privacy);
  const draw = () => {
    const [a, b, cam, how] = DEMO[select.value] ?? DEMO.squat;
    const name = select.selectedOptions[0].text;
    $('p-demo').innerHTML = `<header class="fx-head"><h2>${DEMO[select.value] ? name : 'Squat'}</h2><span>Exercise guide</span></header>
    <div class="fx-poses">${pose(a, 'Start')}${pose(b, 'Finish')}</div>${prefs.level === 'beginner' ? `<p class="fx-how">${how}</p>` : ''}
    <ul class="fx-chips"><li>${cam}</li><li>${select.value === 'pushup' ? 'Low camera' : 'Hip height'}</li><li>2 to 3 m</li></ul>`;
  };
  for (const [id, key, prop] of [['p-voice', 'voice', 'value'], ['p-level', 'level', 'value'], ['p-tempo', 'tempo', 'checked']]) {
    $(id)[prop] = prefs[key];
    $(id).onchange = () => { prefs[key] = $(id)[prop]; savePrefs(); apply(); };
  }
  const apply = () => { coach.mode = prefs.voice; coach.muted = prefs.voice === 'silent'; if (coach.muted) coach.stop(); draw(); };
  $('btn-mute').style.display = 'none';
  select.addEventListener('change', draw);
  const q = new URLSearchParams(location.search);
  if (DEMO[q.get('ex')]) { select.value = q.get('ex'); select.dispatchEvent(new Event('change')); }
  const target = Math.min(999, parseInt(q.get('target'), 10) || 0);
  if (target) $('p-goal').textContent = `Target: ${target} reps of ${select.selectedOptions[0].text}`;
  $('p-share').onclick = async () => {
    const n = parseInt($('rep-total').textContent, 10) || target || 10;
    const url = `${location.origin}${location.pathname}?ex=${select.value}&target=${n}`;
    try { await navigator.clipboard.writeText(url); $('p-goal').textContent = 'Link copied'; } catch { $('p-goal').textContent = url; }
  };
  setInterval(() => { if (prefs.tempo) $('p-tempo-text').textContent = Math.floor(Date.now() / 2000) % 2 ? 'Up, 2 seconds' : 'Down, 2 seconds'; }, 500);
  apply();
  if (q.get('start')) $('btn-start-pause').click();
}
