// Byggeklossene i «Plakaten»: fjærer, bøyde felt, ark, tall på ruller og meldinger.
import { A } from './store';
import { FONTS } from './fonts';
import { SYSTEMS } from './palettes';
import { thumbUrl } from '../core/photos';
import { MONTHS } from '../core/time';

export { FONTS, SYSTEMS };

export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const app = $('#app'), week = $('#week'), hist = $('#hist'), views = $('#views'), dock = $('#dock'), toast = $('#toast');
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
export const ic = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${n}"/></svg>`;
export const NS = 'http://www.w3.org/2000/svg', RM = matchMedia('(prefers-reduced-motion:reduce)');
export const calm = () => A.calm || RM.matches;
export const tn = (n) => String(Math.round(n)).replace(/(\d)(?=(\d{3})+$)/g, '$1\u00a0');
export const kg = (n) => String(Math.round(n * 10) / 10).replace('.', ','), kg1 = (n) => n.toFixed(1).replace('.', ','), dm = (t) => `${new Date(t).getUTCDate()}. ${MONTHS[new Date(t).getUTCMonth()].slice(0, 3)}`;
export const C = () => SYSTEMS[A.sys] ?? SYSTEMS[0], F = () => FONTS[A.font] ?? FONTS[0];
/** Bilder hentes fra telefonens lager etter at HTML-en er satt inn. data-ph er måltidets ID. */
export const hydrate = (root) => {
  for (const e of root.matches?.('[data-ph]') ? [root] : $$('[data-ph]', root)) thumbUrl(e.dataset.ph).then((u) => { if (u) e.style.backgroundImage = `url(${u})`; else e.classList.add('gone'); }, () => e.classList.add('gone'));
};

/** Dagens farger som felt ved siden av hverandre. Tom når ingen bilder er regnet ut. */
export const stripeHtml = (cols) => cols.map((c) => `<i style="background:${c}"></i>`).join('');

/* ---------- Ruller: tall og karakterer ---------- */
export const reel = (chars, i, j) => `<i data-n="${i}" style="--n:0;--j:${j}">${[...chars].map((c) => `<u>${c}</u>`).join('')}</i>`;
export const num = (n) => `<span class="reel" role="img" aria-label="${n}">${[...String(n)].map((c, j) => /\d/.test(c) ? reel('0123456789', +c, j) : c === ',' ? '<b class="km">,</b>' : '<b>&nbsp;</b>').join('')}</span>`;
export const grade = (g) => `<span class="reel" role="img" aria-label="${g}">${reel('FEDCBA', 'FEDCBA'.indexOf(g), 0)}</span>`;
export const roll = (root) => requestAnimationFrame(() => requestAnimationFrame(() => $$('.reel>i', root).forEach((e) => e.style.setProperty('--n', e.dataset.n))));
export const setNum = (el, n) => { const r = $('.reel', el); if (String(n).length !== r.children.length) { el.innerHTML = num(n); return roll(el); } r.ariaLabel = n; [...String(n)].forEach((c, j) => { if (!/\d/.test(c)) return; r.children[j].dataset.n = c; r.children[j].style.setProperty('--j', 0); r.children[j].style.setProperty('--n', c); }); };

/* ---------- Fjærer: én løkke som bare går når noe er i bevegelse ---------- */
export const active = new Set(); let last = 0, looping = false;
export const wake = (o) => { active.add(o); if (!looping) { looping = true; last = performance.now(); requestAnimationFrame(loop); } };
export function loop(t) {
  const dt = Math.min(.032, (t - last) / 1000 || .016); last = t;
  for (const o of [...active]) if (!o.frame(dt)) active.delete(o);
  if (active.size) requestAnimationFrame(loop); else looping = false;
}
export class Spring {
  constructor(x, k = 220, c = 22) { Object.assign(this, { x, v: 0, to: x, k, c }); }
  step(dt) {
    if (calm()) { this.x = this.to; this.v = 0; return false; }
    for (let i = 0; i < 2; i++) { const h = dt / 2; this.v += (this.k * (this.to - this.x) - this.c * this.v) * h; this.x += this.v * h; }
    if (Math.abs(this.v) < .05 * this.eps() && Math.abs(this.to - this.x) < .01 * this.eps()) { this.x = this.to; this.v = 0; return false; }
    return true;
  }
  eps() { return this.unit || 10; }
}
// Hver overkant er en kurve. Bøyen får fart av at kanten flytter seg, og drar mot fingeren.
export const edgePath = (y, b, cx, x0, x1, y1) => `M${x0} ${y.toFixed(1)}Q${cx.toFixed(1)} ${(y + 2 * b).toFixed(1)} ${x1} ${y.toFixed(1)}V${y1}H${x0}Z`;
export const mkSvg = (n) => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('aria-hidden', 'true'); for (let i = 0; i < n; i++) { const p = document.createElementNS(NS, 'path'); p.setAttribute('class', 'fly'); p.style.setProperty('--i', i); s.append(p); } return s; };
export const mkBends = (n) => Array.from({ length: n }, () => new Spring(0, 260, 13));

// Felles draing. Et trykk som ikke flytter seg, er alltid et vanlig trykk.
export const draggable = (el, h) => {
  let s = null, moved = false;
  el.addEventListener('pointerdown', (e) => { if (e.button || e.target.closest('input,textarea')) return; moved = false; s = { x: e.clientX, y: e.clientY, id: e.pointerId, t: e.timeStamp, ly: e.clientY, v: 0, k: el.getBoundingClientRect().height / el.offsetHeight || 1, top: el.getBoundingClientRect().top }; });
  addEventListener('pointermove', (e) => {
    if (!s || e.pointerId !== s.id) return; const dx = (e.clientX - s.x) / s.k, dy = (e.clientY - s.y) / s.k;
    if (!moved) { if (Math.abs(dy) < 7 || Math.abs(dx) > Math.abs(dy) * 1.3) { if (Math.abs(dx) > 14) s = null; return; } moved = true; h.start?.(s); }
    const dt = Math.max(1, e.timeStamp - s.t); s.v = lerp(s.v, (e.clientY - s.ly) / s.k / dt * 1000, .5); s.t = e.timeStamp; s.ly = e.clientY; h.move({ dy, dx, y: (e.clientY - s.top) / s.k, x: (e.clientX - el.getBoundingClientRect().left) / s.k, v: s.v });
  });
  const end = (e) => { if (!s || e.pointerId !== s.id) return; if (moved) h.end(e.timeStamp - s.t > 90 ? 0 : s.v); s = null; };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
  el.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
};

/* Krymper store bokstaver som ikke får plass i raden eller ruta si. Kalles hver gang noe tegnes eller skjermen endres. */
export const BOX = '.row,.mac,.gr3>*,.tgl,.two>*,.wt,.go,.cam,.fntg>*,.band>*';
export const fitD = (root) => {
  let left = $$('.d:not(.ttl)', root); left.forEach((e) => e.style.setProperty('--fit', 1));
  const over = (e) => { const p = e.parentElement.closest(BOX) || e.parentElement; return (e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1) || p.scrollWidth > p.clientWidth + 1; };
  for (let k = .94; k > .4 && left.length; k *= .94) { left = left.filter(over); left.forEach((e) => e.style.setProperty('--fit', k.toFixed(3))); }
};
/* ---------- Bøyde felt for Uke, Mål, Innstillinger, Hvorfor og Oppstart ---------- */
export class Bends {
  constructor(cls, bands, full) {
    this.v = document.createElement('div'); this.v.className = `view first ${cls} ${full ? 'full' : ''}`; this.in = document.createElement('div'); this.in.className = 'bends'; this.v.append(this.in); this.full = full; views.append(this.v); this.set(bands); this.v._b = this;
    this.v.addEventListener('scroll', () => { const y = this.v.scrollTop; this.sv = y - (this.sy ?? y); this.sy = y; wake(this); }, { passive: true });
    draggable(this.v, { start: () => { }, move: ({ dy, y, x }) => { if (!this.v.classList.contains('fit')) return; this.dr = { dy, y }; this.cx = x; wake(this); }, end: () => { this.dr = null; wake(this); } });
    setTimeout(() => this.v.classList.remove('first'), 1300);
  }
  set(bands) { const keep = this.v.scrollTop;
    bands.forEach((b, i) => { if (b.btn) b.c = bands[i - 1].c; }); this.bands = bands; this.in.innerHTML = ''; this.svg = mkSvg(bands.length); this.in.append(this.svg); this.b = mkBends(bands.length); this.cx = 200;
    this.el = bands.map((b, i) => { const e = document.createElement('div'); e.className = 'band fly'; e.style.cssText = `--i:${i};--bg:${b.c[0]};color:${b.c[1]}`; e.innerHTML = `<div class="${b.btn ? 'gob' : b.x || ''}">${b.h}</div>`; this.svg.children[i].setAttribute('fill', b.c[0]); this.in.append(e); return e; });
    // flyrekkefølgen teller fra første felt, både i svg og html
    this.el.forEach((e, i) => { const k = [['-105%', '-60px', '-16deg'], ['108%', '90px', '19deg'], ['-108%', '240px', '22deg'], ['70%', '760px', '-24deg']][i % 4]; for (const t of [e, this.svg.children[i]]) { t.style.setProperty('--fx', k[0]); t.style.setProperty('--fy', k[1]); t.style.setProperty('--fr', k[2]); } });
    hydrate(this.in); this.size(); this.v.scrollTop = keep; this.sy = this.v.scrollTop; roll(this.in); this.after?.();
  }
  size() {
    fitD(this.in); const H = this.v.clientHeight, hs = this.el.map((e, i) => { e.firstChild.style.height = 'auto'; e.style.height = 'auto'; return Math.max(e.firstChild.offsetHeight, this.bands[i].min || 0); });
    const sum = hs.reduce((a, b) => a + b, 0), g = this.bands.reduce((a, b) => a + (b.g || 0), 0), free = Math.max(0, H - sum); this.T = Math.max(H, sum); this.w = this.v.clientWidth;
    let y = 0; this.y = hs.map((h, i) => { const t = h + (g ? free * (this.bands[i].g || 0) / g : 0), r = y; this.el[i].style.height = this.el[i].firstChild.style.height = t + 'px'; this.el[i].style.transformOrigin = `0 ${-r}px`; this.svg.children[i].style.transformOrigin = '0 0'; y += t; return r; });
    this.in.style.height = this.T + 'px'; this.v.classList.toggle('fit', sum <= H + 1); this.el.forEach((e, i) => { e.style.top = this.y[i] + 'px'; }); wake(this);
  }
  frame(dt) {
    let mv = false; const sv = this.sv || 0; this.sv = sv * .8; if (Math.abs(this.sv) < .2) this.sv = 0;
    this.b.forEach((b, i) => {
      b.to = i ? clamp(-sv * 1.5, -34, 34) : 0; if (this.dr && i) b.to += clamp(this.dr.dy * .4, -62, 62) * Math.exp(-(((this.y[i] - this.dr.y) / 170) ** 2));
      mv = b.step(dt) || mv; this.svg.children[i].setAttribute('d', edgePath(this.y[i], b.x, clamp(this.cx, this.w * .15, this.w * .85), 0, this.w, this.T + 900)); this.el[i].firstChild.style.transform = `translateY(${(b.x * .45).toFixed(1)}px)`;
    });
    return mv || !!this.sv || !!this.dr;
  }
  kick() { this.b.forEach((b, i) => { if (i) b.v = (i % 2 ? 1 : -1) * 420; }); wake(this); }
  leave() { active.delete(this); this.v.classList.remove('first'); void this.v.offsetWidth; this.v.classList.add('leave'); const v = this.v; setTimeout(() => v.remove(), calm() ? 0 : 520); }
}
export const V = { cur: null, full: null, orbs: [], face: null, top: null }; // vanlig del, fullskjerm over den, åpnede dager i Uke og den som fyller skjermen
export const sizeViews = () => { V.cur?.size(); for (const o of V.orbs) o.b.size(); V.full?.size(); };
export const show = (cls, bands) => { const o = V.cur; V.cur = new Bends(cls, bands); if (o) { o.v.style.zIndex = 2; o.v.classList.add('leave0'); o.v.style.pointerEvents = 'none'; setTimeout(() => o.v.remove(), calm() ? 0 : 700); } };
export const openFull = (cls, bands) => { V.full?.leave(); V.full = new Bends(cls, bands, true); V.full.v.setAttribute('role', 'dialog'); };
export const closeFull = () => { V.full?.leave(); V.full = null; };

export const pal = (k, i) => C()[k][i], paper = () => [C().paper, C().ink], black = () => [C().ink, '#fff'];
// Hovedknappen som siste felt: samme farge som feltet over, med den svarte flaten oppå
export const goBand = (act, t, min = 150) => ({ btn: true, min, h: `<button class="go" data-act="${act}"><span class="d">${t}</span></button>` });

/* ---------- Ark med den svarte flaten nederst ---------- */
export const sheet = (cls, col, html, label, save) => {
  closeSheet(); const e = document.createElement('div'); e.className = `sheet ${cls}`; e.setAttribute('role', 'dialog'); e.style.color = col[1];
  e.innerHTML = `<div class="bgr" style="background:${col[0]}"></div><div class="top">${html}</div><button class="go"><span class="d">${label}</span></button>`; $('#over').append(e);
  e.addEventListener('focusin', (x) => e.classList.toggle('typing', x.target.matches('input,textarea'))); e.addEventListener('focusout', () => e.classList.remove('typing'));
  $('.go', e).onclick = () => { if (save(e) === false) return; e.classList.remove('typing'); document.activeElement?.blur(); e.classList.add('done'); setTimeout(() => e.remove(), calm() ? 0 : 650); };
  hydrate(e); fitD(e); roll(e); return e;
};
export const closeSheet = () => $$('.sheet:not(.done):not(.shut)').forEach((e) => { document.activeElement?.blur(); e.classList.add('shut'); setTimeout(() => e.remove(), calm() ? 0 : 340); });
export const pick = (g, v) => $$(`[data-g=${g}]`).forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === String(v)));
export const chips = (g, a, on) => `<div class="ch">${a.map(([v, t]) => `<button data-g="${g}" data-v="${v}" aria-pressed="${v === on}">${t}</button>`).join('')}</div>`;
// Meldinger om dagen legger seg over avkryssingen, så den kan trykkes igjen.
const lift = () => { const q = $('.day.on .quick'), a = app.getBoundingClientRect(); if (q) toast.style.setProperty('--up', `${a.bottom - q.getBoundingClientRect().top + 8}px`); else toast.style.removeProperty('--up'); };
export const say = (html, ms = 6000, up = false) => { up &&= A.showChecks; clearTimeout(say.t); delete toast.dataset.gap; toast.className = up ? 'up' : ''; if (up) lift(); toast.innerHTML = `<div>${html}</div>`; const end = say.end = () => { if (toast.contains(document.activeElement) && document.activeElement.matches('input')) say.t = setTimeout(end, 2500); else toast.innerHTML = ''; }; say.t = setTimeout(end, ms); };
/** Lar meldingen stå litt til når den er i bruk. */
export const linger = (ms) => { clearTimeout(say.t); say.t = setTimeout(say.end, ms); };
/** Noe annet har skjermen, så meldinger om film, brev og tomme dager må vente. */
export const busy = () => !!$('.sheet,.camera,.film,.view.full') || !!toast.innerHTML;
export const hush = () => { clearTimeout(say.t); toast.innerHTML = ''; delete toast.dataset.gap; };
