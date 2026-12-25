// Dagen i Uke åpner seg som en kule fra fingeren og krymper tilbake til samme punkt.
// V.cur er alltid ukesnittet. Hver åpnet dag er en egen visning over det, i kontrastfarger og klippet til en sirkel.
import { $, Bends, V, app, calm } from './kit';
import { S } from './store';
import { ukeBands } from './cards';
import { tint, topOf } from './full';

/** Klipper `el` til en sirkel rundt skjermpunktet [x, y]. Med mindre bevegelse tones den inn i stedet. */
const circle = (el, [x, y], r) => {
  const b = el.getBoundingClientRect(), at = `at ${x - b.left}px ${y - b.top}px`;
  const frames = calm() ? [{ opacity: 0 }, { opacity: 1 }] : [{ clipPath: `circle(0px ${at})` }, { clipPath: `circle(${r}px ${at})` }];
  return el.animate(frames, { duration: calm() ? 160 : 560, easing: calm() ? 'linear' : 'cubic-bezier(.45,.05,.25,1)', fill: 'both' });
};

const animate = (o) => {
  const b = app.getBoundingClientRect(), at = [o.x, o.y - (o.b.v.scrollTop - o.scroll)];
  const r = Math.hypot(Math.max(at[0] - b.left, b.right - at[0]), Math.max(at[1] - b.top, b.bottom - at[1])) + 40;
  // Feltet bak klokka ligger utenfor visningen, så det får sin egen del av den samme sirkelen.
  o.cap = document.createElement('div');
  o.cap.style.backgroundColor = topOf(o.b)[0];
  if (V.face === o) $('#cap').prepend(o.cap); else $('#cap').append(o.cap);
  o.run = [circle(o.b.v, at, r), circle(o.cap, at, r)];
  o.run[0].onfinish = () => (o.closing ? remove(o) : settle(o));
};
const remove = (o) => {
  for (const a of o.run ?? []) { a.onfinish = null; a.cancel(); }
  o.cap?.remove(); o.b.v.remove();
  V.orbs = V.orbs.filter((x) => x !== o);
  if (V.face === o) V.face = null;
};
/** Kula fyller skjermen: det som ligger under trengs ikke lenger. */
const settle = (o) => {
  for (const x of V.orbs.slice(0, V.orbs.indexOf(o))) remove(x);
  V.face = o; V.cur.v.inert = true; tint(true);
  for (const a of o.run) a.cancel();
  o.cap.remove(); o.run = null;
};
const close = (o) => {
  if (o.closing) return;
  o.closing = true;
  if (!o.run) {
    animate(o);
    // Ikke finish(), for den melder fra om at kula er ferdig før den har begynt å krympe.
    for (const a of o.run) a.currentTime = a.effect.getTiming().duration - 1;
    V.face = null; V.cur.v.inert = false;
    V.cur.v.scrollTop = V.cur.sy = o.b.v.scrollTop;
    tint(true);
  }
  for (const a of o.run) a.reverse();
};
const reopen = (o) => { o.closing = false; for (const a of o.run) a.reverse(); };

/** Tett bakgrunn, så ukesnittet ikke synes når iOS strekker siden forbi kanten. */
const back = (b) => b.v.style.setProperty('--orb', b.bands[0].c[0]);

/** Viser dag `sel` i uka, eller snittet med -1. Kan kalles når som helst, også midt i en bevegelse. */
export const showDay = (sel, x, y) => {
  S.sel = sel;
  const old = V.orbs.findLast((o) => o.sel === sel), from = V.orbs.at(-1)?.b ?? V.cur;
  for (const o of V.orbs.slice(V.orbs.indexOf(old) + 1)) if (sel < 0 || old) close(o);
  if (old) return void (old.closing && reopen(old));
  if (sel < 0) return;
  const b = new Bends('uke orb', ukeBands(sel)), o = { sel, x, y, b, scroll: from.v.scrollTop, closing: false };
  b.v.classList.remove('first'); back(b);
  b.v.scrollTop = b.sy = o.scroll;
  V.orbs.push(o);
  animate(o);
};
export const redrawDays = () => { for (const o of V.orbs) { o.b.set(ukeBands(o.sel)); back(o.b); } };
/** Før Uke forlates: den åpne dagen blir selve visningen, så feltene flyr ut med de fargene som vises. */
export const dropDays = () => {
  const o = V.face;
  if (o) { V.cur.v.remove(); V.cur = o.b; o.b.v.style.background = 'none'; V.orbs = V.orbs.filter((x) => x !== o); }
  for (const x of V.orbs) remove(x);
  V.face = null; S.sel = -1;
};
