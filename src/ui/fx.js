// Animasjonene som ikke hører til én skjerm. Alt her er pynt: det starter etter at handlingen er utført,
// ligger i egne lag som ikke tar imot trykk, og gjør ingenting med «Mindre bevegelse».
import { $, $$, C, V, app, calm, setNum, tn, wake } from './kit';

const OUT = 'cubic-bezier(.2,.9,.25,1)', IN = 'cubic-bezier(.6,0,.9,.5)', HIT = 'cubic-bezier(.5,0,.9,.6)';
const layer = (cls, html = '') => {
  const e = document.createElement('div');
  e.className = `fx ${cls}`; e.setAttribute('aria-hidden', 'true'); e.innerHTML = html;
  app.append(e);
  return e;
};
const drop = (a, e) => { a.onfinish = a.oncancel = () => e.remove(); };

/* ---------- Ukas ruter som et ark ---------- */
// Strimlene brettes inn i denne rekkefølgen, nederst og øverst annenhver gang. De tre midterste blir arket.
const FOLDS = [6, 0, 5, 1], STEP = 85, FOLDED = FOLDS.length * STEP + 90;
const letter = () => {
  $$('.fx.letter').forEach((e) => e.remove());
  const e = layer('letter', `<div>${C().dag.map(([c]) => `<i style="background:${c}"></i>`).join('')}</div>`);
  return [e, e.firstChild, [...e.firstChild.children]];
};
const fold = (strips, delay, open) => FOLDS.forEach((s, k) => {
  const flat = { transform: 'rotateX(0deg)', filter: 'brightness(1)' }, shut = { transform: `rotateX(${s > 3 ? 90 : -90}deg)`, filter: 'brightness(.55)' };
  strips[s].style.transformOrigin = s > 3 ? '50% 0' : '50% 100%';
  strips[s].animate(open ? [shut, flat] : [flat, shut], { duration: 170, delay: delay + (open ? FOLDS.length - 1 - k : k) * STEP, easing: open ? 'ease-out' : 'ease-in', fill: 'both' });
});
/** Etter at PDF-en er sendt: uka krymper, brettes og flyr ut øverst. */
export const flyOut = () => {
  if (calm()) return;
  const [e, box, strips] = letter();
  box.animate([{ transform: 'scale(1.9)', opacity: 0 }, { transform: 'scale(1.8)', opacity: 1, offset: 0.25 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: OUT, fill: 'backwards' });
  fold(strips, 280);
  drop(box.animate([{ transform: 'none' }, { transform: 'translateY(9%) rotate(5deg)', offset: 0.28, easing: IN }, { transform: 'translate(34%,-190%) rotate(-24deg) scale(.7)' }], { duration: 520, delay: 280 + FOLDED, fill: 'forwards' }), e);
};
/** Når svaret er lagret: arket lander, bretter seg ut og blir til uka. `then` kalles når uka skal vises. */
export const flyIn = (then) => {
  if (calm()) return then();
  const [e, box, strips] = letter(), open = 360 + FOLDED;
  box.animate([{ transform: 'translate(-34%,-190%) rotate(26deg) scale(.7)', easing: HIT }, { transform: 'scale(1.06,.9)', offset: 0.8 }, { transform: 'none' }], { duration: 360, fill: 'backwards' });
  fold(strips, 360, true);
  drop(box.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(1.8)', opacity: 1, offset: 0.6 }, { transform: 'scale(2)', opacity: 0 }], { duration: 320, delay: open, easing: IN, fill: 'forwards' }), e);
  setTimeout(then, open + 80);
};
/** Teller gjennom dagene i Uke før snittet blir stående. Stopper av seg selv hvis feltet tegnes på nytt. */
export const countDays = (days) => {
  const bars = V.cur && $('.bars', V.cur.v), band = bars?.parentElement;
  if (!band || calm()) return;
  const n = $('.sum', band), what = $('b', band), list = days.map((d, i) => ({ ...d, i })).filter((d) => d.v[0]);
  if (list.length < 2) return;
  const name = what.textContent, end = $('.reel', n)?.getAttribute('aria-label');
  if (!end) return;
  bars.classList.add('count'); n.classList.add('fast');
  const show = (k) => {
    if (!band.isConnected) return;
    if (k === list.length) { n.classList.remove('fast'); what.textContent = name; setNum(n, end); return; }
    what.textContent = list[k].name; setNum(n, tn(list[k].v[0]));
    $$('button', bars)[list[k].i].classList.add('up');
    setTimeout(show, 190, k + 1);
  };
  show(0);
};

/* ---------- Kopier ---------- */
export const lift = (from) => {
  if (calm() || !from) return;
  const a = app.getBoundingClientRect(), r = from.getBoundingClientRect(), e = layer('slip', '<i></i><i></i><i></i>');
  e.style.left = `${Math.min(a.width - 66, r.left - a.left + r.width / 2 - 26)}px`;
  e.style.top = `${r.top - a.top - 30}px`;
  drop(e.animate([{ transform: 'translateY(26px) scale(.3)', opacity: 0 }, { transform: 'translateY(-14px) rotate(-7deg)', opacity: 1, offset: 0.35, easing: IN }, { transform: 'translateY(-150px) scale(.8) rotate(12deg)', opacity: 0 }], { duration: 620, easing: OUT }), e);
};

/* ---------- Dag holdt ---------- */
export const stamp = (b) => {
  if (calm() || !b) return;
  $('i', b).animate([{ transform: 'scale(4.5) rotate(-28deg)', opacity: 0, easing: HIT }, { transform: 'scale(.8) rotate(4deg)', opacity: 1, offset: 0.5 }, { transform: 'scale(1.15) rotate(-3deg)', offset: 0.75 }, { transform: 'none' }], { duration: 340 });
  b.animate([{ transform: 'none' }, { transform: 'none', offset: 0.45 }, { transform: 'scale(.86) rotate(-3deg)', offset: 0.55 }, { transform: 'scale(1.05) rotate(1deg)', offset: 0.8 }, { transform: 'none' }], { duration: 380 });
  const all = [...b.parentElement.children], at = all.indexOf(b);
  all.forEach((s, i) => { if (i !== at) s.animate([{ transform: 'none' }, { transform: `translateX(${i < at ? -5 : 5}px) rotate(${i < at ? -2 : 2}deg)`, offset: 0.35 }, { transform: 'none' }], { duration: 240, delay: 170 }); });
};
/** Stripen med dager på rad, høyst tre uker. Den siste dagen vokser inn. */
export const streakBar = (n) => (n > 0 ? `<div class="streak" aria-hidden="true">${'<i></i>'.repeat(Math.min(n, 21))}</div>` : '');

/* ---------- Samlemerke ---------- */
/** Merket slås ned midt på skjermen og faller ned til meldingen. */
export const award = (b) => {
  if (calm()) return;
  const [c, f] = [C().dag[2], C().dag[5]], e = layer('award', `<b class="d">${b.n}</b><span style="background:${f[0]};color:${f[1]}">${b.t}</span>`);
  e.style.background = c[0]; e.style.color = c[1];
  drop(e.animate([{ transform: 'scale(3.4) rotate(-24deg)', opacity: 0, easing: HIT }, { transform: 'scale(.94) rotate(-4deg)', opacity: 1, offset: 0.17 }, { transform: 'scale(1.04) rotate(-7deg)', offset: 0.25 }, { transform: 'rotate(-5deg)', offset: 0.32 }, { transform: 'rotate(-5deg)', offset: 0.8, easing: IN }, { transform: 'translateY(75%) scale(.12) rotate(14deg)', opacity: 0.6 }], { duration: 1700 }), e);
};

/* ---------- Karakterene ---------- */
/** Bokstavene faller når feltet kommer til syne, og feltene rundt gynger ved hvert nedslag. */
export const dropGrades = (view) => {
  const g = $('.gr3', view.v);
  if (calm() || !g) return;
  view.io?.disconnect(); view.v.classList.remove('drop'); view.v.classList.add('await');
  const io = view.io = new IntersectionObserver(([x]) => {
    if (!view.v.isConnected) return io.disconnect();
    if (!x.isIntersecting) return;
    io.disconnect();
    view.v.classList.replace('await', 'drop');
    const at = view.el.findIndex((e) => $('.gr3', e));
    for (const k of [0, 1, 2]) setTimeout(() => {
      if (V.cur !== view && V.full !== view) return;
      view.b.forEach((b, i) => { if (i) b.v += (i <= at ? -1 : 1) * 520 / (1 + Math.abs(i - at)); });
      wake(view);
    }, 330 + k * 170);
    setTimeout(() => view.v.classList.remove('drop'), 1600);
  }, { root: view.v, threshold: 0.6 });
  io.observe(g);
  // Tegnes feltene på nytt før bokstavene har falt, følges det nye feltet.
  view.after = () => { const n = $('.gr3', view.v); io.disconnect(); if (n && view.v.classList.contains('await')) io.observe(n); };
};

/* ---------- Ny palett ---------- */
let pour = null;
/** Bytter farger som maling som renner ut fra [x, y]. Uten støtte i nettleseren byttes de rett. */
export const paintFrom = (x, y, change) => {
  if (calm() || !document.startViewTransition) return change();
  pour?.skipTransition();
  const t = pour = document.startViewTransition(change), n = 40, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  // Ujevn kant som jevner seg ut. Like mange punkter i hvert steg, så formen kan gli.
  const edge = Array.from({ length: n }, (_, i) => Math.sin(i / n * Math.PI * 10) * 0.55 + Math.sin(i / n * Math.PI * 6 + 2) * 0.45);
  const blob = (r, w) => `polygon(${edge.map((k, i) => { const a = i / n * Math.PI * 2, q = r * (1 + k * w); return `${(x + Math.cos(a) * q).toFixed(1)}px ${(y + Math.sin(a) * q).toFixed(1)}px`; }).join(',')})`;
  t.ready.then(() => document.documentElement.animate({ clipPath: [blob(0, 0), blob(far * 0.4, 0.34), blob(far * 1.5, 0.16)] }, { duration: 620, easing: 'cubic-bezier(.45,.05,.4,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
  t.finished.catch(() => {}).then(() => { if (pour === t) pour = null; });
};
