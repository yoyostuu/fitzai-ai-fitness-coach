export function weekStreak(sessions, goal = 3, now = new Date()) {
  const monday = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime();
  const days = {};
  for (const s of sessions) { const d = new Date(s.startedAt); (days[monday(d)] ??= new Set()).add(d.toDateString()); }
  const w = new Date(monday(now));
  const done = days[w.getTime()]?.size ?? 0;
  let streak = done >= goal ? 1 : 0;
  for (;;) { w.setDate(w.getDate() - 7); if ((days[w.getTime()]?.size ?? 0) < goal) break; streak++; }
  return { done, streak };
}
// One wrist above the nose for 2 s; both hands up never fires; lower the hand to re-arm.
export function handHold(ms = 2000) {
  let since = null, armed = true;
  return (lm, now) => {
    const up = (i) => lm?.[i] && lm[0] && (lm[i].visibility ?? 0) > 0.6 && lm[i].y < lm[0].y;
    if (up(15) === up(16)) { since = null; if (!up(15)) armed = true; return false; }
    since ??= now;
    if (armed && now - since >= ms) { armed = false; return true; }
    return false;
  };
}
