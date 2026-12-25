// Månedsplakaten. Lastes først når den åpnes. Vekt og mål er aldri med, for plakaten er laget for å deles.
import { $, C, F, goBand, ic, openFull, paper, say, V } from './kit';
import { A, allDays, dayMeals, meals, today } from './store';
import { closeBar } from './cards';
import { shareFile } from './flow';
import { DAY, MONTHS, dayOf, isoMonth, wd } from '../core/time';
import { RULE_KEYS, ruleState } from '../core/week';
import { mosaic, spread } from '../core/mosaic';
import { getPhoto } from '../core/photos';

const W = 1080, H = 1920, TOP = 330, END = 330, MAX = 120;
const BY_RULE = { candy: 'uten godteri', can: 'uten brus', bolt: 'uten energidrikk' };
let month = '', job = 0, file = null, url = '';

const months = () => [...new Set(meals.filter((m) => m.photo).map((m) => isoMonth(m.t)))];
const nameOf = (id) => { const n = MONTHS[+id.slice(5) - 1]; return n[0].toUpperCase() + n.slice(1); };

const draw = async (id, alive) => {
  const c = document.createElement('canvas'), x = c.getContext('2d'), col = C(), font = F(), ms = meals.filter((m) => isoMonth(m.t) === id);
  c.width = W; c.height = H;
  await document.fonts.load(`900 100px ${font.f}`);
  const pics = spread(ms.filter((m) => m.photo && !m.same), MAX), cells = mosaic(pics.length, W, H - TOP - END + 80);
  x.fillStyle = col.paper; x.fillRect(0, 0, W, H);
  for (const [i, m] of pics.entries()) {
    const { x: cx, y, w, h } = cells[i], cy = y + TOP - 40, day = col.dag[wd(dayOf(m.t))][0];
    x.fillStyle = day; x.fillRect(cx, cy, w, h);
    const f = await getPhoto(m.id, Math.max(w, h) < 360);
    if (!alive()) return null;
    if (f) {
      const b = await createImageBitmap(f), k = Math.max(w / b.width, h / b.height), sw = w / k, sh = h / k;
      x.drawImage(b, (b.width - sw) / 2, (b.height - sh) / 2, sw, sh, cx, cy, w, h); b.close();
    }
    x.fillStyle = day; x.fillRect(cx, cy + h - 12, w, 12);
  }
  // Bøyde felt over og under, som i appen.
  const text = (t, px, py, size, max, high = Infinity) => {
    x.font = `900 ${size}px ${font.f}`;
    const q = x.measureText(t), k = Math.min(1, max / q.width, high / q.actualBoundingBoxAscent); x.font = `900 ${size * k}px ${font.f}`;
    x.fillText(t, px, py);
  };
  const [bg, fg] = col.dag[0];
  x.fillStyle = bg; x.beginPath(); x.moveTo(0, 0); x.lineTo(W, 0); x.lineTo(W, TOP - 30); x.quadraticCurveTo(W / 2, TOP + 50, 0, TOP - 30); x.fill();
  x.fillStyle = fg; x.textBaseline = 'alphabetic'; text(nameOf(id), 60, 232, 200, W - 120, 132); text(id.slice(0, 4), 62, 78, 44, 300);
  x.fillStyle = col.ink; x.beginPath(); x.moveTo(0, H); x.lineTo(W, H); x.lineTo(W, H - END + 30); x.quadraticCurveTo(W / 2, H - END - 50, 0, H - END + 30); x.fill();
  const days = [...allDays().keys()].filter((d) => isoMonth(d + DAY / 2) === id && dayMeals(d).length), held = (k) => { let n = 0; for (let d = Date.parse(`${id}-01`); isoMonth(d + DAY / 2) === id && d <= today(); d += DAY) if (ruleState(A, k, d) > 0) n++; return n; };
  const best = RULE_KEYS.filter((k) => A.rules[k]).map((k) => [held(k), BY_RULE[k]]).sort((a, b) => b[0] - a[0])[0];
  const stats = [[ms.length, ms.length === 1 ? 'måltid' : 'måltider'], [days.length, days.length === 1 ? 'dag logget' : 'dager logget'], ...(best?.[0] ? [[best[0], `${best[0] === 1 ? 'dag' : 'dager'} ${best[1]}`]] : [])];
  const cw = (W - 120) / stats.length;
  stats.forEach(([n, t], i) => { const px = 60 + i * cw; x.fillStyle = col.dag[4][0]; text(String(n), px, H - 118, 130, cw - 30); x.fillStyle = '#fff'; text(t, px, H - 62, 34, cw - 30); });
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); c.width = c.height = 0;
  return new File([blob], `snapmat-${id}.jpg`, { type: 'image/jpeg' });
};

const show = async () => {
  const all = months(), i = all.indexOf(month), id = ++job, alive = () => id === job && !!$('.poster');
  file = null;
  const bands = [
    { c: paper(), h: `${closeBar('Månedsplakat')}<div class="row"><h1 class="d" style="--z:46">${nameOf(month)}</h1><div class="seg"><button data-act="posterprev" aria-label="Måneden før" ${i > 0 ? '' : 'disabled'}>‹</button><button data-act="posternext" aria-label="Måneden etter" ${i < all.length - 1 ? '' : 'disabled'}>›</button></div></div>` },
    { c: C().uke[0], g: 1, h: `<div class="poster" role="img" aria-label="Plakat for ${nameOf(month).toLowerCase()}"><p>Lager plakaten</p></div>` },
    goBand('postershare', 'Del eller lagre', 116)];
  if ($('.poster')) V.full.set(bands); else openFull('plakat', bands);
  try {
    const f = await draw(month, alive); if (!f || !alive()) return;
    file = f; URL.revokeObjectURL(url); url = URL.createObjectURL(f);
    const e = $('.poster'); e.innerHTML = ''; e.style.backgroundImage = `url(${url})`; e.classList.add('in1');
  } catch (e) { console.error(e); if (alive()) $('.poster p').textContent = 'Plakaten ble ikke laget. Lukk og prøv igjen.'; }
};
export const open = (id) => {
  const all = months();
  if (!all.length) return say(`<span style="flex:1;padding:10px 0">${ic('pic')} Plakaten trenger minst ett bilde</span>`, 3000);
  month = all.includes(id) ? id : all.at(-1); void show();
};
export const step = (d) => { const all = months(), i = all.indexOf(month) + d; if (all[i]) { month = all[i]; void show(); } };
export const share = async () => {
  if (!file) return;
  try { await shareFile(file); } catch (e) { if (e.name !== 'AbortError') say('<span style="flex:1;padding:10px 0">Delemenyen åpnet seg ikke. Prøv en gang til.</span>'); }
};
