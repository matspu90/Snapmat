// Arkene: skriv inn mat, ett måltid, tomme dager, vekt, grunn og startdato.
import { $, $$, C, V, app, busy, chips, clamp, closeFull, closeSheet, draggable, esc, goBand, hush, kg, kg1, num, openFull, pal, paper, pick, linger, say, setNum, sheet, tn } from './kit';
import { A, add, allDays, drop, find, meals, nextId, now, title, today } from './store';
import { DAY, DAYS, KINDS, MIN, dateText, dayName, dayOf, fromInput, hm, isoDay, kindAt, toInput, wd } from '../core/time';
import { LETTER_DAYS } from '../core/letter';
import { logWeight } from '../core/nutrition';
import { gaps } from '../core/week';
import { PORTIONS, repeat, setPortion, usual } from '../core/repeat';
import { copyPhoto, getPhoto } from '../core/photos';
import { keep, refresh, see } from './main';
import { closeBar } from './cards';

const AT = { Frokost: 480, Lunsj: 720, Mellommat: 930, Middag: 1050, Kvelds: 1260 };
const undoBtn = '<button data-act="undo">Angre</button>';
export const remove = (m) => { drop(m); keep([], [m.id]); refresh(); };
const added = (m, text) => { add(m); keep([m]); refresh(); see(m); say(`<span style="flex:1">${text}</span>${undoBtn}${m.wholeDay ? '' : portionRow(m)}`, m.wholeDay ? 6000 : 8000); say.undo = () => { remove(m); hush(); }; };

/** Logger et tidligere måltid på nytt, på dagen som er valgt. */
export const copyMeal = async (src, day) => {
  const t = day === today() ? now() : day + (AT[src.kind] ?? 720) * MIN, m = repeat(src, nextId(), t, day === today() ? kindAt(t) : src.kind, Date.now());
  // Bildet følger med, så dagen ser riktig ut. Feiler det, er måltidet likevel lagret.
  try { m.photo = src.photo && await copyPhoto(src.id, m.id); } catch (e) { console.warn(e); }
  added(m, `Lagret som ${m.kind.toLowerCase()}`);
};
/** Valgfri porsjon. Samme knapp en gang til fjerner valget. */
export const portionRow = (m) => `<div class="por" role="group" aria-label="Porsjon">${PORTIONS.map(([v, n]) => `<button data-por="${v}" data-of="${m.id}" aria-pressed="${m.portion === v}">${n}</button>`).join('')}</div>`;
export const choosePortion = (id, v) => {
  const m = find(id); if (!m) return;
  setPortion(m, m.portion === v ? undefined : v, Date.now()); keep([m]); refresh(); linger(5000);
  $$(`[data-of="${id}"]`).forEach((b) => b.setAttribute('aria-pressed', b.dataset.por === m.portion));
};

export const openAdd = (day = today(), whole = false) => {
  const T = today(), st = { d: day, whole, kind: day === T ? kindAt(now()) : 'Middag' }, same = usual(meals, now(), 6);
  const ds = () => { const a = [[T, 'I dag'], [T - DAY, 'I går']]; if (!a.some((x) => x[0] === st.d)) a.push([st.d, `${dayName(st.d)} ${dateText(st.d)}`]); return a; };
  const e = sheet('add', C().dag[wd(day)], `<div class="row"><h1 class="d" style="--z:44">Hva spiste du?</h1><button class="lnk" data-act="shut">Lukk</button></div>${chips('whole', [['0', 'Ett måltid'], ['1', 'Hele dagen']], whole ? '1' : '0')}<textarea class="in" rows="3" maxlength="1500" aria-label="Hva spiste du?" style="margin-top:10px"></textarea><div id="ds"></div><div id="ks">${chips('kind', KINDS.map((k) => [k, k]), st.kind)}</div>
    ${same.length ? `<div class="same">${same.map((m) => `<button data-same="${m.id}"><i ${m.photo ? `data-ph="${m.id}"` : ''}></i>${esc(title(m))}</button>`).join('')}</div>` : ''}`, 'Lagre', () => {
    const t = $('.in', e).value.trim(); if (!t) { $('.in', e).focus(); return false; }
    const m = { id: nextId(st.whole), t: st.whole ? st.d + 720 * MIN : st.d === T ? now() : st.d + AT[st.kind] * MIN, kind: st.whole ? 'Middag' : st.kind, note: t, photo: false, updated: Date.now() }; if (st.whole) m.wholeDay = true;
    added(m, st.whole ? 'Dagen er lagret' : `Lagret som ${m.kind.toLowerCase()}`);
  });
  const draw = () => {
    $('#ds', e).innerHTML = chips('d', ds(), st.d).replace(/<\/div>$/, `<label class="date">Annen dag<input type="date" aria-label="Annen dag" max="${isoDay(T)}" value="${isoDay(st.d)}"></label></div>`);
    $('#ks', e).hidden = st.whole; const s = $('.same', e); if (s) s.hidden = st.whole; pick('whole', st.whole ? 1 : 0);
    $('.in', e).placeholder = st.whole ? 'Frokost: to skiver med ost. Middag: taco. Omtrentlig holder' : 'Skriv eller dikter';
    $('input[type=date]', e).onchange = (x) => { const d = Date.parse(x.target.value); if (d <= T) { st.d = d; draw(); } };
  };
  e.addEventListener('click', (x) => { const b = x.target.closest('[data-g]'), s = x.target.closest('[data-same]'); if (b) { const { g, v } = b.dataset; if (g === 'd') st.d = +v; else if (g === 'whole') st.whole = v === '1'; else st.kind = v; if (g === 'kind') pick(g, v); else draw(); } if (s) { closeSheet(); void copyMeal(find(s.dataset.same), st.d); } });
  draw(); $('.in', e).focus({ preventScroll: true });
};

const LV = ['Spis mindre av', 'Helt greit', 'Bra mat'];
export const openMeal = (id) => {
  const m = find(id); if (!m) return; const d = dayOf(m.t); let kind = m.kind, own = false, redo = false, por = m.portion;
  const e = sheet('one', C().dag[wd(d)], `<div class="big">${m.photo ? '' : m.wholeDay ? 'Hele dagen, fra tekst' : 'Logget uten bilde'}</div><div class="row" style="align-items:flex-start"><h1 class="d" style="--z:38;overflow-wrap:anywhere">${esc(m.title || (m.wholeDay ? DAYS[wd(d)] : m.kind))}</h1><button class="lnk" data-act="shut">Lukk</button></div>
    ${m.nut ? `<div class="tgl">${[[tn(Math.round(m.nut[0] / 10) * 10), 'ca. kcal'], [m.nut[1], 'g protein'], [m.nut[2], 'g fett'], [m.nut[3], 'g karbo']].map(([n, l]) => `<div><span class="d" style="--z:30">${n}</span><small>${l}</small></div>`).join('')}</div><p style="font-size:15px;margin-top:6px"><b>${LV[m.level] ?? ''}.</b> ${esc(m.comment ?? '')}${m.unsure ? ' Tallene går ikke helt opp, så ta dem med en klype salt.' : ''}${m.same ? ' <b>Gjenbrukt.</b>' : ''}</p>` : `<p>${m.exportId ? 'Sendt til Claude. Lim inn svaret under Uke.' : 'Kalorier og næring kommer når du sender til Claude.'}</p>`}
    <textarea class="in" rows="2" maxlength="1500" style="font-size:17px;margin-top:10px;min-height:${m.wholeDay ? 110 : 64}px" placeholder="Notat: saus, drikke, mengde" aria-label="Notat">${esc(m.note)}</textarea>
    <div class="when" ${m.wholeDay ? 'style="grid-template-columns:1fr"' : ''}><input class="in" type="date" aria-label="Dato" value="${m.wholeDay ? isoDay(d) : toInput(m.t).slice(0, 10)}" max="${toInput(now()).slice(0, 10)}">${m.wholeDay ? '' : `<input class="in" type="time" aria-label="Klokkeslett" value="${hm(m.t)}">`}</div>${m.wholeDay ? '' : chips('kind', KINDS.map((k) => [k, k]), kind)}${m.wholeDay ? '' : `<div class="row porl"><b>Porsjon</b>${chips('por', PORTIONS, por)}</div>`}
    <div class="row">${m.nut ? '<button class="lnk" data-act="redo" aria-pressed="false">Ny analyse</button>' : '<span></span>'}<button class="lnk" data-act="del">Slett måltidet</button></div>`, 'Lagre', () => {
    const t = at(), late = m.wholeDay ? dayOf(t) > today() : t > now();
    if (late || !Number.isFinite(t)) { say(`<span style="flex:1;padding:10px 0">${late ? 'Tidspunktet er fram i tid' : 'Velg dato og klokkeslett'}</span>`, 3000); return false; }
    if (toInput(t) !== toInput(m.t)) m.t = t;
    m.kind = kind; m.note = $('.in', e).value.trim(); m.updated = Date.now(); if (por !== m.portion) setPortion(m, por, Date.now()); if (redo) for (const k of ['nut', 'level', 'tags', 'comment', 'unsure', 'exportId', 'title']) delete m[k];
    add(m); keep([m]); refresh();
  });
  const at = () => { const [a, b] = $$('.when input', e).map((x) => x.value); return fromInput(`${a}T${b ?? '12:00'}`); };
  if (m.photo) void getPhoto(m.id).then((f) => { const b = $('.big', e); if (!f) { b.textContent = 'Bildet mangler på telefonen'; return; } const u = URL.createObjectURL(f); b.style.backgroundImage = `url(${u})`; setTimeout(() => URL.revokeObjectURL(u), 6e4); }, () => {});
  if (!m.wholeDay) $('[type=time]', e).onchange = () => { const t = at(); if (!own && t) pick('kind', kind = kindAt(t)); };
  e.addEventListener('click', (x) => {
    const b = x.target.closest('[data-g]'); if (b?.dataset.g === 'por') { por = por === b.dataset.v ? undefined : b.dataset.v; pick('por', por); } else if (b) { own = true; kind = b.dataset.v; pick('kind', kind); }
    const r = x.target.closest('[data-act=redo]'); if (r) { redo = !redo; r.setAttribute('aria-pressed', redo); r.textContent = redo ? 'Tallene fjernes når du lagrer' : 'Ny analyse'; }
    if (x.target.closest('[data-act=del]')) { closeSheet(); remove(m); say(`<span style="flex:1">Slettet</span>${undoBtn}`); say.undo = () => { add(m); keep([m]); refresh(); hush(); }; }
  });
};

/* ---------- Tomme dager ---------- */
export const gapDays = () => gaps(A, allDays(), today());
/** Spør én gang om dagen, og aldri over kameraknappen. Et nytt bilde erstatter varselet. */
export const askGap = () => {
  const ds = gapDays(); if (!ds.length || !A.booted || A.gapHush === today() || busy()) return;
  const one = ds.length === 1;
  ask(one ? `${dayName(ds[0])} er tom.` : `${ds.length} dager er tomme.`, 'Hva spiste du?', one ? 'skipgap' : 'latergap', one ? 'Hopp over' : 'Ikke nå', 'data-act="gaps"', 'Skriv');
};
/** Spørsmål som står til det er besvart. */
export const ask = (head, text, no, noText, yes, yesText) => { say(`<span style="flex:1;padding:10px 0"><b>${head}</b><br>${text}</span><button class="no" data-act="${no}">${noText}</button><button class="yes" ${yes}>${yesText}</button>`, 864e5, true); $('#toast').dataset.gap = 1; };
export const openGaps = () => {
  const ds = gapDays(); if (!ds.length) { closeFull(); return say('<span style="flex:1;padding:10px 0">Ingen tomme dager</span>', 2500); }
  openFull('gaps', [{ c: paper(), h: `${closeBar(`${ds.length} ${ds.length === 1 ? 'dag' : 'dager'} uten mat`)}<h1 class="d" style="--z:42">Hva spiste du?</h1><p>Skriv kort det du husker. Claude gir ett anslag for dagen når du sender.</p>` },
    ...ds.map((d) => ({ c: C().dag[wd(d)], g: 1, h: `<div class="row"><b>${dayName(d)} ${dateText(d)}</b><button class="lnk" data-skip="${d}">Hopp over</button></div><textarea class="in" data-gap="${d}" rows="2" maxlength="1500" aria-label="${dayName(d)} ${dateText(d)}" placeholder="Frokost, middag, snacks, drikke"></textarea>` })), goBand('savegaps', 'Lagre', 130)]);
};
export const saveGaps = () => {
  const out = $$('[data-gap]', V.full.v).filter((t) => t.value.trim()).map((t) => ({ id: nextId(true), t: +t.dataset.gap + 720 * MIN, kind: 'Middag', note: t.value.trim(), photo: false, wholeDay: true, updated: Date.now() }));
  document.activeElement?.blur(); if (!out.length) return closeFull();
  out.forEach(add); keep(out); closeFull(); refresh(); say(`<span style="flex:1">${out.length === 1 ? 'Dagen er lagret' : `${out.length} dager er lagret`}</span>${undoBtn}`); say.undo = () => { out.forEach(drop); keep([], out.map((m) => m.id)); refresh(); hush(); };
};
export const skipGap = (d) => { A.skipped[d] = true; keep(); const kept = Object.fromEntries($$('[data-gap]', V.full.v).map((t) => [t.dataset.gap, t.value])); if (!gapDays().length) { closeFull(); return refresh(); } openGaps(); for (const t of $$('[data-gap]', V.full.v)) t.value = kept[t.dataset.gap] ?? ''; refresh(); };

/* ---------- Vekt, grunn, startdato og Hvorfor? ---------- */
export const setWeight = (v) => { A.weight = v; A.weights = logWeight(A.weights, today(), v); };
export const openWeight = (k) => {
  const one = k === 'weight', f = (n) => (one ? kg1(n) : kg(n)), st = one ? .1 : 1; let v = A[k], base = v;
  const e = sheet('maal', pal('maal', one ? 1 : 0), `<div class="row"><h1 class="d" style="--z:40">${one ? 'Hva veier du nå?' : 'Hva er målet?'}</h1><button class="lnk" data-act="shut">Lukk</button></div><div class="wt" style="padding:34px 0"><button data-w="-1" aria-label="${one ? '100 gram' : 'Ett kilo'} ned">−</button><span class="d" id="wn" style="--z:${one ? Math.min(104, app.clientWidth * .245) : 150};line-height:1">${num(f(v))}</span><button data-w="1" aria-label="${one ? '100 gram' : 'Ett kilo'} opp">+</button></div><p style="text-align:center">Dra opp eller ned på tallet</p>`, 'Lagre', () => { if (one) setWeight(v); else A.goal = v; keep(); refresh(true); });
  const put = (n) => { n = Math.round(clamp(n, 35, 250) * 10) / 10; if (n !== v) { v = n; setNum($('#wn', e), f(v)); } };
  e.addEventListener('click', (x) => { const b = x.target.closest('[data-w]'); if (b) put(v + b.dataset.w * st); });
  draggable($('.wt', e), { start: () => { base = v; }, move: ({ dy }) => put(base - Math.round(dy / (one ? 7 : 14)) * st), end: () => {} });
};
export const openWhyEdit = () => {
  const e = sheet('inn', pal('inn', 2), `<div class="row"><h1 class="d" style="--z:50">Min grunn</h1><button class="lnk" data-act="shut">Lukk</button></div><textarea class="in" rows="3" maxlength="300" aria-label="Min grunn" style="margin-top:8px">${esc(A.why)}</textarea>`, 'Lagre', () => { A.why = $('.in', e).value.trim(); keep(); refresh(true); });
  $('.in', e).focus({ preventScroll: true });
};
/** Brevet ligger bare på telefonen og i backupen. Det er aldri med til Claude. */
export const openLetter = () => {
  const e = sheet('inn', pal('maal', 3), `<div class="row"><h1 class="d" style="--z:42">Brev til deg selv</h1><button class="lnk" data-act="shut">Lukk</button></div><p style="margin-top:4px">Hvorfor gjør du dette nå? Hva vil du høre på en dårlig dag?</p><textarea class="in" rows="7" maxlength="3000" aria-label="Brev til deg selv" placeholder="Hei. Jeg begynte fordi" style="margin-top:8px"></textarea><small style="display:block;margin-top:8px">Brevet blir på telefonen og sendes aldri til Claude.</small>`, 'Lukk brevet', () => {
    const text = $('.in', e).value.trim(); if (!text) { $('.in', e).focus(); return false; }
    A.letter = { text, at: today(), due: today() + LETTER_DAYS * DAY }; keep(); refresh(true); say(`<span style="flex:1;padding:10px 0">Du får brevet igjen ${dateText(A.letter.due)}</span>`, 4000);
  });
  $('.in', e).focus({ preventScroll: true });
};
export const dropLetter = () => { const old = A.letter; A.letter = null; keep(); refresh(); say(`<span style="flex:1">Brevet er slettet</span>${undoBtn}`); say.undo = () => { A.letter = old; keep(); refresh(); hush(); }; };
export const openRuleStart = () => {
  const e = sheet('inn', pal('inn', 0), `<div class="row"><h1 class="d" style="--z:46">Reglene starter</h1><button class="lnk" data-act="shut">Lukk</button></div><p style="margin-top:6px">Dager før dette teller ikke, verken på rad eller i karakteren.</p><div class="when" style="grid-template-columns:1fr"><input class="in" type="date" aria-label="Dato" value="${isoDay(A.rulesStart)}"></div>`, 'Lagre', () => { const t = Date.parse($('.when input', e).value); if (!Number.isFinite(t)) return false; A.rulesStart = t; keep(); refresh(true); });
};
const WHY = {
  candy: { n: 500, u: 'kcal', h: 'i 100 gram potetgull, omtrent', t: 'Godteri og snacks gir mye energi og lite næring, og bør derfor begrenses.' },
  can: { n: 50, u: 'gram', h: 'sukker i en halvliter brus, omtrent', t: 'Det er nær hele dagens anbefalte maks. Vann slukker tørsten uten å gi energi.' },
  bolt: { n: 160, u: 'mg', h: 'koffein i en halvliter energidrikk, omtrent', t: 'Koffein sent på dagen kan gå ut over søvnen. Du har valgt å drikke den bare når du trener.' },
};
export const openWhy = (k) => { const w = WHY[k]; openFull('maal', [...(A.why ? [{ c: pal('maal', 3), g: 1, h: `<div style="padding-top:var(--top)"><b>Min grunn</b><h2 class="d" style="--z:42;margin-top:5px;overflow-wrap:anywhere">${esc(A.why)}</h2></div>` }] : []), { c: pal('maal', 1), g: 2, h: `<div ${A.why ? '' : 'style="padding-top:var(--top)"'}><span class="d" style="--z:170;line-height:1">${num(w.n)}</span><p style="font-size:20px;font-weight:800">${w.u} ${w.h}</p></div>` }, { c: pal('maal', 0), h: `<p style="font-size:18px">${w.t}</p>` }, goBand('closefull', 'Lukk')]); };
