// FITZAI landing page behaviour
import './shared.js';

const menuBtn = document.getElementById('btn-mobile-menu');
const menu = document.getElementById('mobile-menu');

if (menuBtn && menu) {
  const setOpen = (open) => {
    menu.hidden = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.querySelector('.material-symbols-outlined').textContent = open ? 'close' : 'menu';
  };
  menuBtn.addEventListener('click', () => setOpen(menu.hidden));
  menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
  window.addEventListener('resize', () => { if (window.innerWidth >= 768) setOpen(false); });
}

import './motion.js';

// 3D hero: loaded separately; the static SVG stays if WebGL or the chunk is unavailable, or Data Saver is on.
const host = document.getElementById('hero-visual');
if (host && !navigator.connection?.saveData) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const readout = document.getElementById('hero-angle');
  const button = document.getElementById('hero-pause');
  import('./hero3d.js').then(({ mountHero }) => {
    const hero = mountHero(host, { still, onAngle: (a) => { readout.textContent = `${a}°`; } });
    host.classList.add('is-3d');
    button.hidden = still;
    button.addEventListener('click', () => {
      const paused = hero.toggle();
      button.setAttribute('aria-label', paused ? 'Play animation' : 'Pause animation');
      button.firstElementChild.textContent = paused ? 'play_arrow' : 'pause';
    });
  }).catch(() => {});
}

// Optional athletic photo behind the figure: add src/assets/athlete.jpg or .webp (nothing is requested if absent).
const [photo] = Object.values(import.meta.glob('./assets/athlete.{jpg,webp}', { eager: true, query: '?url', import: 'default' }));
if (host && photo) host.prepend(Object.assign(new Image(), { src: photo, alt: '', className: 'hero-photo' }));
import './home.js';
