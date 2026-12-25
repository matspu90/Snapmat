// Fullskjermflytene: oppstart, send til Claude, lim inn svar, backup, Slett alt og installasjon.
import { $, V, black, closeFull, closeSheet, esc, goBand, hush, ic, openFull, pal, paper, say, sheet, tn } from './kit';
import { A, S, allDays, meals, replaceAll, save, settled, today } from './store';
import { DAYS, MONTHS, dateText, now } from '../core/time';
import { RULES, RULE_KEYS } from '../core/week';
import { AnswerError, applyAnswer, parseAnswer } from '../core/analysis';
import { wipe } from '../core/db';
import { wipePhotos } from '../core/photos';
import { info, bodyBands, closeBar, progBands, sw } from './cards';
import { gapDays, setWeight } from './sheets';
import { showDay } from './orb';
import { countDays, flyIn, flyOut, lift } from './fx';
import { fail, home, keep, refresh, tab } from './main';

/* ---------- Kropp og program. Endringer som lukkes uten «Bruk», angres. ---------- */
let page = '', step = 0, old = null, restarting = false;
const snap = () => { old ??= structuredClone({ weight: A.weight, goal: A.goal, body: A.body, prog: A.prog }); };
export const openProg = () => { if (!A.bodySet && page !== 'body') return openBody(); snap(); page = 'prog'; openFull('maal', [...progBands(closeBar('Mål')), goBand('useprog', 'Bruk', 116)]); };
export const openBody = () => { snap(); page = 'body'; openFull('maal', [...bodyBands(closeBar('Mål')), goBand('bodynext', 'Videre')]); };
export const bodyNext = () => { openProg(); };
const useBody = () => {
  if (old && old.prog !== A.prog) { A.progStart = today(); A.adjust = A.adjustedAt = 0; }
  if (!A.bodySet || old?.weight !== A.weight) setWeight(A.weight);
  A.bodySet = true; old = null;
};
export const useProg = () => { useBody(); keep(); page = ''; closeFull(); if (S.tab === 'maal' || S.tab === 'inn' || S.tab === 'uke') refresh(true); else tab('maal'); };
export const leaveFull = () => { if (old) { Object.assign(A, old); old = null; } if (page === 'boot') return; page = ''; closeFull(); };
export const redrawProg = () => { V.full.set(page === 'boot' ? boot() : [...progBands(closeBar('Mål')), goBand('useprog', 'Bruk', 116)]); V.full.kick(); };
export const inBoot = () => page === 'boot';

/* ---------- Oppstart ---------- */
const NEWYEAR = Date.UTC(2027, 0, 1);
const boot = () => {
  const bar = `<div class="row" style="padding-top:var(--top)"><b>Steg ${step + 1} av 5</b><button class="lnk" data-act="skip">Hopp over</button></div>`, nx = (t = 'Neste') => goBand('next', t);
  const T = today(), starts = [[T, 'I dag'], ...(NEWYEAR > T ? [[NEWYEAR, '1. januar']] : A.rulesStart < T ? [[A.rulesStart, `Fortsett fra ${dateText(A.rulesStart)}`]] : [])];
  return [
    () => { const b = bodyBands(bar); if (!meals.length) b[1].h += '<button class="lnk" data-act="restore" style="margin-top:6px">Har du backup? Hent den inn</button>'; return [...b, nx()]; },
    () => [...progBands(bar), nx()],
    () => [{ c: pal('dag', 1), g: 1, h: `${bar}<h1 class="d" style="--z:58">Hvorfor gjør du dette?</h1><p style="margin:6px 0 12px">Du får se dette igjen på Mål, og når du lurer.</p><textarea class="in" id="bwhy" rows="3" maxlength="300" aria-label="Hvorfor gjør du dette?" placeholder="For eksempel: mer overskudd">${esc(A.why)}</textarea>` }, nx()],
    () => [{ c: pal('dag', 2), h: `${bar}<h1 class="d" style="--z:58">Hva vil du slutte med?</h1><b style="display:block;margin-top:10px">Reglene teller fra</b><div class="ch">${starts.map(([v, t]) => `<button data-g="rstart" data-v="${v}" aria-pressed="${v === A.rulesStart}">${t}</button>`).join('')}</div>` }, ...RULE_KEYS.map((k, i) => ({ c: pal('dag', 3 + i), g: 1, h: sw('rule-' + k, RULES[k], ['Mye energi, lite næring', 'Rundt 50 g sukker i en halvliter', 'Fortsatt lov når du trener'][i], A.rules[k]) })), nx()],
    () => [{ c: pal('dag', 4), g: 1, h: `${bar}<h1 class="d" style="--z:74">Ta bilde av det neste du spiser</h1><p style="font-size:19px;margin-top:10px">Mer trengs ikke. Klokkeslett og måltid settes av seg selv.</p>` }, nx('Sett i gang')],
  ][step]();
};
export const openBoot = (again = false) => {
  restarting = again; step = 0; page = 'boot'; old = null; if (again) snap(); if (!again && A.rulesStart < today()) A.rulesStart = today();
  if (again) A.periods.push({ start: A.progStart, prog: A.prog, weight: A.weight, goal: A.goal, why: A.why });
  openFull('boot', boot());
};
export const bootBody = () => { step = 0; openFull('boot', boot()); };
export const nextStep = (skip) => {
  if (step === 0 && skip && !A.bodySet) step = 1; // uten kropp har programmene ingen tall
  else if (step === 1 && !(skip && restarting)) { useBody(); if (restarting) A.progStart = today(); }
  if (step === 2 && !skip) A.why = $('#bwhy').value.trim(); document.activeElement?.blur();
  if (++step > 4) { A.booted = true; old = null; page = ''; keep(); closeFull(); refresh(); return home(true); }
  keep(); page = 'boot'; openFull('boot', boot());
};

/* ---------- Send til Claude ---------- */
const MSG = 'Følg oppgaven på første side i PDF-en. Svar med JSON-blokken i formatet som står der.';
let job = 0, pdf = null;
const waiting = () => meals.filter((m) => !m.nut);
export const shareFile = async (file, text) => {
  if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], ...(text ? { title: text } : {}) }); return; }
  const a = document.createElement('a'), u = URL.createObjectURL(file); a.href = u; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 6e4);
};
export const openAnalyse = () => {
  const all = waiting(), gap = gapDays().length, sent = all.filter((m) => m.exportId).length, n = Math.min(120, all.length), last = A.analyses.at(-1);
  openFull('uke', [
    { c: paper(), h: `${closeBar('Analyse')}<h1 class="d" style="--z:46">${all.length ? `${all.length} ${all.length === 1 ? 'måltid' : 'måltider'} uten tall` : 'Alt har tall'}</h1>${sent ? `<p>${sent} er sendt og venter på svar.</p>` : ''}${all.length > 120 ? '<p>De 120 eldste går først. Send resten etterpå.</p>' : ''}` },
    ...(gap ? [{ c: pal('uke', 3), h: `<button class="row" style="width:100%;text-align:left" data-act="gaps"><span><b style="font-size:19px">${gap} ${gap === 1 ? 'dag' : 'dager'} uten mat</b><br><small>Beskriv først, så får du anslag for ${gap === 1 ? 'den' : 'dem'} også</small></span><b style="font-size:26px">›</b></button>` }] : []),
    ...(n ? [{ c: pal('uke', 2), g: 1, min: 170, h: `<button id="send" data-act="send" disabled style="height:100%;width:100%;text-align:left"><b style="display:block;margin-bottom:6px">1</b><span class="d" style="--z:58">Send til Claude</span><p id="sendt" style="margin-top:8px">Gjør klar PDF-en</p></button>` }] : []),
    { c: pal('uke', 1), g: 1, min: 170, h: `<button data-act="paste" style="height:100%;width:100%;text-align:left">${n ? '<b style="display:block;margin-bottom:6px">2</b>' : ''}<span class="d" style="--z:58">Lim inn svaret</span><p style="margin-top:8px">Kopier Claudes svar først. Du ser alt før det lagres.</p></button>` },
    ...(last ? [{ c: paper(), h: `<div class="row"><small>Sist analysert ${dateText(last.t)}, ${last.ids.length} måltider</small><button class="lnk" data-copy="${esc(last.exportId)}">Kopier</button></div><div style="height:var(--bot)"></div>` }] : [])]);
  if (n) void prepare(all.slice(0, n));
};
const prepare = async (list) => {
  const id = ++job, at = () => (id === job ? $('#send') : null), txt = (t) => { const e = $('#sendt'); if (id === job && e) { e.textContent = t; V.full?.size(); } };
  try {
    const { makePdf, emptyDays } = await import('../core/pdf');
    const exportId = `E${A.seq % 1000}-${++A.exportSeq}`;
    const file = await makePdf({ state: A, meals: list, exportId, empty: emptyDays(list, allDays()), all: meals, onProgress: (k) => { txt(`Gjør klar ${k} av ${list.length}`); if (id !== job || !$('#send')) throw new Error('avbrutt'); } });
    const b = at(); if (!b) return; pdf = { file, exportId, list, as: list.map((m) => m.portion) }; b.disabled = false; txt(`PDF med ${list.length} ${list.length === 1 ? 'måltid' : 'måltider'}, ${tn(Math.max(1, file.size / 1e6))} MB. Velg Claude i delemenyen.`);
  } catch (e) { if (e.message !== 'avbrutt') { console.error(e); txt('PDF-en ble ikke laget. Lukk siden og prøv igjen.'); } }
};
export const send = async () => {
  if (!pdf) return; const { file, exportId, list, as } = pdf;
  // Meldingen kopieres i samme trykk, for delemenyen tar bare med fila.
  navigator.clipboard?.writeText(MSG).catch(() => {});
  try { await shareFile(file); } catch (e) { if (e.name === 'AbortError') return; return say('<span style="flex:1;padding:10px 0">Delemenyen åpnet seg ikke. Prøv en gang til.</span>'); }
  for (const [i, m] of list.entries()) { m.exportId = exportId; if (as[i]) m.sentAs = as[i]; else delete m.sentAs; } keep(list);
  const t = $('#sendt'); if (t) t.textContent = 'Sendt. En kort melding er kopiert, lim den inn sammen med PDF-en.'; V.full?.size(); flyOut();
};

/* ---------- Lim inn svaret ---------- */
let answer = null; const off = new Set();
export const paste = async () => {
  let t = ''; try { t = await navigator.clipboard.readText(); } catch { return pasteBox(); }
  if (t.trim() === MSG || !t.trim()) return pasteBox(t.trim() ? '' : 'Utklippstavla er tom. Kopier svaret fra Claude først.');
  check(t);
};
const pasteBox = (err = '', text = '') => {
  const e = sheet('uke', pal('uke', 1), `<div class="row"><h1 class="d" style="--z:40">Lim inn svaret</h1><button class="lnk" data-act="shut">Lukk</button></div>${err ? `<p class="err" role="alert">${esc(err)}</p>` : '<p>Hold i feltet og velg Lim inn. Hele svaret kan være med.</p>'}<textarea class="in" rows="7" style="margin-top:10px;font-size:16px" aria-label="Svaret fra Claude"></textarea>`, 'Sjekk', () => { check($('.in', e).value); return false; });
  $('.in', e).value = text;
};
const LV = ['Mindre av', 'Greit', 'Bra'];
const checkBands = () => {
  const a = answer, by = new Map(meals.map((m) => [m.id, m])), un = a.items.filter((i) => i.unsure).length, n = a.items.length - off.size, c = (k) => (k === 1 ? 'Ett måltid' : `${k} måltider`);
  const warn = [a.missing.length && `<b style="font-size:19px">${c(a.missing.length)} mangler i svaret</b><p>Lagre resten nå, og send på nytt senere.</p>`, a.bad.length && `<p>${c(a.bad.length)} mangler tall og hoppes over.</p>`, a.unknown.length && `<p>${c(a.unknown.length)} finnes ikke i appen og hoppes over.</p>`].filter(Boolean);
  return [{ c: paper(), h: `${closeBar('Ingenting er lagret ennå')}<h1 class="d" style="--z:52">Stemmer dette?</h1><p>Trykk på et måltid du ikke vil lagre.${un ? ` ${c(un)} har tall som ikke går helt opp.` : ''}</p>` },
    ...(warn.length ? [{ c: black(), h: warn.join('') }] : []),
    { c: pal('uke', 1), g: 1, h: a.items.map((i) => { const m = by.get(i.id), on = !off.has(i.id); return `<button class="ans" data-ans="${i.id}" aria-pressed="${on}"><i ${m.photo ? `data-ph="${m.id}"` : ''}></i><span><b>${esc(i.title || m.note)}</b><small>${tn(i.nut[0])} kcal, ${LV[i.level].toLowerCase()}${i.unsure ? ', usikre tall' : ''}<br>${i.nut[1]} protein, ${i.nut[2]} fett, ${i.nut[3]} karbo</small></span><em>${ic(on ? 'ok' : 'x')}</em></button>`; }).join('') },
    goBand(n ? 'useanswer' : 'closefull', n ? `Lagre ${n}` : 'Lukk')];
};
const check = (text) => {
  try { answer = parseAnswer(text, meals); } catch (e) { if (!(e instanceof AnswerError)) throw e; return pasteBox(e.message, text); }
  off.clear(); closeSheet(); openFull('uke', checkBands());
};
export const toggleAnswer = (id) => { if (off.has(id)) off.delete(id); else off.add(id); V.full.set(checkBands()); };
export const useAnswer = () => {
  if (!answer) return; answer.items = answer.items.filter((i) => !off.has(i.id)); if (!answer.items.length) return closeFull(); const ids = new Set(answer.items.map((i) => i.id)), before = structuredClone(meals.filter((m) => ids.has(m.id) || ids.has(m.same))), an = A.analyses;
  const changed = applyAnswer(A, meals, answer, now()); for (const m of changed) m.updated = Date.now(); keep(changed); answer = null; closeFull(); showDay(-1);
  // Alt er lagret her. Har brukeren gått videre før arket har landet, får hen være i fred.
  const from = S.tab; flyIn(() => { if (S.tab !== from) return refresh(); if (from === 'uke') refresh(true); else tab('uke'); V.cur.v.scrollTop = 0; countDays(info(S.wk).days.map((d, i) => ({ v: d.v, name: DAYS[i] }))); });
  say(`<span style="flex:1">${changed.length} måltider har fått tall</span><button data-act="undo">Angre</button>`, 8000);
  say.undo = () => { A.analyses = an; for (const b of before) { const m = meals.find((x) => x.id === b.id); if (!m) continue; for (const k of Object.keys(m)) delete m[k]; Object.assign(m, b, { updated: Date.now() }); } keep(before.map((b) => meals.find((x) => x.id === b.id)).filter(Boolean)); refresh(true); hush(); };
};
export const copyAnalysis = async (id, from) => {
  const a = A.analyses.find((x) => x.exportId === id); if (!a) return;
  const rows = a.ids.map((i) => meals.find((m) => m.id === i)).filter((m) => m?.nut).map((m) => `${new Date(m.t).toISOString().slice(0, 10)} ${m.wholeDay ? 'hele dagen' : m.kind.toLowerCase()}: ${m.title || m.note}, ca. ${m.nut[0]} kcal, ${m.nut[1]} g protein, ${m.nut[2]} g fett, ${m.nut[3]} g karbo`);
  try { await navigator.clipboard.writeText([a.summary, a.nextStep, '', ...rows].filter((x) => x !== undefined).join('\n')); say('<span style="flex:1;padding:10px 0">Kopiert</span>', 2000); lift(from); } catch { say('<span style="flex:1;padding:10px 0">Kunne ikke kopiere. Prøv igjen.</span>', 3000); }
};

/* ---------- Backup ---------- */
const ready = new Map();
const monthName = (id) => `${MONTHS[+id.slice(5) - 1]} ${id.slice(0, 4)}`;
export const openBackup = async () => {
  const { months } = await import('../core/backup'), ms = months(A, meals); ready.clear();
  openFull('inn', [{ c: pal('inn', 1), h: `${closeBar('Backup')}<h1 class="d" style="--z:50">En fil per måned</h1><p>Velg «Arkiver i Filer» når du deler. Hver fil har bilder, mat, mål og vekt.</p>` },
    { c: paper(), g: 1, h: ms.length ? ms.map((m) => `<button class="lr" data-month="${m.id}"><span>${monthName(m.id)}<br><small>${m.n} måltider${m.stale ? '' : ', lagret'}</small></span><b class="lnk">${m.stale ? 'Lag fil' : 'Lag på nytt'}</b></button>`).join('') + '<div style="height:var(--bot)"></div>' : '<p>Du har ikke logget noe ennå.</p>' }]);
};
export const backupMonth = async (id) => {
  const b = $(`[data-month="${id}"] .lnk`); if (!b || b.dataset.busy) return;
  const put = (t) => { if (b.isConnected) b.textContent = t; };
  try {
    // iPhone krever et nytt trykk når fila har tatt tid å lage, så den holdes klar.
    if (!ready.has(id)) { b.dataset.busy = 1; put('Lager fil'); const { makeBackup } = await import('../core/backup'); await settled(); ready.set(id, { t: Date.now(), f: await makeBackup(structuredClone(A), meals, id, Date.now()) }); delete b.dataset.busy; return put('Lagre i Filer'); }
    const { t, f } = ready.get(id); await shareFile(f); A.backups[id] = t; keep(); put('Lagret'); countStale();
  } catch (e) { delete b.dataset.busy; if (e.name === 'AbortError') return; ready.delete(id); console.error(e); put('Prøv igjen'); }
};
export const countStale = async () => { const { months } = await import('../core/backup'); S.stale = months(A, meals).filter((m) => m.stale).length; };
export const restore = async (files) => {
  if (!files.length) return; say('<span style="flex:1;padding:10px 0">Henter inn</span>', 6e5);
  try {
    const { readBackup } = await import('../core/backup'), r = await readBackup(files, meals, meals.length > 0), map = new Map(meals.map((m) => [m.id, m])); for (const m of r.meals) map.set(m.id, m);
    replaceAll({ ...(r.state ?? A), booted: true }, [...map.values()]); await save(r.meals);
    old = null; page = ''; closeFull(); home(); refresh(true); void countStale();
    say(`<span style="flex:1;padding:10px 0">Hentet ${r.meals.length} måltider${r.skipped ? `. ${r.skipped} fantes fra før` : ''}${r.bad.length ? `. Kunne ikke lese ${esc(r.bad.join(', '))}` : ''}</span>`, 9000);
  } catch (e) { hush(); if (e.name === 'QuotaExceededError') return fail(e); sheet('inn', pal('inn', 1), `<h1 class="d" style="--z:42">Backupen kom ikke inn</h1><p>${esc(e.message)}</p><p>Det som ligger i appen fra før, er ikke endret.</p>`, 'Ok', () => {}); }
};

/* ---------- Slett alt ---------- */
const wipeAll = async () => { try { await settled(); await wipe(); await wipePhotos(); location.reload(); } catch (e) { closeSheet(); fail(e); } };
export const openWipe = () => {
  const e = sheet('inn', pal('inn', 1), `<div class="row"><h1 class="d" style="--z:52">Slett alt?</h1><button class="lnk" data-act="shut">Lukk</button></div><p style="font-size:19px">${tn(meals.length)} måltider, alle bilder, vekta og målene dine blir borte fra telefonen. Det kan ikke angres. Hold den svarte knappen inne for å slette.</p><button class="lnk" data-act="backup">Ta backup først</button><p>Vil du bare begynne på en ny periode, velg «Start på nytt». Da beholdes alt.</p>`, 'Hold inne', () => false);
  // Holdes i 1,5 sekund. Tastatur og VoiceOver sender bare klikk, så der kreves to.
  const b = $('.go', e); let t = 0, held = false, armed = false; b.classList.add('hold');
  const stop = () => { clearTimeout(t); b.classList.remove('pressing'); };
  b.addEventListener('pointerdown', () => { held = true; b.classList.add('pressing'); t = setTimeout(() => { stop(); void wipeAll(); }, 1500); });
  for (const k of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(k, stop);
  b.addEventListener('contextmenu', (x) => x.preventDefault());
  b.onclick = (x) => { if (held && x.detail) { held = false; return; } if (armed) return void wipeAll(); armed = true; $('.d', b).textContent = 'Trykk igjen'; };
};

/* ---------- Installasjon ---------- */
export const openInstall = () => openFull('dag', [
  { c: pal('dag', 4), g: 2, h: '<div style="padding-top:var(--top)"><h1 class="d" style="--z:62">Legg Snapmat på hjemskjermen</h1><p style="font-size:19px">Da åpner den som en egen app, og bildene blir liggende.</p></div>' },
  ...[['1', 'Trykk på Del', 'Knappen kan ligge bak de tre prikkene'], ['2', 'Velg «Legg til på Hjem-skjerm»', 'Trykk så på Legg til'], ['3', 'Åpne Snapmat derfra', 'Du trenger ikke Safari igjen']].map(([n, a, b], i) => ({ c: pal('dag', [3, 2, 1][i]), g: 1, min: 96, h: `<div class="inst"><span class="d" style="--z:64">${n}</span><span><b>${a}</b><br>${b}</span></div>` })),
  { c: black(), h: '<button class="lnk" data-act="stay" style="margin-bottom:var(--bot)">Bruk i Safari likevel</button>' }]);
