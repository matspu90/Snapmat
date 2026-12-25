// Karakterkortet, Mål med vektkurve, målprogram og Innstillinger. Alt er felt som tegnes av Bends.
import { C, SYSTEMS, FONTS, app, black, chips, dm, esc, grade, kg, kg1, num, pal, paper, stripeHtml, tn } from './kit';
import { A, S, allDays, dayMeals, goal, goalOf, meals, mon, title, today } from './store';
import { DAY, DAYS, WEEK, dateText, isoWeek, monOf, wd } from '../core/time';
import { ACTS, MIN_DAYS, PROGRAMS, SEX, ZONE_KCAL as ZK, ZONE_MACRO as ZM, okWeeks, program, suggest, sumNut, tooFast, weekly } from '../core/nutrition';
import { duel } from '../core/duel';
import { shares, stripe } from '../core/foodcolor';
import { badgeCounts, shownBadges } from '../core/badges';
import { flip, lift } from './night';
import { RULES, RULE_KEYS, ruleState, rulesOn, streak, weekInfo } from '../core/week';

const cmp = (a, b) => (!a || !b ? '' : a === b ? 'Som uka før' : a < b ? `Opp fra ${b}` : `Ned fra ${b}`);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
export const info = (back) => weekInfo(A, allDays(), mon() - back * WEEK, today());
export const firstBack = () => (meals.length ? Math.max(0, Math.round((mon() - monOf(Math.floor((meals[0].t - 4 * 36e5) / DAY) * DAY)) / WEEK)) : 0);

/* ---------- Uke ---------- */
const macro = (n, x, m, c, floor, end) => {
  const pc = x / m, d = Math.round(Math.abs(x - m)), H = (q) => Math.min(100, q / 1.5 * 100), top = 1 + ZM;
  return `<div class="mac"><b>${n}</b><span class="d" style="--z:44">${num(Math.round(x))}</span><small>av ${m} g</small><div class="glass" role="img" aria-label="${n}: ${Math.round(x)} av ${m} gram"><i class="lvl" style="--h:${H(floor ? pc : Math.min(pc, top))}%;background:${c[0]}"></i>${pc > top && !floor ? `<i class="ovr" style="--h:${H(pc) - H(top)}%;--b:${H(top)}%"></i>` : ''}<u style="--b:${H(1 - ZM)}%;--h:${H(2 * ZM)}%"></u></div><b class="st">${!x ? 'Ingen tall' : end === 'thin' ? 'Foreløpig' : end === 'avg' && Math.abs(pc - 1) <= ZM ? 'I sonen' : pc > 1 ? `${d} g over` : end === 'today' ? `${d} g igjen` : `${d} g under`}</b></div>`;
};
const suggestion = (t) => {
  const ate = sumNut(dayMeals(today())).v, left = [t.kcal - ate[0], t.pro - ate[1], t.fett - ate[2]];
  const own = new Map(); for (const m of meals) if (m.nut && m.level && !m.wholeDay && m.title) own.set(m.title, m);
  const fit = [...own.values()].filter((m) => m.nut[0] > 100 && m.nut[0] <= left[0] && m.nut[2] <= left[2] * (1 + ZM)).sort((a, b) => b.nut[1] / b.nut[0] - a.nut[1] / a.nut[0])[0];
  if (!own.size || !ate[0]) return null;
  return fit ? `<h2 class="d" style="--z:36;margin:4px 0;overflow-wrap:anywhere">${esc(fit.title)}</h2><p>${fit.nut[1]} g protein og ca. ${tn(fit.nut[0])} kcal. Du har ca. ${tn(left[0])} kcal og ${Math.max(0, left[1])} g protein igjen.</p>`
    : `<p style="margin-top:4px">${left[0] <= 0 ? 'Dagens kalorier er brukt opp.' : 'Ingen av rettene dine passer i det som er igjen.'}</p>`;
};
/* Rutene dytter hverandre fra midten. Bredden er andelen av poengene, men aldri så smal at tallet ikke får plass. */
const duelHtml = (m0) => {
  const d = duel(A, allDays(), m0, today()), old = S.wk > 0, us = old ? `Uke ${isoWeek(m0)}` : 'Denne uka', them = old ? `uke ${isoWeek(m0 - WEEK)}` : 'forrige uke';
  if (d.state !== 'on') return `<b>Ukens duell</b><p>${d.state === 'soon' ? 'Første runde avgjøres når mandagen er over.' : old ? 'For lite logget til en duell denne uka.' : 'Starter når du har dager i forrige uke å måle deg mot.'}</p>`;
  const head = d.a === d.b ? 'Helt likt' : d.a > d.b ? `${us} ${old ? 'vant' : 'leder'}` : `${them[0].toUpperCase()}${them.slice(1)} ${old ? 'vant' : 'leder'}`;
  const span = d.days.length === 7 ? 'Hele uka' : d.days.length === 1 ? `Bare ${DAYS[wd(d.days[0])].toLowerCase()}` : `${DAYS[wd(d.days[0])]} til ${DAYS[wd(d.days.at(-1))].toLowerCase()}`;
  return `<b>Ukens duell</b><h2 class="d" style="--z:40;margin:2px 0 8px">${head}</h2><div class="row"><small><b>${us}</b></small><small><b>${them[0].toUpperCase()}${them.slice(1)}</b></small></div>
    ${d.rounds.map((r, i) => `<div class="duel" style="--i:${i};--w:${Math.round(Math.min(80, Math.max(20, 100 * (r.a + .5) / (r.a + r.b + 1))))}%" role="img" aria-label="${r.name}: ${us} ${r.a}, ${them} ${r.b}"><span class="d">${r.a}</span><em>${r.name}</em><span class="d">${r.b}</span></div>`).join('')}<small style="display:block;margin-top:10px">${span}, begge uker. Ett poeng per dag for ferdig logging${d.rounds.length === 3 ? ', holdte regler' : ''} og bra mat.</small>`;
};
/** Ukesnittet, eller én dag i kontrastfarger når `day` er 0 til 6. */
/** Karakterene for uka, med det som ligger bak. */
export const gradeRow = (w, pr) => {
  const pizza = w.days.flatMap((d) => dayMeals(d.day)).filter((m) => m.tags?.includes('frossenpizza')).length;
  const gt = [w.grades[0] ? `${w.done} av ${w.elapsed} dager ferdige` : `${w.done} av ${MIN_DAYS} dager ferdige`,
    w.mon + 6 * DAY < A.rulesStart ? `Fra ${dateText(A.rulesStart)}` : !w.grades[1] ? `${w.answered} av ${MIN_DAYS} dager svart` : w.broken ? `${plural(w.broken, 'dag', 'dager')} med glipp` : 'Ingen glipp',
    w.grades[2] ? (pizza ? `Frossenpizza ${plural(pizza, 'gang', 'ganger')}` : 'Fra råvarene i maten') : `${w.full.length} av ${MIN_DAYS} dager med tall`];
  return `<div class="gr3">${['Logging', 'Regler', 'Kosthold'].map((n, i) => i === 1 && !rulesOn(A).length ? '' : `<div><b>${n}</b><span class="d" style="--z:104;line-height:1">${w.grades[i] ? grade(w.grades[i]) : '–'}</span><small>${gt[i]}${cmp(w.grades[i], pr.grades[i]) ? `<br><b>${cmp(w.grades[i], pr.grades[i])}</b>` : ''}</small></div>`).join('')}</div>`;
};
export const filmPics = (m0) => Array.from({ length: 7 }, (_, i) => dayMeals(m0 + i * DAY)).flat().filter((m) => m.photo && !m.same);
/** Sju søyler med fargene fra bildene. Dager uten farger er tomme rammer. */
export const weekColors = (w) => `<div class="hues">${w.days.map((d, i) => `<span><u data-stripe="${d.day}">${stripeHtml(stripe(dayMeals(d.day)))}</u>${DAYS[i].slice(0, 3)}</span>`).join('')}</div>`;
const colorHtml = (w) => { const s = shares(w.days.flatMap((d) => dayMeals(d.day)))[0]; return `<div class="row"><b>Fargen på maten</b><button class="lnk" data-act="colors">Hele måneden</button></div>${s ? `<h2 class="d" style="--z:36;margin:2px 0 10px">Mest ${s.name.toLowerCase()}</h2>` : ''}${weekColors(w)}`; };
export const ukeBands = (day = -1) => {
  const n = (c) => (day < 0 ? c : flip(c, C().ink)), f = (c) => (day < 0 ? c : lift(c, C().ink));
  const w = info(S.wk), pr = info(S.wk + 1), t = goal(), sel = day < 0 ? null : w.days[day], v = sel ? sel.v : w.avg.map((x, k) => (k ? x : Math.round(x / 10) * 10));
  const isToday = sel?.day === today(), thin = !sel && w.full.length < MIN_DAYS, waiting = w.days.reduce((a, d) => a + d.wait, 0), ref = t?.kcal ?? 2000, max = Math.max(ref * 1.35, ...w.days.map((d) => d.v[0]));
  const what = sel ? isToday ? 'Hittil i dag' : 'Hele dagen' : 'Snitt per dag', dk = t ? v[0] - t.kcal : 0, end = sel ? (isToday ? 'today' : 'day') : thin ? 'thin' : 'avg';
  const kt = !v[0] ? 'Ingen tall ennå' : !t ? '' : isToday && dk < 0 ? `${tn(-dk)} igjen` : thin ? 'Foreløpig' : !sel && Math.abs(dk) <= t.kcal * ZK ? 'I sonen' : dk > 0 ? `${tn(dk)} over` : `${tn(-dk)} under`;
  const top = {}; for (const d of w.days) for (const m of dayMeals(d.day)) if (m.nut) { const o = (top[title(m)] ??= { n: 0, f: 0 }); o.n++; o.f += m.nut[2]; if (m.photo) o.id = m.id; }
  const F = Object.values(top).reduce((a, o) => a + o.f, 0), tl = F ? Object.entries(top).sort((a, b) => b[1].f - a[1].f).slice(0, 3) : [];
  const wkg = weekKg(w.mon);
  const an = A.analyses.findLast((a) => a.ids.some((id) => w.days.some((d) => dayMeals(d.day).some((m) => m.id === id)))), next = A.analyses.at(-1)?.nextStep, sug = !S.wk && t ? suggestion(t) : null;
  const bands = [
    { c: paper(), h: `<div class="row"><b>${sel ? `${dateText(sel.day)}, uke ${isoWeek(w.mon)}` : `${dm(w.mon)} – ${dm(w.mon + 6 * DAY)}`}${S.wk > 1 ? '<br><button class="lnk" data-act="now" style="min-height:30px">Til denne uka</button>' : ''}</b><div class="seg"><button data-act="older" aria-label="Uka før" ${S.wk >= firstBack() ? 'disabled' : ''}>‹</button><button data-act="newer" aria-label="Uka etter" ${S.wk ? '' : 'disabled'}>›</button></div></div><div class="row" style="min-height:calc(84.3px*var(--fs))"><h1 class="d" style="--z:78;white-space:nowrap">${sel ? DAYS[day] : `Uke ${isoWeek(w.mon)}`}</h1><b style="text-align:right;line-height:1.1"><span class="d" style="--z:34">${num((sel ?? w).n)}</span><br>${(sel ?? w).n === 1 ? 'måltid' : 'måltider'}</b></div>` },
    ...(waiting ? [{ c: black(), h: `<button class="row" style="width:100%;text-align:left" data-act="analyse"><span><b style="font-size:19px">Send til Claude</b><br><small>${plural(waiting, 'måltid', 'måltider')} venter på tall</small></span><b style="font-size:26px">›</b></button>` }] : []),
    { c: pal('uke', 0), h: `<div class="row" style="min-height:44px"><b>${what}</b>${sel ? '<button class="lnk" data-sel="-1">Vis snitt</button>' : '<small>Trykk på en dag</small>'}</div><div class="row" style="align-items:flex-end"><span class="d sum" style="--z:84;line-height:1">${v[0] ? num(tn(v[0])) : '–'}</span><span style="text-align:right;font-weight:800;line-height:1.2">${t ? `kcal av ${tn(t.kcal)}` : 'kcal'}<br>${kt}</span></div>
      <div class="bars ${t ? '' : 'nogoal'}" style="--g:${ref * (1 + ZK) / max * 100}%;--z0:${ref * (1 - ZK) / max * 100}%"><u></u>${w.days.map((d, i) => { const lim = t ? ref * (1 + ZK) : Infinity, o = d.v[0] - lim; return `<button data-sel="${i}" aria-pressed="${day === i}" aria-label="${DAYS[i]}: ${d.v[0] ? tn(d.v[0]) + ' kcal' : 'ingen tall'}"><span class="b"><i style="--h:${Math.min(d.v[0], lim) / max * 100}%"></i>${o > 0 ? `<em style="--h:${o / max * 100}%"></em>` : ''}</span>${DAYS[i].slice(0, 3)}</button>`; }).join('')}</div>` },
    t ? { c: ['#ffffff', C().ink], h: `<div class="macs">${macro('Protein', v[1], t.pro, f(pal('dag', 1)), true, end)}${macro('Fett', v[2], t.fett, f(pal('dag', 3)), false, end)}${macro('Karbo', v[3], t.karbo, f(pal('maal', 1)), false, end)}</div><small style="display:block;margin-top:10px">Tall fra bilder er omtrentlige. Målet er sonen mellom strekene, og ${sel ? 'hvitt' : 'svart'} er over.${sel ? (sel.wait ? ` ${plural(sel.wait, 'måltid', 'måltider')} mangler tall.` : '') : ` Snittet er fra ${plural(w.full.length, 'ferdig dag', 'ferdige dager')}${thin ? `, og det trengs ${MIN_DAYS}` : ''}.${w.fromText ? ` ${plural(w.fromText, 'dag', 'dager')} er anslått fra tekst.` : ''}`}</small>` }
      : { c: ['#ffffff', C().ink], h: `<div class="row"><p><b>Ingen mål ennå</b><br>Vekt, høyde og program gir tall for kalorier, protein, fett og karbo.</p><button class="lnk" data-act="bodyp">Sett mål</button></div>` },
    { c: pal('uke', 3), h: gradeRow(w, pr) },
    ...(filmPics(w.mon).length >= 3 ? [{ c: black(), h: `<button class="row" style="width:100%;text-align:left" data-film="${w.mon}"><span><b style="font-size:19px">Spill ukefilmen</b><br><small>${filmPics(w.mon).length} bilder på ti sekunder</small></span><b style="font-size:26px">›</b></button>` }] : []),
    { c: pal('maal', 1), h: duelHtml(w.mon) },
    ...(w.days.some((d) => stripe(dayMeals(d.day)).length) ? [{ c: ['#ffffff', C().ink], h: colorHtml(w) }] : []),
    ...(wkg ? [{ c: pal('maal', 0), h: `<div class="row"><span><b>Snittvekt</b><br><small>${wkg.txt}</small></span><span><span class="d" style="--z:44">${num(kg1(wkg.kg))}</span> <b>kg</b></span></div>` }] : []),
    ...(tl.length ? [{ c: pal('uke', 2), h: `<h2 class="d" style="--z:30">Mest fett kom fra</h2>${tl.map(([n, o]) => `<div class="tl"><i ${o.id ? `data-ph="${o.id}"` : ''}></i><span>${esc(n)}<small> ${plural(o.n, 'gang', 'ganger')}</small><u style="--h:${o.f / tl[0][1].f * 100}%"></u></span><b>${Math.round(o.f / F * 100)} %</b></div>`).join('')}` }] : []),
    ...(sug ? [{ c: pal('uke', 1), h: `<b>Passer resten av dagen</b>${sug}` }] : []),
    ...(an?.summary ? [{ c: paper(), h: `<div class="row"><b>Claude om maten</b><button class="lnk" data-copy="${esc(an.exportId)}">Kopier</button></div><p class="sel">${esc(an.summary)}</p>` }] : []),
    { c: black(), h: `<b>${next ? 'Neste uke' : 'Analyse'}</b><p style="font-size:20px;font-weight:800;line-height:1.2;margin:2px 0 8px">${next ? esc(next) : 'Send måltidene til Claude, så kommer kalorier, næring og råd her.'}</p><button class="lnk" data-act="analyse">Send til Claude eller lim inn svar</button><div style="height:calc(var(--bot) - 6px)"></div>` }];
  return bands.map((b) => ({ ...b, c: n(b.c) }));
};

/* ---------- Vekt ---------- */
const CH = 172, FUT = 21;
export const weekKg = (m0) => {
  const a = weekly(A.weights), x = a.find((w) => w.mon === m0), p = a.find((w) => w.mon === m0 - WEEK); if (!x) return null;
  const d = p ? Math.round(x.kg * 10) / 10 - Math.round(p.kg * 10) / 10 : null;
  return { kg: x.kg, txt: d === null ? 'Ingen veiing uka før' : Math.abs(d) < .05 ? 'Som uka før' : `${kg1(Math.abs(d))} kg ${d < 0 ? 'ned' : 'opp'} fra uka før` };
};
// Prikker er veiinger, streken er ukesnittet, feltet er farten programmet sikter mot.
const curve = () => {
  const T = today(), a = T - S.span * DAY, z = T + FUT * DAY, ws = A.weights.filter((w) => w.t >= a), wk = weekly(A.weights), sh = wk.filter((x) => x.t >= a), t = goal(), w = app.clientWidth - 36, X = (d) => 34 + (d - a) / (z - a) * (w - 42);
  curve.g = { ws, X, Y: () => 0 }; if (!ws.length) return '';
  const base = t && wk.find((x) => x.mon > monOf(A.progStart)), stop = base && z > base.t, end = base && base.kg - t.perWeek * (z - base.t) / WEEK, dev = base && .25 * (z - base.t) / WEEK, ks = [...ws.map((x) => x.kg), ...sh.map((x) => x.kg), ...(stop ? [end - dev, end + dev] : [])], lo = Math.floor(Math.min(...ks) - .1), hi = Math.ceil(Math.max(...ks) + .1), Y = (k) => 10 + (hi - k) / (hi - lo) * (CH - 38), P = (d, k) => `${X(d).toFixed(1)} ${Y(k).toFixed(1)}`;
  const st = Math.max(1, Math.ceil((hi - lo) / 5)), ys = []; for (let k = lo; k <= hi; k += st) ys.push(k); curve.g.Y = Y;
  const line = sh.map((x, i) => (i && x.mon - sh[i - 1].mon === WEEK ? 'L' : 'M') + P(x.t, x.kg)).join('');
  // Feltet kan starte før det som vises, så det klippes ved venstre kant.
  const bx = base ? Math.max(base.t, a) : 0, mid = base ? base.kg - t.perWeek * (bx - base.t) / WEEK : 0, bd = base ? .25 * (bx - base.t) / WEEK : 0;
  return `<div class="curve" data-curve><svg width="${w}" height="${CH}" role="img" aria-label="Ukesnitt, fra ${kg1(sh[0].kg)} til ${kg1(sh.at(-1).kg)} kilo">${stop ? `<path class="fld" d="M${P(bx, mid + bd)}L${P(z, end + dev)}L${P(z, end - dev)}L${P(bx, mid - bd)}Z"/>` : ''}${ys.map((k) => `<path class="gl" d="M30 ${Y(k)}H${w}"/><text x="0" y="${Y(k) + 5}">${k}</text>`).join('')}<path class="now" d="M${X(T)} 6V${CH - 24}"/><text x="34" y="${CH - 2}">${dm(a)}</text><text x="${X(T)}" y="${CH - 2}" text-anchor="middle">I dag</text><text x="${w}" y="${CH - 2}" text-anchor="end">${dm(z)}</text>
    ${ws.map((x, i) => `<circle style="--i:${Math.min(i, 30)}" cx="${X(x.t)}" cy="${Y(x.kg)}" r="3.5"/>`).join('')}<path class="tr" pathLength="1" d="${line}"/>${sh.map((x, i) => `<circle class="wk" style="--i:${i * 4}" cx="${X(x.t)}" cy="${Y(x.kg)}" r="6"/>`).join('')}<g class="cur" hidden><path d="M0 4V${CH - 24}"/><circle r="8"/></g></svg></div>`;
};
export const curveGeo = () => curve.g;
const foodDays = (m0) => weekInfo(A, allDays(), m0, today()).full.length;
/** Forslaget om 5 % færre eller flere kalorier, når fire uker er klare. */
export const advice = () => { const t = goal(), from = Math.max(A.progStart, A.adjustedAt), ok = t ? okWeeks(A.weights, from, today(), foodDays) : []; return { n: Math.min(4, ok.length), s: t ? suggest(ok, -t.perWeek) : null }; };
const weightHtml = () => {
  const t = goal(), w = weekKg(mon()), { n, s } = advice(), any = A.weights.some((x) => x.t >= today() - S.span * DAY);
  const v = tooFast(A.weights, A.progStart, today()) ? 'Du går ned mer enn 1 kilo i uka, to uker på rad. Spis litt mer, og snakk med legen hvis det fortsetter.' : !t ? '' : !s ? `${n} av 4 uker klare. Etter fire sier appen om kaloriene stemmer.` : !s.adj ? 'Du følger planen. Kaloriene stemmer.' : `Vekta ligger ${s.adj < 0 ? 'høyere' : 'lavere'} enn planen.`;
  return `<div class="row"><b id="cvl">Snitt denne uka</b><div class="seg">${[[31, 'Måned'], [90, '3 md.'], [365, 'År']].map(([d, l]) => `<button data-span="${d}" aria-pressed="${S.span === d}">${l}</button>`).join('')}</div></div><div class="row" style="justify-content:flex-start;align-items:baseline;gap:8px"><span class="d" id="cvn" style="--z:58">${w ? num(kg1(w.kg)) : '–'}</span><b>kg</b><b style="margin-left:auto">${w ? w.txt : 'Ikke veid denne uka'}</b></div>${any ? curve() : ''}${v ? `<p style="font-weight:700;margin-top:6px">${v}</p>` : ''}${s?.adj ? `<button class="lnk" data-act="adjust">Godta 5 % ${s.adj < 0 ? 'færre' : 'flere'} kalorier</button><br>` : ''}<small>${any ? `Prikker er veiinger, og streken er ukesnittet.${t ? ' Det lyse feltet er dit programmet sikter.' : ''} Dra i kurven for å se tallene.` : 'Kurven kommer når du har lagret vekta. To ganger i uka holder.'}</small>`;
};

/* ---------- Mål ---------- */
const tgl = (t) => `<div class="tgl">${[[tn(t.kcal), 'kcal'], [t.pro, 'g protein'], [t.fett, 'g fett'], [t.karbo, 'g karbo']].map(([n, l]) => `<div><span class="d" style="--z:34">${num(n)}</span><small>${l}</small></div>`).join('')}</div>`;
/** Merkene med teller og dagen de ble gitt. De som er klare først, så de som er nærmest. */
export const badgeList = () => { const n = badgeCounts(A, meals, allDays(), today()); return shownBadges(A).map((b, i) => ({ ...b, i, have: Math.min(b.n, n[b.id] ?? 0), won: A.badges[b.id] ?? 0 })); };
const badgeHtml = () => {
  const a = badgeList(), won = a.filter((b) => b.won).length, next = a.filter((b) => !b.won).sort((x, y) => y.have / y.n - x.have / x.n)[0];
  return `<button class="row" style="width:100%;text-align:left" data-act="badges"><span><b style="font-size:19px">Samlemerker, ${won} av ${a.length}</b><br><small>${next ? `Nærmest: ${next.n} ${next.t}, ${next.have} av ${next.n}` : 'Du har alle'}</small></span><b style="font-size:26px">›</b></button>`;
};
const letterHtml = () => {
  const l = A.letter, head = '<h2 class="d" style="--z:38">Brev til deg selv</h2>';
  if (!l) return `${head}<p>Skriv hvorfor du gjør dette nå. Du får det igjen etter 30 dager, eller etter en tung uke.</p><button class="lnk" data-act="writeletter">Skriv brevet</button>`;
  if (!l.read) return `${head}<p>Brevet er lukket. Det kommer ${l.due > today() ? dateText(l.due) : 'neste gang du åpner appen'}, eller etter en tung uke.</p><div class="row"><button class="lnk" data-act="letter">Åpne nå</button><button class="lnk" data-act="dropletter">Slett brevet</button></div>`;
  return `${head}<p>Skrevet ${dateText(l.at)}.</p><div class="row"><button class="lnk" data-act="letter">Les igjen</button><button class="lnk" data-act="writeletter">Skriv nytt</button></div>`;
};
const N = 17;
export const maalBands = () => {
  const c = [pal('maal', 1), pal('maal', 0), pal('maal', 1)], on = rulesOn(A), t = goalOf(), P = program(A.prog), T = today(), started = T >= A.rulesStart;
  return [{ c: pal('maal', 3), h: `<div class="row"><b>Hvorfor jeg gjør dette</b><button class="lnk" data-act="editwhy">${A.why ? 'Endre' : 'Skriv'}</button></div><h1 class="d" style="--z:40;overflow-wrap:anywhere">${esc(A.why || 'Skriv grunnen din her')}</h1>` },
    { c: pal('maal', 2), min: 118, h: `<div class="two"><button data-act="weight"><span class="d" style="--z:80">${A.bodySet || A.weights.length ? num(kg(A.weight)) : '–'}</span><span>kg nå, <u>${A.bodySet || A.weights.length ? 'ny vekt' : 'legg inn'}</u></span></button><button data-act="goal"><span class="d" style="--z:80">${A.bodySet ? num(kg(A.goal)) : '–'}</span><span>kg mål, <u>${A.bodySet ? 'endre' : 'legg inn'}</u></span></button></div>` },
    { c: pal('maal', 0), h: weightHtml() },
    { c: paper(), h: !A.bodySet ? `<h2 class="d" style="--z:44">Målprogram</h2><p>Fortell litt om deg, så regner appen ut kalorier, protein, fett og karbo.</p><button class="lnk" data-act="bodyp">Kom i gang</button>`
      : `<div class="row"><h2 class="d" style="--z:44">${P.n}</h2><button class="lnk" data-act="prog">Bytt program</button></div>${t.stop ? `<p><b>${t.stop}.</b> Velg et annet program.</p>` : `${tgl(t)}<p style="margin-top:8px;font-size:15px">${t.weeks ? `Omtrent ${kg1(t.perWeek)} kilo ned i uka. ${kg(A.goal)} kg om rundt ${t.weeks} uker.` : P.t + '.'}${A.adjust ? ` Justert ${A.adjust < 0 ? 'ned' : 'opp'} ${Math.round(Math.abs(A.adjust) * 100)} % etter vekta di.` : ''}</p>`}` },
    ...on.map((k, i) => { let held = 0, last = 0; for (let d = A.rulesStart; d <= T; d += DAY) { const r = ruleState(A, k, d); if (r) last++; if (r > 0) held++; } const n = streak(A, k, T);
      return { c: c[i], g: 1, h: `<div class="row"><b style="font-size:19px;line-height:1.15">${RULES[k]}</b><button class="lnk" data-why="${k}">Hvorfor?</button></div><div class="row" style="justify-content:flex-start;gap:8px;align-items:baseline"><span class="d" style="--z:52">${num(n)}</span><b>${n === 1 ? 'dag' : 'dager'} på rad</b></div>${started ? `<div class="dots">${Array.from({ length: N }, (_, j) => { const d = T - (N - 1 - j) * DAY, r = d < A.rulesStart ? 0 : ruleState(A, k, d); return `<i style="--i:${j + i * 5}" class="${r < 0 ? 'miss' : r ? '' : j === N - 1 ? 'now' : 'un'}"></i>`; }).join('')}</div><small>${last ? `Klarte ${held} av ${plural(last, 'dag', 'dager')}` : 'Svar på dagsvisningen, under maten'}</small>` : `<small>Teller fra ${dateText(A.rulesStart)}</small>`}` }; }),
    { c: black(), h: badgeHtml() },
    { c: paper(), h: letterHtml() },
    { c: pal('inn', 1), h: `<button class="row" style="width:100%;min-height:52px;padding:2px 6px calc(var(--bot) + 2px)" data-act="inn"><span class="inn"><span class="d" style="--z:36">Farger og innstillinger</span></span><b style="font-size:26px">›</b></button>` }];
};

/* ---------- Kropp og målprogram: brukes i oppstarten og fra Mål ---------- */
const segm = (k, a) => `<div class="ch" style="margin-top:6px">${a.map(([v, t]) => `<button data-body="${k},${v}" aria-pressed="${A.body[k] === v}">${t}</button>`).join('')}</div>`;
const stp = (k, t, u, v) => `<div class="stp"><b>${t}</b><button data-bw="${k},-1" aria-label="${t}, én ned">−</button><span class="d" id="b-${k}" style="--z:56;line-height:1">${num(v)}</span><button data-bw="${k},1" aria-label="${t}, én opp">+</button><small>${u}</small></div>`;
export const bodyBands = (bar) => [{ c: pal('maal', 1), g: 1, h: `${bar}<h1 class="d" style="--z:46;margin-bottom:6px">Litt om deg</h1>${stp('weight', 'Vekt nå', 'kg', kg(A.weight))}${stp('goal', 'Ønsket vekt', 'kg', kg(A.goal))}${stp('height', 'Høyde', 'cm', A.body.height)}${stp('age', 'Alder', 'år', A.body.age)}` },
  { c: pal('maal', 0), g: 1, h: `<b>Hvor mye beveger du deg?</b>${segm('act', ACTS)}<b style="display:block;margin-top:12px">Kjønn, brukes bare i formelen</b>${segm('sex', SEX)}<div id="preg" ${A.body.sex === 5 ? 'hidden' : ''}><b style="display:block;margin-top:12px">Gravid eller ammer?</b>${segm('preg', [[0, 'Nei'], [1, 'Ja']])}</div>` }];
export const progBands = (bar) => {
  const c = [3, 4, 5, 6, 2, 1];
  return [{ c: paper(), h: `${bar}<h1 class="d" style="--z:46">Velg program</h1><p>Regnet ut fra ${kg(A.weight)} kg, ${A.body.height} cm og ${A.body.age} år. <button class="lnk" data-act="bodyp" style="min-height:0;display:inline">Endre</button></p>` },
    ...PROGRAMS.map((p, i) => { const t = goalOf(p.id), on = A.prog === p.id && !t.stop; return { c: on ? black() : pal('dag', c[i]), g: 1, min: 64, x: 'tight', h: `<button data-prog="${t.stop ? '' : p.id}" ${t.stop ? 'disabled' : ''} aria-pressed="${on}" style="width:100%;text-align:left"><span class="row"><span class="d" style="--z:36">${p.n}</span><b style="white-space:nowrap">${t.stop ? '' : tn(t.kcal) + ' kcal'}</b></span><span style="display:block">${t.stop || p.t}</span></button>${on ? tgl(t) + `<small style="display:block;margin-top:6px">${t.weeks ? `${kg(A.goal)} kg om rundt ${t.weeks} uker. ` : ''}Du bruker ca. ${tn(t.tdee)} kcal om dagen.</small>` : ''}` }; })];
};
export const closeBar = (t) => `<div class="row" style="padding-top:var(--top)"><b>${t}</b><button class="lnk" data-act="closefull">Lukk</button></div>`;
export const sw = (act, t, s, on) => `<button class="lr" role="switch" aria-checked="${on}" data-act="${act}"><span>${t}${s ? `<br><small>${s}</small>` : ''}</span><span class="tog"></span></button>`;
const line = (act, t, s, b) => `<button class="lr" data-act="${act}"><span>${t}${s ? `<br><small>${s}</small>` : ''}</span><b class="lnk">${b}</b></button>`;

/* ---------- Innstillinger ---------- */
// Svart når det er mer enn en uke siden sist og noe er nytt.
const backupBand = () => {
  const last = Math.max(0, ...Object.values(A.backups)), d = last ? Math.floor((Date.now() - last) / DAY) : -1, old = meals.length && S.stale && (last ? d > 7 : today() - A.firstUse > 7 * DAY);
  return { c: old ? black() : pal('inn', 3), h: `<h2 class="d" style="--z:38">Backup</h2><p style="margin:2px 0">${d < 0 ? 'Ikke tatt ennå.' : d ? `Sist for ${plural(d, 'dag', 'dager')} siden.` : 'Tatt i dag.'} Alt ligger bare på denne telefonen.${S.store ? ` ${S.store}` : ''}</p><div class="row"><button class="lnk" data-act="backup">Ta backup</button><button class="lnk" data-act="restore">Gjenopprett</button></div>` };
};
export const innBands = () => [
  { c: pal('inn', 0), h: `<button class="lnk" data-act="maal">Tilbake til Mål</button><h1 class="d" style="--z:62">Innstillinger</h1>` },
  { c: pal('inn', 3), h: `<h2 class="d" style="--z:38;margin-bottom:8px">Farger</h2><div class="sysg">${SYSTEMS.map((s, i) => `<button data-sys="${i}" aria-pressed="${i === A.sys}"><span>${[...s.dag, s.maal[2], s.inn[1]].map((x) => `<i style="background:${x[0]}"></i>`).join('')}</span><b>${s.name}</b></button>`).join('')}</div>` },
  { c: pal('inn', 2), h: `<h2 class="d" style="--z:38;margin-bottom:8px">Skrift</h2><div class="fntg">${FONTS.map((f, i) => `<button class="${f.id}" data-font="${i}" aria-pressed="${i === A.font}"><span class="d" style="--z:34">${f.n}</span></button>`).join('')}</div>` },
  { c: pal('inn', 1), h: `<h2 class="d" style="--z:38">Kamera</h2>${chips('camera', [['live', 'I appen'], ['native', 'iPhones eget']], A.camera)}<p style="margin-top:8px;font-size:15px">${A.camera === 'live' ? 'Ett trykk tar bildet og lagrer det. iPhone kan spørre om tilgang når appen er startet på nytt. Slipp det i Innstillinger på iPhone: Apper, Safari, Kamera, Tillat.' : 'iPhones kamera med zoom og lys. Trykk «Bruk bilde» etterpå.'}</p>${A.camera === 'live' ? sw('autocam', 'Start rett i kameraet', 'Når du åpner appen', A.autoCam) : ''}${sw('calm', 'Rolig bevegelse', 'Følger også telefonens egen innstilling', A.calm)}` },
  { c: paper(), h: `<h2 class="d" style="--z:38">Matbokser</h2>${chips('tiles', [['round', 'Høye, runde kort'], ['sharp', 'Skarpe ruter']], A.tiles)}${sw('checks', 'Daglig avkryssing', 'Uten godteri, brus og energidrikk. Av gir større bilder, og svarene beholdes', A.showChecks)}` },
  ...(!A.showChecks ? [] : [{ c: pal('inn', 0), h: `<b>Regler fra ${dateText(A.rulesStart)}</b>${RULE_KEYS.map((k) => sw('rule-' + k, RULES[k], '', A.rules[k])).join('')}${line('rulestart', 'Startdato', `${dateText(A.rulesStart)} ${new Date(A.rulesStart).getUTCFullYear()}`, 'Endre')}` }]),
  { c: pal('inn', 3), h: `${line('prog', 'Målprogram', A.bodySet ? program(A.prog).n : 'Ikke valgt', A.bodySet ? 'Bytt' : 'Velg')}${line('bodyp', 'Kropp', A.bodySet ? `${kg(A.weight)} kg, ${A.body.height} cm, ${A.body.age} år` : 'Ikke fylt ut', 'Endre')}${line('editwhy', 'Min grunn', esc(A.why) || 'Ikke skrevet', 'Endre')}` },
  backupBand(),
  { c: pal('inn', 2), h: `<h2 class="d" style="--z:38">Start på nytt</h2>${line('restart', 'Ny periode', 'Nye mål og regler. Maten beholdes', 'Start')}${line('wipe', 'Slett alt', 'Mat, bilder, vekt og mål', 'Slett')}<small style="display:block;padding:8px 0 calc(var(--bot) + 8px)">Snapmat ${__VER__}</small>` }];

