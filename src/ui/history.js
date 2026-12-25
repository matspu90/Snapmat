// Historikk: loddrett tråd med alle måltider, søk og hurtigdraing. Bare synlige rader finnes i DOM.
import { $, $$, C, Spring, calm, clamp, esc, hist, hydrate, ic, lerp, stripeHtml, wake } from './kit';
import { dayMeals, first, meals, title, today } from './store';
import { stripe } from '../core/foodcolor';
import { DAY, DAYS, MONTHS, dayOf, hm, isoWeek, wd } from '../core/time';

const IH = 96, SH = 40;
export const H = {
  mode: 'maned', q: '', dirty: true, svx: new Spring(0, 160, 12), rows: [], pool: new Map(),
  build() {
    hist.className = 'hist'; hist.innerHTML = `<div class="head"><div class="row"><span class="mon d" aria-live="off"></span><button class="lnk" data-act="poster">Plakat</button></div><div class="find">${ic('find')}<input type="search" placeholder="Søk i mat, dag eller måned" aria-label="Søk i historikken" enterkeyhint="search"><button hidden aria-label="Tøm søket">${ic('x')}</button></div></div>
      <svg id="thread" aria-hidden="true"></svg><div class="list"><div></div></div><div class="scrub" role="slider" tabindex="0" aria-label="Hopp i tid" aria-orientation="vertical"><div class="marks"></div><div class="bub"><b></b><span class="d"></span></div><div class="knob">↕</div></div>
      <div class="steps"><div class="seg">${[['uke', 'Uker'], ['maned', 'Måneder'], ['ar', 'År']].map(([k, t]) => `<button data-mode="${k}" aria-pressed="${k === 'maned'}">${t}</button>`).join('')}</div><button data-jump="start">Start</button><button data-jump="end">I dag</button></div><div class="none" hidden></div>`;
    this.l = $('.list', hist); this.c = this.l.firstChild; this.th = $('#thread'); this.mon = $('.mon', hist); this.sc = $('.scrub', hist); this.kn = $('.knob', hist); this.bub = $('.bub', hist); this.none = $('.none', hist); this.in = $('.find input', hist); this.x = $('.find button', hist);
    this.l.addEventListener('scroll', () => { const y = this.l.scrollTop; if (!this.jump) this.svx.to = clamp((y - (this.sy ?? y)) * .55, -26, 26); this.sy = y; this.jump = false; this.draw(); wake(this); }, { passive: true });
    this.in.oninput = () => { this.q = this.in.value; this.x.hidden = !this.q; this.lay(); this.end(); }; this.in.onkeydown = (e) => { if (e.key === 'Enter') this.in.blur(); };
    this.x.onclick = () => this.clear();
    const at = (e) => { const r = this.sc.getBoundingClientRect(), k = r.height / this.sc.offsetHeight; this.scrub(clamp(((e.clientY - r.top) / k - 24) / (this.sc.offsetHeight - 48), 0, 1)); };
    this.sc.addEventListener('pointerdown', (e) => { if (!this.rows.length) return; this.sc.setPointerCapture(e.pointerId); this.sc.classList.add('drag'); at(e); }); this.sc.addEventListener('pointermove', (e) => { if (this.sc.classList.contains('drag')) at(e); });
    for (const t of ['pointerup', 'pointercancel']) this.sc.addEventListener(t, () => this.sc.classList.remove('drag'));
    this.sc.addEventListener('keydown', (e) => { const d = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (d) { e.preventDefault(); this.to(this.stepFrom(this.top() ?? today(), d)); } });
  },
  clear() { this.q = this.in.value = ''; this.x.hidden = true; this.lay(); this.end(); },
  hay(m) { const d = dayOf(m.t), D = new Date(d); return `${title(m)} ${m.note} ${m.tags?.join(' ') ?? ''} ${m.kind} ${DAYS[wd(d)]} ${D.getUTCDate()}. ${MONTHS[D.getUTCMonth()]} ${D.getUTCFullYear()} uke ${isoWeek(d)}`.toLowerCase(); },
  lay() {
    const w = this.q.toLowerCase().trim().split(/\s+/).filter(Boolean); this.hits = w.length ? meals.filter((m) => { const h = this.hay(m); return w.every((x) => h.includes(x)); }) : meals;
    this.rows = []; let y = 8, d = -1; for (const m of this.hits) { const md = dayOf(m.t); if (md !== d) { d = md; this.rows.push({ y, h: SH, d, key: 'd' + d }); y += SH; } this.rows.push({ y, h: IH, d, m, key: 'm' + m.id }); y += IH; }
    this.tot = y + 24; this.c.style.height = this.tot + 'px'; for (const e of this.pool.values()) e.remove(); this.pool.clear(); this.a = 0; this.b2 = -1; this.dirty = false; this.marks();
    this.none.hidden = !!this.hits.length; this.th.style.display = this.sc.style.display = this.hits.length ? '' : 'none';
    if (!this.hits.length) { this.none.innerHTML = `<p>${this.q ? `Ingen måltider passer med «${esc(this.q)}».` : 'Her kommer alt du logger, i rekkefølge.'}</p>${this.q ? '<button data-act="clearq">Tøm søket</button>' : ''}`; this.mon.textContent = this.q ? '0 treff' : 'Historikk'; }
  },
  size() { const hd = $('.head', hist).offsetHeight, ft = 60; const top = hd, bot = this.dh + ft; this.none.style.top = this.l.style.top = this.sc.style.top = this.th.style.top = top + 'px'; this.l.style.bottom = this.sc.style.bottom = bot + 'px'; $('.steps', hist).style.bottom = this.dh + 'px'; this.vh = hist.clientHeight - top - bot; this.sc.style.height = this.vh + 'px'; this.th.setAttribute('height', this.vh); this.bub.style.width = hist.clientWidth - 86 + 'px'; this.fitMon(); this.marks(); },
  unit(t, dir = 0) { const D = new Date(t); if (this.mode === 'uke') return Math.floor(t / DAY) * DAY - wd(t) * DAY + dir * 7 * DAY; if (this.mode === 'ar') return Date.UTC(D.getUTCFullYear() + dir, 0, 1); return Date.UTC(D.getUTCFullYear(), D.getUTCMonth() + dir, 1); },
  stepFrom(t, dir) { return clamp(this.unit(t, dir), first(), today()); },
  range() { return [this.rows[0]?.d ?? first(), this.rows.at(-1)?.d ?? today()]; },
  marks() {
    if (!this.vh || !this.rows.length) return; const [a, b] = this.range(), span = Math.max(DAY, b - a), P = (t) => 24 + (t - a) / span * (this.vh - 48); let h = '', y0 = 0; const keep = this.mode; this.mode = keep === 'uke' ? 'uke' : 'maned';
    for (let t = this.unit(a, 0); t <= b; t = this.unit(t, 1)) { if (t < a) continue; const D = new Date(t), big = this.mode === 'uke' ? D.getUTCDate() <= 7 : D.getUTCMonth() % 3 === 0; h += `<i class="tk" style="top:${P(t) - 1.5}px;width:${keep === 'ar' ? 8 : big ? 20 : 11}px"></i>`; }
    this.mode = keep; for (let y = new Date(a).getUTCFullYear(); y <= new Date(b).getUTCFullYear(); y++) h += `<span class="yr" style="top:${P(Math.max(a, Date.UTC(y, 0, 1))) + (Date.UTC(y, 0, 1) < a ? -10 : 0)}px">${y}</span>`;
    $('.marks', hist).innerHTML = h; this.P = P; this.draw();
  },
  // Lange måneder krympes så de får plass i alle skrifter.
  fitMon() { const e = this.mon; let k = 1; e.style.setProperty('--fit', 1); while (k > .5 && e.scrollWidth > e.clientWidth) e.style.setProperty('--fit', k *= .94); },
  find(y) { let a = 0, b = this.rows.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (this.rows[m].y <= y) a = m; else b = m - 1; } return a; },
  top() { return this.rows[this.find(this.l.scrollTop + this.vh / 2)]?.d; },
  scrub(f) {
    const [a, b] = this.range(), raw = a + f * (b - a); let t = f > .985 ? b : f < .015 ? a : clamp(this.unit(raw), a, b); this.jump = true; const old = this.st; this.st = t; this.to(t);
    const D = new Date(t), c = C().dag[wd(raw)]; this.bub.style.setProperty('--c', c[0]); this.bub.style.setProperty('--t', c[1]);
    const M = MONTHS[D.getUTCMonth()], cap = M[0].toUpperCase() + M.slice(1); $('b', this.bub).textContent = this.mode === 'uke' ? `${M} ${D.getUTCFullYear()}` : this.mode === 'maned' ? D.getUTCFullYear() : t === a ? `fra ${M}` : ''; $('.d', this.bub).textContent = this.mode === 'uke' ? `Uke ${isoWeek(t)}` : this.mode === 'maned' ? cap : D.getUTCFullYear();
    this.kf = f; this.knob(); if (old !== t) { this.svx.v += old < t ? 260 : -260; wake(this); }
  },
  to(t) { let r = this.rows.findIndex((x) => x.d >= t); if (r < 0) r = this.rows.length - 1; this.jump = true; this.l.scrollTop = this.rows[r].y - 4; },
  end() { this.jump = true; this.l.scrollTop = 1e9; this.draw(); },
  knob() { const [a, b] = this.range(), f = this.sc.classList.contains('drag') ? this.kf : this.l.scrollTop / Math.max(1, this.l.scrollHeight - this.l.clientHeight); let y = 24 + clamp(f, 0, 1) * (this.vh - 48); if (!this.sc.classList.contains('drag') && this.P) { const m = this.l.scrollHeight - this.l.clientHeight; y = f > .999 || m <= 0 ? this.vh - 24 : f < .001 ? 24 : clamp(this.P(this.top()), 24, this.vh - 24); } this.kn.style.top = y + 'px'; this.bub.style.top = clamp(y, 62, this.vh - 62) + 'px'; this.sc.setAttribute('aria-valuetext', this.mon.textContent); },
  draw() {
    if (hist.hidden || !this.rows.length || !this.vh) return; const y = this.l.scrollTop, a = this.find(y - 200), b = Math.min(this.rows.length - 1, this.find(y + this.vh + 200)); const keep = new Set(), fresh = this.fresh;
    for (let i = a; i <= b; i++) {
      const r = this.rows[i]; keep.add(r.key); if (this.pool.has(r.key)) continue; const e = document.createElement(r.m ? 'button' : 'div'), c = C().dag[wd(r.d)][0];
      if (r.m) { e.className = 'it' + (fresh ? ' new' : ''); e.dataset.meal = r.m.id; e.style.cssText = `--c:${c};height:${IH}px`; e.innerHTML = `<time>${r.m.wholeDay ? '' : hm(r.m.t)}</time><span class="dot"></span><span class="im" ${r.m.photo ? `data-ph="${r.m.id}"` : ''}>${r.m.photo ? '' : ic('pen')}</span><span><b>${esc(title(r.m))}</b><small>${r.m.wholeDay ? 'Hele dagen, fra tekst' : r.m.kind}</small></span>`; hydrate(e); if (fresh) [...e.children].forEach((x) => { x.style.animationDelay = (b - i) * 45 + 'ms'; }); }
      else { const D = new Date(r.d); e.className = 'sepd'; e.style.height = SH + 'px'; e.innerHTML = `<span>${r.d === today() ? 'I dag' : r.d === today() - DAY ? 'I går' : DAYS[wd(r.d)]} ${D.getUTCDate()}. ${MONTHS[D.getUTCMonth()]}</span><u data-stripe="${r.d}">${stripeHtml(stripe(dayMeals(r.d)))}</u>`; }
      e.style.top = r.y + 'px'; this.pool.set(r.key, e); this.c.append(e);
    }
    this.fresh = false; for (const [k, e] of this.pool) if (!keep.has(k)) { e.remove(); this.pool.delete(k); }
    const D = new Date(this.top()), M = MONTHS[D.getUTCMonth()], t = this.q ? `${this.hits.length} treff` : `${M[0].toUpperCase() + M.slice(1)} ${D.getUTCFullYear()}`; if (this.mon.textContent !== t) { this.mon.textContent = t; this.fitMon(); }
    this.a = a; this.b2 = b; this.knob(); this.line();
  },
  line() { // tråden er dagene i sine farger, og bøyer seg med farten
    const y = this.l.scrollTop, v = this.vh, X = (p) => 86 + this.svx.x * Math.sin(Math.PI * clamp(p / v, 0, 1)); let h = '', s = null; const seg = (r0, r1, d) => { let p = ''; const y0 = Math.max(-10, r0 - y), y1 = Math.min(v + 10, r1 - y); if (y1 <= y0) return; const n = Math.max(1, Math.ceil((y1 - y0) / 24)); for (let i = 0; i <= n; i++) { const q = lerp(y0, y1, i / n); p += `${i ? 'L' : 'M'}${X(q).toFixed(1)} ${q.toFixed(1)}`; } h += `<path d="${p}" stroke="${C().dag[wd(d)][0]}"/>`; };
    for (let i = this.a; i <= this.b2; i++) { const r = this.rows[i]; if (!s || s.d !== r.d) { if (s) seg(s.y, r.y, s.d); s = r; } if (r.m) { const e = this.pool.get(r.key); if (e) e.children[1].style.transform = `translateX(${(X(r.y + IH / 2 - y) - 86).toFixed(1)}px)`; } }
    const e = this.rows[this.b2]; if (s && e) seg(s.y, e.y + e.h, s.d); this.th.innerHTML = h;
  },
  frame(dt) { const m = this.svx.step(dt); this.svx.to *= .8; if (Math.abs(this.svx.to) < .2) this.svx.to = 0; this.line(); return m || !!this.svx.to; },
  open() { hist.hidden = false; this.size(); const k = this.l.scrollTop; if (this.dirty || !this.rows.length) this.lay(); this.size(); for (const e of this.pool.values()) e.remove(); this.pool.clear(); this.fresh = !calm(); this.end(); if (!calm()) { this.svx.v = 420; wake(this); } },
  refresh() { this.dirty = true; if (!hist.hidden) { const y = this.l.scrollTop; this.lay(); this.l.scrollTop = y; this.draw(); } },
};
