// Custom cursor: a periwinkle dot with a trailing ring. Mouse/pen only; decorative, never intercepts input.
const fine = matchMedia('(hover: hover) and (pointer: fine) and (forced-colors: none)');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const NATIVE = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), :disabled, [aria-disabled="true"]';
const ACTIVE = 'a[href], button, summary, label, [role="button"], .hero-canvas';

// The popover top layer is what keeps the cursor above modal dialogs; without it, keep the native cursor.
if (HTMLElement.prototype.showPopover) {
  const root = document.documentElement;
  const el = document.createElement('div');
  el.className = 'fx-cursor';
  el.popover = 'manual';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<i class="fx-ring"><b></b></i><i class="fx-dot"></i>';
  document.body.append(el);
  const [ring, dot] = el.children;
  let x = 0, y = 0, rx = 0, ry = 0, frame = 0, last = 0, shown = false;

  const place = (node, px, py) => { node.style.transform = `translate3d(${px}px, ${py}px, 0)`; };
  const tick = (now) => {
    const k = calm.matches ? 1 : 1 - Math.exp(-Math.min(now - last, 50) / 55); // frame-rate independent easing
    last = now;
    rx += (x - rx) * k; ry += (y - ry) * k;
    const settled = Math.abs(x - rx) + Math.abs(y - ry) < 0.1;
    if (settled) { rx = x; ry = y; }
    place(ring, rx, ry);
    frame = settled ? 0 : requestAnimationFrame(tick); // idle when still, so pose detection keeps the frame budget
  };
  const hide = () => {
    shown = false;
    el.classList.remove('is-down');
    root.classList.remove('has-cursor');
    if (el.matches(':popover-open')) el.hidePopover();
  };
  const raise = () => { if (el.matches(':popover-open')) el.hidePopover(); el.showPopover(); };

  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || !fine.matches || e.target.closest?.(NATIVE)) return hide();
    x = e.clientX; y = e.clientY;
    if (!shown) { shown = true; rx = x; ry = y; raise(); root.classList.add('has-cursor'); place(ring, x, y); }
    place(dot, x, y);
    el.classList.toggle('is-active', !!e.target.closest?.(ACTIVE));
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
  }, { passive: true });
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') hide(); else el.classList.add('is-down'); });
  addEventListener('pointerup', () => el.classList.remove('is-down'));
  addEventListener('pointercancel', hide);
  root.addEventListener('pointerleave', hide);
  addEventListener('blur', hide);
  // A dialog opened later would sit above the cursor, so move the cursor back to the top.
  new MutationObserver(() => { if (shown) raise(); }).observe(document.body, { subtree: true, attributeFilter: ['open'] });
}
