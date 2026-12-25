// Uka: sju ruter som bøyer seg når du drar.
import { $, C, F, NS, Spring, V, app, calm, clamp, dock, draggable, edgePath, esc, hydrate, ic, lerp, mkBends, mkSvg, tn, wake, week } from './kit';
import { A, allDays, dayMeals, goal, meals, mon, now, title, today } from './store';
import { again } from '../core/repeat';
import { DAY, DAYS, dateText, hm, wd } from '../core/time';
import { sumNut } from '../core/nutrition';
import { isWorn } from '../core/week';
import { mix } from '../core/color';
import { faded } from './night';
import { tint } from './full';

// Ett trykk logger det du pleier å spise nå.
const againHtml = (m) => `<button class="tile again" style="--i:3" data-again="${m.id}" aria-label="Logg samme som sist: ${esc(title(m))}"><div class="pic" ${m.photo ? `data-ph="${m.id}"` : ''}>${m.photo ? '' : `<em>${esc(title(m))}</em>`}<time>+ Logg</time></div><span>Som sist</span></button>`;
// Streken går litt forbi målet, så det synes når dagen er over. Merket viser selve målet.
const OVER = 1.3;
const meter = (kcal) => { const t = goal()?.kcal; return t ? `<span class="mtr" role="img" aria-label="av ${tn(t)} kcal"><i style="width:${Math.min(100, kcal / t / OVER * 100).toFixed(1)}%"></i><u style="left:${(100 / OVER).toFixed(1)}%"></u></span>` : ''; };
const dayAt = (i) => mon() + i * DAY;
// Slitte dager krøller seg i begge hjørner øverst. Hjørnet klippes ut av feltet, så fargen over synes bak.
const CURL = [11, 17];
const curls = (y, x0, x1, l, r) => `M${x0 + l} ${y}C${x0 + l * 1.05} ${y + l * .75} ${x0 + l * .75} ${y + l * 1.05} ${x0} ${y + l}ZM${x1 - r} ${y}C${x1 - r * 1.05} ${y + r * .75} ${x1 - r * .75} ${y + r * 1.05} ${x1} ${y + r}Z`;
const wornPath = (y, b, cx, x0, x1, y1, l, r) => `M${x0} ${(y + l).toFixed(1)}L${(x0 + l).toFixed(1)} ${y.toFixed(1)}Q${cx.toFixed(1)} ${(y + 2 * b).toFixed(1)} ${(x1 - r).toFixed(1)} ${y.toFixed(1)}L${x1} ${(y + r).toFixed(1)}V${y1}H${x0}Z`;
export const W = {
  p: new Spring(wd(today()), 190, 21), k: new Spring(0, 170, 24), b: mkBends(7), cu: Array.from({ length: 7 }, () => new Spring(0, 150, 13)), worn: [], cx: 200, y: [], drag: null, open: wd(today()),
  build() {
    week.innerHTML = ''; this.svg = mkSvg(7); week.append(this.svg); this.paths = [...this.svg.children]; this.paths.forEach((p) => p.removeAttribute('class')); const g = document.createElementNS(NS, 'g'); this.flaps = this.paths.map(() => { const p = document.createElementNS(NS, 'path'); g.append(p); return p; }); this.svg.append(g);
    this.el = DAYS.map((n, i) => { const e = document.createElement('div'); e.className = 'band'; e.innerHTML = `<button class="hit" aria-label="Åpne ${n.toLowerCase()}"></button><div class="ttl d">${n}</div><div class="cnt"></div><div class="day"></div>`; e.dataset.i = i; week.append(e); return e; });
    this.t = this.el.map((e) => $('.ttl', e)); this.c = this.el.map((e) => $('.cnt', e)); this.d = this.el.map((e) => $('.day', e)); this.ot = []; this.fill();
  },
  fill(only) {
    const col = C().dag;
    this.el.forEach((e, i) => {
      const old = isWorn(A, allDays(), dayAt(i), today()), c = old ? faded(col[i], C().paper, C().ink) : col[i], was = this.paths[i].getAttribute('fill');
      this.paths[i].setAttribute('fill', c[0]); this.flaps[i].setAttribute('fill', mix(c[0], C().ink, .3)); e.style.color = c[1]; e.classList.toggle('worn', old);
      this.cu[i].to = old ? 1 : 0;
      // Fylles dagen inn, kommer fargen tilbake og feltet retter seg ut.
      if (this.worn[i] === dayAt(i) && !old && !calm()) { this.paths[i].animate([{ fill: was }, { fill: c[0] }], { duration: 900, easing: 'ease-out' }); this.b[i].v = 620; }
      this.worn[i] = old ? dayAt(i) : 0; if (!i) V.top = old ? [C().paper, C().ink] : c; // bak de krøllede hjørnene på mandag
      if (only !== undefined && only !== i) return;
      const ms = dayMeals(dayAt(i)), late = dayAt(i) > today(); this.n = this.n || []; this.n[i] = ms.length;
      const sm = dayAt(i) === today() ? again(meals, now()) : null;
      const row = $('.ph3', this.d[i]), key = `${dayAt(i)} ${ms.length} ${sm?.id ?? ''}`, x = row && this.rowOf?.[i] === key && row.scrollLeft + row.clientWidth < row.scrollWidth - 4 ? row.scrollLeft : 1e6; (this.rowOf ??= [])[i] = key;
      this.d[i].innerHTML = `<div class="ph3">${ms.length ? ms.map((m, j) => `<button class="tile" style="--i:${j}" data-meal="${m.id}"><div class="pic" ${m.photo ? `data-ph="${m.id}"` : ''}>${m.photo ? '' : `<em>${esc(title(m))}</em>`}${m.wholeDay ? '' : `<time>${hm(m.t)}</time>`}</div><span>${m.wholeDay ? 'Hele dagen' : m.kind}</span></button>`).join('')
        : `<div class="empty">${late ? '<p>Denne dagen har ikke vært ennå.</p>' : `<p>${dayAt(i) === today() ? 'Ingenting logget i dag ennå.' : 'Ingenting logget. Det teller ikke som en glipp.'}</p>${sm ? '' : `<button data-fill="${dayAt(i)}">Fyll inn</button>`}`}</div>`}${sm ? againHtml(sm) : ''}</div>${late || !A.showChecks ? '' : checkHtml(dayAt(i))}`; hydrate(this.d[i]); $('.ph3', this.d[i]).scrollLeft = x; /* nyeste måltid først i syne */ const sum = sumNut(ms); this.kc = this.kc || []; this.kc[i] = sum.v[0] ? `<span class="kc">ca. ${tn(Math.round(sum.v[0] / 10) * 10)} kcal</span>${meter(sum.v[0])}` : '';
    });
    this.last = null; wake(this); tint();
  },
  // Måler dagnavnene: like høye bokstaver i alle skrifter, men aldri bredere enn det er plass til ved siden av dato og kalorier
  meas() {
    const fnt = F(), x = this.cv = this.cv || document.createElement('canvas').getContext('2d'); x.font = `900 100px ${fnt.f}`;
    const a = x.measureText('T'), g = x.measureText('Søndag'), cap = a.actualBoundingBoxAscent / 100, base = .5 + (a.fontBoundingBoxAscent - a.fontBoundingBoxDescent) / 200;
    if (!this.ruler) { this.ruler = document.createElement('div'); this.ruler.className = 'd ruler'; app.append(this.ruler); }
    const wide = (q) => { this.ruler.style.fontVariationSettings = fnt.open(q); return Math.max(...DAYS.map((d) => { this.ruler.textContent = d; return this.ruler.offsetWidth; })) / 100; };
    this.m = { O: Math.min(this.z * .72 / cap, (this.wd - 158) / wide(1)), C: Math.min(this.cl * .53 / cap, (this.wd - 108) / wide(0)), mid: base - cap / 2, low: base + g.actualBoundingBoxDescent / 100 };
  },
  // Runde kort er også høyere: de lukkede dagene og avkryssingen gir fra seg plass.
  size() { const H = week.clientHeight, D = dock.offsetHeight; this.H = H; this.V = H - this.dh; this.wd = week.clientWidth; const tall = A.tiles === 'round'; this.cl = clamp(this.V * (tall ? .06 : .079), 27, tall ? 40 : 50); this.op = this.V - 6 * this.cl; this.z = clamp(this.op * .31, 44, 89); this.meas(); const tiny = this.op < 236, qh = tiny ? 44 : 48; app.classList.toggle('short', this.z < 88); app.classList.toggle('tiny', tiny); app.style.setProperty('--qh', qh + 'px'); app.style.setProperty('--ln', clamp(Math.floor((this.op - this.head() - 10 - (A.showChecks ? qh + 10 : 0) - (tall ? 72 : 60)) / 15.6), 1, 8)); this.last = null; wake(this); },
  head() { return Math.max(16 + this.m.O * this.m.low, this.z < 88 ? 84 : 108); },
  frame(dt) {
    if (!this.H) return false;
    let mv = false; const dr = this.drag;
    if (dr?.on) { this.p.v = 0; mv = true; } else mv = this.p.step(dt);
    mv = this.k.step(dt) || mv;
    const p = this.p.x, k = clamp(this.k.x, 0, 1.1), k1 = clamp(k, 0, 1);
    let y = 0; const oy = this.y; this.y = [];
    const o = DAYS.map((_, i) => clamp(1 - Math.abs(i - clamp(p, 0, 6)), 0, 1)); const over = p < 0 ? p : p > 6 ? p - 6 : 0;
    for (let i = 0; i < 7; i++) { this.y[i] = lerp(y, i * this.H / 7, k1); y += this.cl + (this.op - this.cl) * o[i]; }
    const x0 = lerp(0, 82, k1), x1 = lerp(this.wd, 87, k1);
    this.b.forEach((b, i) => {
      let to = 0; if (oy.length && dt) to = clamp(-(this.y[i] - oy[i]) / dt * .05, -46, 46);
      if (dr?.on) { const f = Math.exp(-(((this.y[i] - dr.y) / 150) ** 2)); to += clamp(dr.dy * .34, -58, 58) * f - over * 60 * f; }
      if (i === 0) to = Math.max(to, 0); b.to = to * (1 - k1); mv = b.step(dt) || mv || Math.abs(to) > .3;
      mv = this.cu[i].step(dt) || mv; const u = Math.max(0, this.cu[i].x) * (1 - k1), y = this.y[i], cx = lerp(this.cx, (x0 + x1) / 2, k1);
      this.paths[i].setAttribute('d', u ? wornPath(y, b.x, cx, x0, x1, this.H, CURL[0] * u, CURL[1] * u) : edgePath(y, b.x, cx, x0, x1, this.H));
      this.flaps[i].setAttribute('d', u ? curls(y, x0, x1, CURL[0] * u, CURL[1] * u) : '');
    });
    week.style.setProperty('--fade', 1);
    for (let i = 0; i < 7; i++) {
      const m = this.m, h = (this.y[i + 1] ?? this.V) - this.y[i], q = o[i], bend = this.b[i].x * .5, fs = parseFloat(this.fsz = this.fsz || getComputedStyle(this.t[i]).fontSize);
      const zO = m.O / fs, zC = m.C / fs, s = lerp(zC, zO, q);
      this.el[i].style.transform = `translate3d(0,${(this.y[i] + bend).toFixed(1)}px,0)`; this.el[i].style.height = Math.max(0, h) + 'px'; this.el[i].style.opacity = clamp(1 - k1 * 2.4, 0, 1);
      const pull = clamp(this.b[i].v * .0007, -.18, .18);
      this.t[i].style.transform = `translateY(${lerp(this.cl / 2 - m.mid * fs * s, 8, q).toFixed(1)}px) scale(${s.toFixed(4)},${(s * (1 + pull)).toFixed(4)})`;
      const w = Math.round(q * 40) / 40; if (this.ot[i] !== w) { this.ot[i] = w; this.t[i].style.fontVariationSettings = F().open(w); }
      const op = q > .5, txt = op ? `<span class="dt">${dateText(dayAt(i))}</span>${this.kc[i]}${this.n[i] ? `<button class="fin" data-fin="${dayAt(i)}" aria-pressed="${!!A.done[dayAt(i)]}">${A.done[dayAt(i)] ? 'Avsluttet ✓' : 'Avslutt dagen'}</button>` : ''}` : dayAt(i) > today() || (!this.n[i] && dayAt(i) < A.firstUse) ? '' : String(this.n[i] || (dayAt(i) === today() ? '0' : 'Fyll inn')); if (this.ct?.[i] !== txt) { (this.ct = this.ct || [])[i] = txt; this.c[i].innerHTML = txt; }
      this.c[i].style.transform = `translateY(${lerp((this.cl - 24) / 2, 14, q)}px)`; this.c[i].style.opacity = Math.abs(q - .5) * 2;
      this.d[i].classList.toggle('on', q > .62 && k1 < .2); if (q > .02) { const th = this.head(); this.d[i].style.top = th + 'px'; this.d[i].style.height = Math.max(90, this.op - th - 10) + 'px'; }
    }
    return mv;
  },
  goDay(d) { this.go((d - mon()) / DAY); },
  go(i, v = 0) { this.open = clamp(i, 0, 6); this.p.to = this.open; this.p.v = v; wake(this); },
};
W.p.unit = W.k.unit = .1; W.cu.forEach((c) => { c.unit = .1; });
// Ett trykk = klart, ett til = glipp, ett til = ikke svart. Alle dager kan rettes.
export const QUICK = [['candy', 'Uten godteri og chips', 'Spiste godteri'], ['can', 'Uten brus', 'Drakk brus'], ['bolt', 'Uten energidrikk', 'Energidrikk uten trening', 'Energidrikk, men trente']];
// Kort tekst på knappen: spørsmål til det er besvart, så svaret.
const SHORT = { candy: ['Godteri?', 'Uten godteri', 'Spiste godteri'], can: ['Brus?', 'Uten brus', 'Drakk brus'], bolt: ['Energi?', 'Uten energi', 'Uten trening', 'Drakk og trente'] };
export const checkHtml = (d) => `<div class="quick">${QUICK.map(([k, yes, no, ok], j) => { const v = A.checks[k][d] || 0, t = v < 0 ? no : v === 2 ? ok : yes; return `<button data-quick="${k}" data-day="${d}" style="--i:${j}" class="${v > 0 ? 'yes' : v < 0 ? 'no' : ''}" aria-label="${t}${v ? '' : ', ikke krysset av'}"><i>${v > 0 ? ic('ok') : v < 0 ? ic('x') : ''}</i>${SHORT[k][v < 0 ? 2 : v === 2 ? 3 : v ? 1 : 0]}</button>`; }).join('')}</div>`;

draggable(week, {
  start() { W.drag = { on: true, p0: W.p.x, dy: 0, y: 0 }; },
  move({ dy, y, x }) { let p = W.drag.p0 - dy / 135; p = p < 0 ? p * .3 : p > 6 ? 6 + (p - 6) * .3 : p; W.p.x = p; W.drag.dy = dy; W.drag.y = y; W.cx = clamp(x, W.wd * .15, W.wd * .85); wake(W); },
  end(v) { W.drag = null; const t = W.p.x - v / 135 * .16; W.go(Math.round(t), -v / 135); },
});
