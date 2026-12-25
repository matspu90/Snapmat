// Månedens matfarger, samlemerkene og brevet. Lastes først når en av dem åpnes.
import { $, $$, C, V, calm, esc, goBand, openFull, pal, paper, stripeHtml, app } from './kit';
import { A, dayMeals, meals, today } from './store';
import { badgeList, closeBar } from './cards';
import { keep } from './main';
import { DAY, MONTHS, dateText, dayOf, isoMonth } from '../core/time';
import { shares, stripe } from '../core/foodcolor';

const white = () => ['#ffffff', C().ink];

/* ---------- Fargen på maten ---------- */
let month = '';
const months = () => [...new Set([...meals.filter((m) => m.photo).map((m) => isoMonth(dayOf(m.t) + DAY / 2)), isoMonth(today() + DAY / 2)])];
const SAY = { green: 'Du spiser grønt.', red: 'Du spiser rødt.', yellow: 'Du spiser gult.', beige: 'Du spiser beige.', blue: 'Du spiser blått.' };
const drawColors = () => {
  const all = months(), i = all.indexOf(month), t0 = Date.parse(`${month}-01`), days = [];
  for (let d = t0; isoMonth(d + DAY / 2) === month; d += DAY) days.push(d);
  const ms = days.flatMap(dayMeals), n = ms.filter((m) => m.colors?.length).length, s = shares(ms), name = MONTHS[+month.slice(5) - 1];
  const bands = [
    { c: paper(), h: `${closeBar('Fargen på maten')}<div class="row"><h1 class="d" style="--z:46">${name[0].toUpperCase()}${name.slice(1)}</h1><div class="seg"><button data-act="colprev" aria-label="Måneden før" ${i > 0 ? '' : 'disabled'}>‹</button><button data-act="colnext" aria-label="Måneden etter" ${i < all.length - 1 ? '' : 'disabled'}>›</button></div></div>` },
    { c: white(), g: 1, min: 430, h: `<div class="mhue">${days.map((d, k) => `<div style="--i:${k}"><span>${k % 5 === 4 || !k ? k + 1 : ''}</span><u data-stripe="${d}">${stripeHtml(stripe(dayMeals(d)))}</u></div>`).join('')}</div>` },
    { c: pal('uke', 1), h: n < 5 ? `<h2 class="d" style="--z:34">${n ? 'For få bilder ennå' : 'Ingen farger ennå'}</h2><p>Fargene kommer fra bildene av maten. Etter fem bilder ser du hva det blir mest av.</p>`
      : `<h2 class="d" style="--z:38">${SAY[s[0].id]}</h2><div class="shr">${s.map((x) => `<span>${x.name}</span><span>${x.pct} %</span><u style="--h:${x.pct}%"></u>`).join('')}</div><small style="display:block;margin-top:8px">Fra ${n} bilder. Lys og tallerken påvirker fargene litt.</small>` },
    goBand('closefull', 'Lukk', 116)];
  if ($('.view.farger:not(.leave)')) V.full.set(bands); else openFull('farger', bands);
};
export const openColors = (id) => { const all = months(); month = all.includes(id) ? id : all.at(-1); drawColors(); };
export const stepColors = (d) => { const all = months(), i = all.indexOf(month) + d; if (all[i]) { month = all[i]; drawColors(); } };

/* ---------- Samlemerker ---------- */
export const openBadges = () => {
  const all = badgeList(), won = all.filter((b) => b.won).length;
  openFull('merker', [
    { c: paper(), h: `${closeBar('Samlemerker')}<h1 class="d" style="--z:46">${won} av ${all.length}</h1><p>For vaner, aldri for vekt eller lite mat. Et merke du har fått, mister du ikke.</p>` },
    { c: pal('maal', 0), g: 1, h: `<div class="bdg">${all.sort((a, b) => !!b.won - !!a.won || b.have / b.n - a.have / a.n).map((b, k) => { const c = C().dag[b.i % 7], f = C().dag[(b.i + 3) % 7]; return b.won ? `<div style="--i:${k};background:${c[0]};color:${c[1]}"><b class="d">${b.n}</b><span style="background:${f[0]};color:${f[1]}">${b.t}<small>${dateText(b.won)}</small></span></div>` : `<div class="off" style="--i:${k}"><b class="d">${b.n}</b><span>${b.t}<small>${b.have} av ${b.n}<u style="--h:${b.have / b.n * 100}%"></u></small></span></div>`; }).join('')}</div>` },
    goBand('closefull', 'Lukk', 116)]);
};

/* ---------- Brevet ---------- */
const show = () => {
  const l = A.letter;
  openFull('brev', [
    { c: pal('maal', 3), h: `${closeBar('Brev fra deg')}<h1 class="d" style="--z:46">Skrevet ${dateText(l.at)}</h1>` },
    { c: white(), g: 1, h: `<p class="ltr">${esc(l.text)}</p>` },
    { c: pal('maal', 0), h: '<div class="row"><button class="lnk" data-act="writeletter">Skriv nytt</button><button class="lnk" data-act="againletter">Send på nytt om 30 dager</button></div>' },
    goBand('closefull', 'Lukk', 116)]);
};
export const openRead = () => {
  const l = A.letter; if (!l) return;
  const first = !l.read; l.read ||= today(); delete l.hush; keep();
  if (!first || calm()) return show();
  // Konvolutten åpner seg først, og brevet ligger klart bak.
  $$('.fx.env').forEach((e) => e.remove());
  const e = document.createElement('div'); e.className = 'fx env'; e.setAttribute('aria-hidden', 'true'); e.style.setProperty('--c', C().dag[1][0]);
  e.innerHTML = '<div class="back"></div><div class="page"></div><div class="pocket"></div><div class="flap"></div>'; app.append(e);
  const [, page, , flap] = e.children, out = 'cubic-bezier(.2,.9,.25,1)';
  e.animate([{ transform: 'translateY(420px) rotate(16deg)' }, { transform: 'rotate(-2deg)' }], { duration: 380, easing: out, fill: 'both' });
  flap.animate([{ transform: 'rotateX(0)' }, { transform: 'rotateX(178deg)' }], { duration: 300, delay: 420, easing: 'ease-in-out', fill: 'both' });
  page.animate([{ transform: 'none' }, { transform: 'translateY(-135px)' }], { duration: 320, delay: 700, easing: out, fill: 'both' });
  setTimeout(show, 960);
  const a = e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, delay: 1120, fill: 'both' }); a.onfinish = a.oncancel = () => e.remove();
};
