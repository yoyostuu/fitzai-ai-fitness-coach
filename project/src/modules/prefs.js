const KEY = 'fitzai-prefs';
export const prefs = { voice: 'full', level: 'beginner', tempo: false };
try { Object.assign(prefs, JSON.parse(localStorage.getItem(KEY))); } catch {}
export const savePrefs = () => { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch {} };
if (import.meta.env?.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
