// Ukefilmen: bildene i rekkefølge på omtrent ti sekunder, med karakterene til slutt. Spilles bare i appen.
import { $, C, F, V, app, calm, goBand, openFull, pal, paper } from './kit';
import { dayMeals, mon } from './store';
import { closeBar, filmPics, gradeRow, info, weekColors } from './cards';
import { dropGrades } from './fx';
import { DAYS, WEEK, dayOf, hm, isoWeek, wd } from '../core/time';
import { spread } from '../core/mosaic';
import { stripe } from '../core/foodcolor';
import { getPhoto } from '../core/photos';

// Høyst tre bytter i sekundet, så filmen ikke blinker.
const TOTAL = 9600, CARD = 360, MIN = 334, MAX = 900, AHEAD = 4;

/** Dagskort og bilder med starttid. */
const reel = (m0) => {
  const slow = calm(), pics = spread(filmPics(m0), slow ? 10 : 26), out = []; let t = 0, day = -1;
  const days = new Set(pics.map((m) => dayOf(m.t))).size, card = slow ? 700 : CARD, ms = Math.min(MAX, Math.max(slow ? MAX : MIN, (TOTAL - days * card) / pics.length));
  for (const m of pics) { const d = dayOf(m.t); if (d !== day) { day = d; out.push({ t, ms: card, d }); t += card; } out.push({ t, ms, d, m }); t += ms; }
  return { items: out, end: t };
};
const end = (m0) => {
  const back = Math.round((mon() - m0) / WEEK), w = info(back), hues = w.days.some((d) => stripe(dayMeals(d.day)).length);
  openFull('slutt', [
    { c: paper(), h: `${closeBar('Ukefilmen')}<h1 class="d" style="--z:78;white-space:nowrap">Uke ${isoWeek(m0)}</h1>` },
    { c: pal('uke', 3), g: 1, h: gradeRow(w, info(back + 1)) },
    ...(hues ? [{ c: ['#ffffff', C().ink], h: weekColors(w) }] : []),
    { c: pal('maal', 1), h: `<button class="lnk" data-film="${m0}">Spill igjen</button>` },
    goBand('closefull', 'Lukk', 116)]);
  dropGrades(V.full);
};
export const play = async (m0) => {
  if ($('.film')) return;
  const { items, end: total } = reel(m0); if (!items.length) return;
  const e = document.createElement('div'); e.className = 'film'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'Ukefilmen');
  e.innerHTML = '<canvas></canvas><div class="bar"><i></i></div><button class="shut">Hopp over</button>'; app.append(e);
  const c = $('canvas', e), x = c.getContext('2d'), bar = $('.bar i', e), k = Math.min(2, devicePixelRatio || 1), W = c.width = Math.round(app.clientWidth * k), H = c.height = Math.round(app.clientHeight * k), col = C().dag, font = F(), slow = calm();
  const ready = new Map(); let on = true, now = 0, last = 0, at = 0;
  const stop = (show) => { if (!on) return; on = false; for (const b of ready.values()) b.close?.(); ready.clear(); if (show) end(m0); e.remove(); };
  $('.shut', e).onclick = () => stop(true);
  // Bare de neste bildene ligger i minnet. Et bilde som mangler, blir et felt i dagens farge.
  const fill = (from) => {
    for (let i = from; i < Math.min(items.length, from + AHEAD); i++) {
      const m = items[i].m; if (!m || ready.has(i)) continue; ready.set(i, 'wait');
      getPhoto(m.id, false).then((f) => (f ? createImageBitmap(f) : null)).catch(() => null).then((b) => { if (on && i >= at) ready.set(i, b ?? 'none'); else b?.close(); });
    }
  };
  const text = (t, px, py, size, max, color) => { x.fillStyle = color; x.font = `900 ${size}px ${font.f}`; const w = x.measureText(t).width; if (w > max) x.font = `900 ${size * max / w}px ${font.f}`; x.fillText(t, px, py); };
  const draw = (it, i, q) => {
    const [bg, fg] = col[wd(it.d)], foot = H * .14, h = H - foot;
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    if (!it.m) {
      // Feltet kommer inn med buet kant, som i uka.
      const s = slow ? 1 : Math.min(1, q * 2.4), y = H * (1 - s) ** 2, prev = col[(wd(it.d) + 6) % 7][0];
      if (s < 1) { x.fillStyle = prev; x.fillRect(0, 0, W, H); x.fillStyle = bg; x.beginPath(); x.moveTo(0, y); x.quadraticCurveTo(W / 2, y - H * .16 * (1 - s), W, y); x.lineTo(W, H); x.lineTo(0, H); x.fill(); }
      return text(DAYS[wd(it.d)], W * .05, H * .54 + y, H * .15, W * .9, fg);
    }
    const b = ready.get(i);
    if (b?.width) {
      const u = 1 - (1 - q) ** 3, z = slow ? 1 : 1.16 - .1 * u, r = Math.max(W / b.width, h / b.height) * z, sw = W / r, sh = h / r;
      x.drawImage(b, (b.width - sw) / 2, (b.height - sh) / 2, sw, sh, 0, 0, W, h);
    }
    x.fillStyle = bg; x.beginPath(); const bend = slow ? 0 : H * .035 * Math.exp(-q * 5) * Math.cos(q * 9); x.moveTo(0, h); x.quadraticCurveTo(W / 2, h - bend * 2, W, h); x.lineTo(W, H); x.lineTo(0, H); x.fill();
    text(DAYS[wd(it.d)], W * .05, H - foot * .36, foot * .5, W * .6, fg);
    if (!it.m.wholeDay) { x.textAlign = 'right'; text(hm(it.m.t), W * .95, H - foot * .36, foot * .3, W * .28, fg); x.textAlign = 'left'; }
  };
  fill(0); await document.fonts.load(`900 100px ${font.f}`).catch(() => {});
  const frame = (t) => {
    if (!on) return;
    const dt = Math.min(60, t - (last || t)); last = t; let next = now + dt;
    // Filmen venter hvis neste bilde ikke er klart.
    const to = items.findLastIndex((i) => i.t <= next); if (to > at && items[at + 1].m && ready.get(at + 1) === 'wait') next = items[at].t + items[at].ms - .01;
    now = next; if (now >= total) return stop(true);
    const i = items.findLastIndex((y) => y.t <= now);
    if (i !== at) { for (let j = at; j < i; j++) { ready.get(j)?.close?.(); ready.delete(j); } at = i; } fill(at);
    draw(items[at], at, (now - items[at].t) / items[at].ms); bar.style.transform = `scaleX(${now / total})`;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
};
