import { defineConfig } from 'vite';
import { resolve } from 'path';

// base './' → every asset (JS, CSS, fonts, model, WASM) is resolved relative to the page, so the same
// build works at a domain root (Netlify) and under a sub-path (GitHub Pages project sites).
export default defineConfig({
  base: './',
  plugins: [{ name: 'sw', generateBundle(_, bundle) {
    const files = [...new Set([...Object.keys(bundle), 'index.html', 'workout.html', 'history.html', 'logo.svg', 'manifest.webmanifest', 'models/pose_landmarker_lite.task',
      ...['', '_nosimd'].flatMap((v) => ['js', 'wasm'].map((e) => `mediapipe/wasm/vision_wasm${v}_internal.${e}`))])];
    const name = 'fitzai-' + Date.now();
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const C='${name}',F=${JSON.stringify(files)};
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('fitzai-')&&x!==C).map(x=>caches.delete(x))))));
self.addEventListener('fetch',e=>e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request))));` });
  } }],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        workout: resolve(__dirname, 'workout.html'),
        history: resolve(__dirname, 'history.html'),
      },
    },
  },
});
