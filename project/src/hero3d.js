// Landing hero only: a demo figure squatting, drawn as tracked joints + point cloud. No camera access.
import { WebGLRenderer, Scene, PerspectiveCamera, BufferGeometry, BufferAttribute, Points, LineSegments, Line,
  PointsMaterial, LineBasicMaterial, GridHelper, Group, Vector3, AdditiveBlending, CanvasTexture } from 'three';

const BONES = [[0,1,.09],[1,2,.05],[1,3,.05],[2,4,.055],[4,6,.04],[3,5,.055],[5,7,.04],[2,8,.1],[3,9,.1],[8,9,.08],[8,10,.085],[10,12,.055],[9,11,.085],[11,13,.055]];

export function mountHero(host, { still, onAngle }) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  const canvas = renderer.domElement;
  canvas.className = 'hero-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  host.prepend(canvas);

  const scene = new Scene(), camera = new PerspectiveCamera(32, 4 / 3, .1, 20), body = new Group();
  camera.position.set(0, 1.25, 4.1); camera.lookAt(0, .88, 0); scene.add(body);
  const grid = new GridHelper(4, 16, 0x8e9dff, 0x2a3148); grid.material.transparent = true; grid.material.opacity = .45; body.add(grid);

  const dot = document.createElement('canvas'); dot.width = dot.height = 32;
  const g = dot.getContext('2d'); g.fillStyle = '#fff'; g.arc(16, 16, 14, 0, 7); g.fill();
  const map = new CanvasTexture(dot);

  const J = Array.from({ length: 14 }, () => new Vector3());
  const geo = (n) => new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
  const points = (n, size, color, opacity) => {
    const p = new Points(geo(n), new PointsMaterial({ size, color, opacity, map, transparent: true, depthWrite: false, blending: AdditiveBlending }));
    p.frustumCulled = false; body.add(p); return p;
  };
  const PER = 130, cloud = points(BONES.length * PER, .014, 0x8e9dff, .42), joints = points(14, .075, 0xdfe3ff, 1);
  const bones = new LineSegments(geo(BONES.length * 2), new LineBasicMaterial({ color: 0x8e9dff })); bones.frustumCulled = false; body.add(bones);
  // deterministic scatter around each bone: [position along bone, offset x, offset z]
  const rnd = (i) => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); };
  const seeds = Array.from({ length: BONES.length * PER }, (_, i) => {
    const a = rnd(i + 1) * 6.283, r = Math.sqrt(rnd(i + 7919)); return [rnd(i + 104729), Math.cos(a) * r, Math.sin(a) * r];
  });
  const ringPts = Array.from({ length: 49 }, (_, i) => new Vector3(Math.cos(i / 48 * 6.283), 0, Math.sin(i / 48 * 6.283)));
  const ring = (color, opacity) => { const l = new Line(new BufferGeometry().setFromPoints(ringPts), new LineBasicMaterial({ color, transparent: true, opacity })); body.add(l); return l; };
  const scan = ring(0x8e9dff, .5), knee = ring(0x4ae176, .9); scan.scale.setScalar(.62); knee.scale.setScalar(.11);

  function pose(d) {
    const set = (i, x, y, z) => J[i].set(x, y, z);
    const hy = 1 - .38 * d, hz = -.28 * d, sy = 1.52 - .41 * d, sz = .04 * d;
    set(0, 0, sy + .27, sz + .04 * d); set(1, 0, sy + .05, sz);
    for (const [s, k] of [[-1, 0], [1, 1]]) {
      set(2 + k, s * .23, sy, sz);
      set(4 + k, s * .29, sy - .28 + .2 * d, sz + .26 * d);
      set(6 + k, s * (.31 - .14 * d), sy - .54 + .49 * d, sz + .04 + .5 * d);
      set(8 + k, s * .13, hy, hz);
      set(10 + k, s * (.16 + .08 * d), .52 - .05 * d, .2 * d);
      set(12 + k, s * (.18 + .03 * d), .04, 0);
    }
    const c = cloud.geometry.attributes.position, b = bones.geometry.attributes.position, p = joints.geometry.attributes.position;
    BONES.forEach(([from, to, rad], n) => {
      const A = J[from], B = J[to];
      b.setXYZ(n * 2, A.x, A.y, A.z); b.setXYZ(n * 2 + 1, B.x, B.y, B.z);
      for (let i = 0; i < PER; i++) {
        const [t, ox, oz] = seeds[n * PER + i], r = rad * (.65 + .55 * Math.sin(t * Math.PI));
        c.setXYZ(n * PER + i, A.x + (B.x - A.x) * t + ox * r, A.y + (B.y - A.y) * t, A.z + (B.z - A.z) * t + oz * r);
      }
    });
    J.forEach((v, i) => p.setXYZ(i, v.x, v.y, v.z));
    c.needsUpdate = b.needsUpdate = p.needsUpdate = true;
    knee.position.copy(J[11]); knee.rotation.z = Math.PI / 2;
    onAngle(Math.round(J[9].clone().sub(J[11]).angleTo(J[13].clone().sub(J[11])) * 180 / Math.PI));
  }

  let raf = 0, t = 0, last = 0, yaw = .7, pointer = 0, drag = null, visible = true, paused = still;
  const draw = () => {
    pose(still ? .8 : (1 - Math.cos(t * 1.25)) / 2);
    scan.position.y = still ? .9 : .9 + Math.sin(t * .8) * .85;
    body.rotation.y += (yaw + pointer - body.rotation.y) * (still ? 1 : .08);
    renderer.render(scene, camera);
  };
  const frame = (now) => { t += Math.min((now - last) / 1000, .05); last = now; draw(); raf = requestAnimationFrame(frame); };
  const sync = () => {
    cancelAnimationFrame(raf);
    if (visible && !paused && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } else draw();
  };
  body.rotation.y = yaw;
  new ResizeObserver(() => { renderer.setSize(host.clientWidth, host.clientHeight, false); camera.aspect = host.clientWidth / host.clientHeight; camera.updateProjectionMatrix(); draw(); }).observe(host);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }).observe(host);
  document.addEventListener('visibilitychange', sync);

  // drag to rotate (vertical swipes still scroll the page); mouse hover adds a slight tilt
  host.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) { drag = e.clientX; host.setPointerCapture(e.pointerId); } });
  host.addEventListener('pointermove', (e) => {
    if (drag !== null) { yaw += (e.clientX - drag) * .01; drag = e.clientX; }
    else if (e.pointerType === 'mouse' && !still) pointer = (e.offsetX / host.clientWidth - .5) * .5;
    if (paused) draw();
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) host.addEventListener(type, () => { drag = null; pointer = 0; });
  canvas.addEventListener('webglcontextlost', () => { cancelAnimationFrame(raf); host.classList.remove('is-3d'); });
  sync();
  return { toggle() { paused = !paused; sync(); return paused; } };
}
