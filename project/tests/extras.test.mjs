import test from 'node:test'; import assert from 'node:assert';
import { weekStreak, handHold } from '../src/modules/extras.js';
test('streak survives rest days and an unfinished week', () => {
  const s = [14, 16, 18].map((d) => ({ startedAt: new Date(2026, 11, d, 9) }));
  assert.equal(weekStreak(s, 3, new Date(2026, 11, 22)).streak, 1);
});
test('one raised hand fires once; two hands never', () => {
  const lm = (l, r) => { const a = []; a[0] = { y: .3 }; a[15] = { y: l, visibility: 1 }; a[16] = { y: r, visibility: 1 }; return a; };
  const h = handHold(); assert.equal(h(lm(.1, .6), 0), false); assert.equal(h(lm(.1, .6), 2000), true); assert.equal(h(lm(.1, .6), 5000), false);
  const b = handHold(); b(lm(.1, .1), 0); assert.equal(b(lm(.1, .1), 3000), false);
});
