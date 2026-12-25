// Navigasjon, bilder og oppstart. Resten av skjermene ligger i egne moduler.
import { $, $$, C, F, FONTS, V, app, busy, calm, clamp, closeFull, closeSheet, dm, dock, fitD, hist, hush, ic, kg, kg1, num, openFull, pal, pick, say, setNum, sheet, show, sizeViews, stripeHtml, toast, wake, week } from './kit';
import { A, S, add, allDays, boot, dayMeals, drop, find, meals, mon, nextId, now, save, today } from './store';
import { DAY, dateText, dayOf, isoMonth, kindAt, wd } from '../core/time';
import { streak } from '../core/week';
import { stripe } from '../core/foodcolor';
import { badgeCounts, newBadges } from '../core/badges';
import { letterReady } from '../core/letter';
import { decode, exifTime, primeThumb, readColors, savePhoto, sweep } from '../core/photos';
import { QUICK, W, checkHtml } from './week';
import { H } from './history';
import { advice, curveGeo, filmPics, firstBack, info, innBands, maalBands, ukeBands } from './cards';
import { ask, askGap, choosePortion, copyMeal, dropLetter, openLetter, portionRow, gapDays as gapList, openAdd, openGaps, openMeal, openRuleStart, openWeight, openWhy, openWhyEdit, saveGaps, skipGap } from './sheets';
import * as flow from './flow';
import { openCamera } from './camera';
import { fillScreen, tint } from './full';
import { award, dropGrades, paintFrom, stamp, streakBar } from './fx';
import { dropDays, redrawDays, showDay } from './orb';

const note = (t, ms = 3000, up = false) => say(`<span style="flex:1;padding:10px 0">${t}</span>`, ms, up);
const undoBtn = '<button data-act="undo">Angre</button>';

/* ---------- Lagring ---------- */
export const keep = (put, del) => save(put, del).catch(fail);
export const fail = (e) => {
  console.error(e); const full = e?.name === 'QuotaExceededError';
  say(`<span style="flex:1;padding:10px 0"><b>${full ? 'Telefonen er full.' : 'Endringen ble ikke lagret.'}</b><br>${full ? 'Frigjør plass, og prøv igjen.' : 'Prøv igjen, eller lukk og åpne appen.'}</span><button data-act="resave">Prøv igjen</button>`, 864e5);
};
export const refresh = (kick) => { W.fill(); H.refresh(); const re = { uke: ukeBands, maal: maalBands, inn: innBands }[S.tab]; if (V.cur && re) { V.cur.set(re()); redrawDays(); if (kick) V.cur.kick(); } mark(); void checkBadges(6000); };
export const home = (bounce) => { tab('dag'); W.goDay(today()); if (bounce && !calm()) W.b.forEach((b) => { b.v = 500; }); wake(W); };
/** Viser måltidet i uka hvis det er fra denne uka. */
export const see = (m) => { const d = Math.floor((m.t - 4 * 36e5) / DAY) * DAY; if (d < mon()) return; tab('dag', true); W.goDay(d); const t = $(`.day [data-meal="${m.id}"]`); if (t) t.parentElement.scrollLeft = t.offsetLeft - t.parentElement.clientWidth + t.offsetWidth + 18; };

/* ---------- Farger, merker og påminnelser ---------- */
/** Regner ut matfargene når ingenting annet skjer, ett bilde om gangen, også for bilder fra før. */
const unread = new Set(); let hueT = 0;
const readHues = (ms) => { clearTimeout(hueT); hueT = setTimeout(async () => {
  if (document.hidden || $('.camera,.film')) return readHues(4000);
  const m = meals.findLast((x) => x.photo && !x.colors && !unread.has(x.id)); if (!m) return;
  try { const c = await readColors(m.id); if (find(m.id) !== m) return readHues(0); m.colors = c; await save([m]); const d = dayOf(m.t); $$(`[data-stripe="${d}"]`).forEach((e) => { e.innerHTML = stripeHtml(stripe(dayMeals(d))); }); } catch (e) { console.warn(e); unread.add(m.id); }
  readHues(120);
}, ms); };
let badgeT = 0;
/** Venter litt, så et trykk som angres med en gang ikke gir merke. */
const checkBadges = (ms) => { clearTimeout(badgeT); badgeT = setTimeout(() => {
  if (!A.booted) return;
  const got = newBadges(A, badgeCounts(A, meals, allDays(), today())); if (!got.length) return;
  for (const b of got) A.badges[b.id] = today(); keep(); if (S.tab === 'maal') V.cur?.set(maalBands());
  if (busy()) return; const b = got.at(-1);
  award(b); say(`<span style="flex:1;padding:10px 0"><b>${got.length > 1 ? `${got.length} nye samlemerker` : 'Nytt samlemerke'}</b><br>${b.n} ${b.t}${got.length > 1 ? ' og mer' : ''}</span><button data-act="badges">Se</button>`, 9000);
}, ms); };
/** Søndag kveld for denne uka, mandag og tirsdag for forrige. 0 når det ikke er noe å vise. */
const filmDue = () => { const i = wd(today()), m = i === 6 && now() - today() >= 18 * 36e5 ? mon() : i < 2 ? mon() - 7 * DAY : 0; return m && A.filmSeen < m && filmPics(m).length >= 3 ? m : 0; };
/** Høyst én ting om gangen, og aldri over noe som er åpent. */
const offer = () => {
  if (!A.booted || busy()) return;
  const why = A.letter?.hush === today() ? '' : letterReady(A, info(1), today()), film = filmDue();
  if (why) return ask('Du har et brev.', why === 'hard' ? 'Du skrev det til en uke som denne.' : `Du skrev det ${dateText(A.letter.at)}.`, 'laterletter', 'Ikke nå', 'data-act="letter"', 'Åpne');
  if (film) return ask('Ukefilmen er klar.', 'Ti sekunder av det du spiste.', 'laterfilm', 'Ikke nå', `data-film="${film}"`, 'Spill');
  askGap();
};

/* ---------- Bilder ---------- */
/** Ruta får et dytt når bildet treffer, og naboene flytter seg litt unna. */
const nudge = (tile) => { const all = [...tile.parentElement.children], at = all.indexOf(tile); all.forEach((e, i) => e.animate([{ transform: 'none' }, { transform: i === at ? 'scale(1.1) rotate(2deg)' : `translateX(${i < at ? -9 : 9}px)`, offset: .35 }, { transform: 'none' }], { duration: 260, easing: 'ease-out' })); };
const fly = (url, id, from) => {
  if (calm()) return; const a = app.getBoundingClientRect(), k = a.width / app.offsetWidth, f = document.createElement('div'); f.className = 'flyer'; f.style.backgroundImage = `url(${url})`; app.append(f);
  const rel = (r) => ({ left: (r.left - a.left) / k + 'px', top: (r.top - a.top) / k + 'px', width: r.width / k + 'px', height: r.height / k + 'px' });
  Object.assign(f.style, rel(from));
  setTimeout(() => {
    const t = $(`.day [data-meal="${id}"] .pic`); if (!t) return f.remove(); const tile = t.closest('.tile'); tile.style.transition = 'none'; const r = rel(t.getBoundingClientRect()); tile.style.opacity = 0;
    const done = () => { f.remove(); tile.style.opacity = tile.style.transition = ''; nudge(tile); W.b.forEach((b, i) => { b.v += i === W.open ? 500 : 160; }); wake(W); }, an = f.animate([{ ...rel(from), transform: 'rotate(0deg)' }, { transform: 'rotate(-9deg)', offset: .55 }, { ...r, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.9,.25,1)' }); an.onfinish = an.oncancel = done;
  }, 30);
};
const undoPhotos = (ms) => () => { ms.forEach(drop); keep([], ms.map((m) => m.id)); refresh(); hush(); };
/** Lagrer bildet og måltidet før noe vises som lagret. */
const store = async (src, w, h, t) => {
  const m = { id: nextId(), t, kind: kindAt(t), note: '', photo: true, updated: Date.now() }, small = await savePhoto(m.id, src, w, h);
  add(m); try { await save([m]); } catch (e) { drop(m); throw e; } primeThumb(m.id, small); readHues(3000); return { m, small };
};
const noteToast = (m) => {
  say(`<input placeholder="Lagret. Saus? Drikke?" aria-label="Notat til bildet" enterkeyhint="done" maxlength="1500">${undoBtn}${portionRow(m)}`, 8000); say.undo = undoPhotos([m]);
  const n = $('input', toast); let t = 0; const put = () => { clearTimeout(t); if (m.note === n.value.trim() || !find(m.id)) return; m.note = n.value.trim(); m.updated = Date.now(); keep([m]); H.dirty = true; const s = $(`.day [data-meal="${m.id}"]`); if (s) s.title = m.note; };
  n.oninput = () => { clearTimeout(t); t = setTimeout(put, 400); }; n.onblur = put; n.onkeydown = (e) => { if (e.key === 'Enter') { n.blur(); hush(); } };
};
const shot = async (src, w, h, from) => {
  const t = now();
  try { const { m, small } = await store(src, w, h, t); closeSheet(); if (V.full) flow.leaveFull(); refresh(); see(m); const u = URL.createObjectURL(small); fly(u, m.id, from); setTimeout(() => URL.revokeObjectURL(u), 2000); noteToast(m); persist(); } catch (e) { lost(src, w, h, e); }
};
const lost = (src, w, h, err) => {
  console.error(err); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(src, 0, 0); const full = err?.name === 'QuotaExceededError';
  c.toBlob((b) => {
    const u = URL.createObjectURL(b), f = new File([b], 'maaltid.jpg', { type: 'image/jpeg' }), e = sheet('one', pal('dag', 1), `<div class="big" style="background-image:url(${u})"></div><h1 class="d" style="--z:42">Bildet ble ikke lagret</h1><p>${full ? 'Telefonen har for lite ledig plass. Frigjør litt, og prøv igjen.' : 'Noe stoppet lagringen. Prøv igjen.'} Bildet er her så lenge appen er åpen.</p><div class="row"><button class="lnk" id="lshare">Lagre i Bilder</button><button class="lnk" data-act="shut">Forkast</button></div>`, 'Prøv igjen', () => { void shot(c, w, h, $('.big', e).getBoundingClientRect()); });
    $('#lshare', e).onclick = () => navigator.share?.({ files: [f] }).catch(() => {});
  }, 'image/jpeg', .9);
};
const fromFile = async (f, from) => { try { const i = await decode(f); await shot(i, i.naturalWidth, i.naturalHeight, from); } catch (e) { console.error(e); note('Bildet kunne ikke leses. Ta det på nytt.', 5000); } };
const importFiles = async (files) => {
  const done = [], from = $('#lib').closest('label').getBoundingClientRect(); let bad = 0, dup = 0, undated = 0, small = null;
  for (const [i, f] of files.entries()) {
    if (files.length > 1) say(`<span style="flex:1;padding:10px 0">Lagrer ${i + 1} av ${files.length}</span>`, 6e5);
    try {
      const x = await exifTime(f).catch(() => null), t = x && x <= now() ? x : now(); if (!x) undated++;
      if (x && meals.some((m) => m.photo && m.t === x)) { dup++; continue; }
      const img = await decode(f), r = await store(img, img.naturalWidth, img.naturalHeight, t); done.push(r.m); small = r.small;
    } catch (e) { console.error(e); if (e?.name === 'QuotaExceededError') { fail(e); break; } bad++; }
  }
  if (!done.length) return note(dup ? 'Bildet finnes her fra før.' : 'Bildet kunne ikke leses.', 4000);
  refresh(); persist(); const m = done.at(-1); see(m); if (done.length === 1 && !undated) { const u = URL.createObjectURL(small); fly(u, m.id, from); setTimeout(() => URL.revokeObjectURL(u), 2000); }
  const old = done.filter((x) => x.t < mon() + 4 * 36e5).length;
  const text = [done.length > 1 ? `${done.length} bilder lagret` : old ? `Lagret ${dateText(m.t)}, i Historikk` : 'Lagret', done.length > 1 && old && `${old} i Historikk`, dup && `${dup} fantes fra før`, bad && `${bad} kunne ikke leses`, undated && 'Mangler tidspunkt, trykk på bildet for å rette'].filter(Boolean).join('. ');
  if (done.length === 1 && !old && !undated) return noteToast(m); say(`<span style="flex:1;padding:10px 0">${text}</span>${undoBtn}`, 9000); say.undo = undoPhotos(done);
};
const camera = () => {
  hush(); if (A.camera === 'native') return $('#cam').click();
  if ($('.camera')) return;
  openCamera(app, { icon: ic('cam'), fallback: '<button data-act="native">Bruk iPhones kamera</button>', onShot: (c) => void shot(c, c.width, c.height, app.getBoundingClientRect()) });
};
const pickFiles = (id, f) => $(id).addEventListener('change', (e) => { const a = [...e.target.files]; e.target.value = ''; if (a.length) f(a); });
pickFiles('#cam', (a) => { $('.camera .shut')?.click(); void fromFile(a[0], $('#camL').getBoundingClientRect()); });
pickFiles('#lib', (a) => void importFiles(a.filter((f) => f.type.startsWith('image/') || !f.type)));
pickFiles('#zip', (a) => void flow.restore(a));
$('#camL').onclick = camera;
$('#noPic').onclick = () => openAdd(S.tab === 'dag' ? Math.min(today(), mon() + W.open * DAY) : today());
let asked = false; const persist = () => { if (asked) return; asked = true; void navigator.storage?.persist?.().catch(() => {}); };

/* ---------- Navigasjon ---------- */
const TABS = [['dag', 'I dag'], ['uke', 'Uke'], ['hist', 'Historikk'], ['maal', 'Mål']];
$('#nav').innerHTML = TABS.map(([k, t]) => `<button data-tab="${k}">${t}</button>`).join('') + '<u></u>';
const mark = () => { const b = $(`[data-tab=${S.tab === 'inn' ? 'maal' : S.tab}]`); $$('[data-tab]').forEach((x) => x.setAttribute('aria-current', x === b)); $('nav u').style.transform = `translateX(${b.offsetLeft + 9}px) scaleX(${b.offsetWidth - 18})`; };
export const tab = (t, stay) => {
  queueMicrotask(() => tint());
  if (t === S.tab) { if (stay) return; if (t === 'dag') W.goDay(today()); if (t === 'hist') H.end(); return; }
  if (S.tab === 'uke') dropDays();
  const from = S.tab; S.tab = t; mark(); hush(); dock.classList.toggle('low', t === 'hist'); dock.classList.toggle('off', !['dag', 'hist'].includes(t)); fit();
  clearTimeout(tab.t); if (t === 'hist') { W.k.to = 1; wake(W); V.cur?.leave(); V.cur = null; const go = () => { H.open(); week.style.visibility = 'hidden'; }; if (calm()) go(); else tab.t = setTimeout(go, 330); }
  else { week.style.visibility = ''; hist.hidden = true; if (from === 'hist') { W.k.to = 0; wake(W); } }
  if (t === 'dag') { V.cur?.leave(); V.cur = null; } if (t === 'uke') { S.wk = 0; show('uke', ukeBands()); dropGrades(V.cur); } if (t === 'maal') show('maal', maalBands());
  if (t === 'inn') { show('inn', innBands()); const c = V.cur; Promise.all(FONTS.map((f) => document.fonts.load(`900 34px ${f.f}`))).then(() => requestAnimationFrame(() => c.size())); void usage(); }
};
const reUke = (kick) => { V.cur.set(ukeBands()); if (kick) { V.cur.kick(); dropGrades(V.cur); } };
const wkGo = (n) => { S.wk = clamp(n, 0, firstBack()); reUke(true); showDay(-1); };
const usage = async () => { await flow.countStale(); const e = await navigator.storage?.estimate?.().catch(() => null); if (e?.usage) S.store = `Bruker ${Math.max(1, Math.round(e.usage / 1e6))} MB.`; if (S.tab === 'inn') V.cur.set(innBands()); };
// Etter første gang ligger modulen klar, så delemenyen åpnes i samme trykk.
const poster = async (f) => { try { poster.m ??= await import('./poster'); } catch (e) { console.error(e); return note('Plakaten kunne ikke åpnes. Prøv igjen.'); } return f(poster.m); };
const lazy = async (load, key, f) => { try { lazy[key] ??= await load(); } catch (e) { console.error(e); return note('Siden kunne ikke åpnes. Prøv igjen.'); } return f(lazy[key]); };
const more = (f) => lazy(() => import('./more'), 'more', f), film = (m) => { hush(); if (filmDue() === m) { A.filmSeen = m; keep(); } return lazy(() => import('./film'), 'film', (x) => x.play(m)); };
const ACT = {
  colors: () => more((x) => x.openColors(isoMonth(Math.min(today(), mon() - S.wk * 7 * DAY + 6 * DAY)))), colprev: () => more((x) => x.stepColors(-1)), colnext: () => more((x) => x.stepColors(1)),
  badges: () => { hush(); void more((x) => x.openBadges()); }, letter: () => { hush(); void more((x) => x.openRead()); }, writeletter: () => { closeFull(); openLetter(); }, dropletter: dropLetter, againletter: () => { closeFull(); A.letter = { ...A.letter, due: today() + 30 * DAY, read: undefined }; keep(); refresh(); note(`Du får brevet igjen ${dateText(A.letter.due)}`); },
  laterletter: () => { hush(); A.letter.hush = today(); keep(); }, laterfilm: () => { hush(); A.filmSeen = filmDue() || A.filmSeen; keep(); },
  older: () => wkGo(S.wk + 1), newer: () => wkGo(S.wk - 1), now: () => wkGo(0),
  analyse: flow.openAnalyse, send: flow.send, paste: flow.paste, useanswer: flow.useAnswer, gaps: () => { hush(); openGaps(); }, savegaps: saveGaps,
  skipgap: () => { hush(); const d = Math.max(...gapList()); A.skipped[d] = true; keep(); refresh(); }, latergap: () => { hush(); A.gapHush = today(); keep(); },
  maal: () => tab('maal'), inn: () => tab('inn'), weight: () => (A.bodySet || A.weights.length ? openWeight('weight') : flow.openBody()), goal: () => (A.bodySet ? openWeight('goal') : flow.openBody()), editwhy: openWhyEdit, rulestart: openRuleStart,
  closefull: flow.leaveFull, shut: closeSheet, undo: () => say.undo?.(), clearq: () => H.clear(), resave: () => { hush(); save(meals).then(() => note('Lagret')).catch(fail); },
  calm: () => { A.calm = !A.calm; keep(); app.classList.toggle('calm', calm()); V.cur.set(innBands()); }, autocam: () => { A.autoCam = !A.autoCam; keep(); V.cur.set(innBands()); },
  checks: () => { A.showChecks = !A.showChecks; keep(); paint(); },
  adjust: () => { const { s } = advice(); if (!s?.adj) return; const old = [A.adjust, A.adjustedAt]; A.adjust = clamp(A.adjust + s.adj, -.15, .15); A.adjustedAt = today(); keep(); refresh(true); say(`<span style="flex:1">Nytt mål er regnet ut</span>${undoBtn}`); say.undo = () => { [A.adjust, A.adjustedAt] = old; keep(); refresh(true); hush(); }; },
  prog: flow.openProg, bodyp: () => (flow.inBoot() ? flow.bootBody() : flow.openBody()), bodynext: flow.bodyNext, useprog: flow.useProg,
  restart: () => flow.openBoot(true), next: () => flow.nextStep(), skip: () => flow.nextStep(true),
  backup: () => { closeSheet(); void flow.openBackup(); }, restore: () => $('#zip').click(), wipe: flow.openWipe,
  poster: () => poster((p) => p.open(isoMonth(H.top() ?? today()))), posterprev: () => poster((p) => p.step(-1)), posternext: () => poster((p) => p.step(1)), postershare: () => poster((p) => p.share()),
  native: () => $('#cam').click(), stay: () => { closeFull(); flow.openBoot(); }, update: () => { S.reload = true; S.waiting?.postMessage('oppdater'); },
};
app.addEventListener('click', (e) => {
  const q = (a) => e.target.closest(`[data-${a}]`)?.dataset[a]; let v;
  if (v = q('tab')) return tab(v); if (v = q('meal')) return Date.now() - once.at < 500 ? undefined : openMeal(v); if (v = q('film')) return void film(+v); if (v = q('fill')) return openAdd(+v, +v < today()); if (v = q('skip')) return skipGap(+v);
  if (v = q('fin')) { if (A.done[v]) delete A.done[v]; else A.done[v] = true; keep(); W.last = null; refresh(); return note(A.done[v] ? 'Dagen er ferdig og teller i snittet' : 'Dagen er åpen igjen', 2500, true); }
  if (v = q('por')) return choosePortion(q('of'), v); if (v = q('again')) return void once(v);
  if (v = q('quick')) return quick(v, +q('day'));
  if ((v = q('sel')) !== undefined) {
    // Tastatur og hjelpemidler gir ikke noe punkt, så da brukes søylen.
    const b = e.target.closest('[data-sel]').getBoundingClientRect(), tap = e.detail > 0;
    return showDay(+v === S.sel ? -1 : +v, tap ? e.clientX : b.left + b.width / 2, tap ? e.clientY : b.top + b.height / 2);
  }
  if (v = q('span')) { S.span = +v; return V.cur.set(maalBands()); }
  if (v = q('font')) { const at = () => $(`[data-font="${v}"]`).getBoundingClientRect().top, y = at(); A.font = +v; keep(); document.fonts.load(`900 40px ${FONTS[v].f}`).then(() => { paint(); V.cur.v.scrollTop += at() - y; }); return; }
  if (v = q('sys')) {
    const b = e.target.closest('[data-sys]').getBoundingClientRect(), tap = e.detail > 0; A.sys = +v; keep();
    return paintFrom(tap ? e.clientX : b.left + b.width / 2, tap ? e.clientY : b.top + b.height / 2, () => { paint(); V.cur?.kick(); });
  }
  if (v = q('prog')) { A.prog = v; return flow.redrawProg(); }
  if (v = q('ans')) return flow.toggleAnswer(v); if (v = q('month')) return void flow.backupMonth(v); if (v = q('copy')) return void flow.copyAnalysis(v, e.target.closest('button'));
  if (v = q('body')) { const [k, n] = v.split(','); A.body[k] = +n; if (k === 'sex') { if (+n === 5) A.body.preg = 0; $$('#preg').forEach((x) => { x.hidden = +n === 5; }); V.full?.size(); } return $$(`[data-body^="${k},"]`).forEach((b) => b.setAttribute('aria-pressed', b.dataset.body === v)); }
  if (v = q('why')) return openWhy(v);
  if (v = q('bw')) { const [k, d] = v.split(','), o = k in A.body ? A.body : A, L = { height: [130, 220], age: [13, 100] }[k] || [35, 250]; o[k] = clamp(o[k] + +d, ...L); return setNum($('#b-' + k), kg(o[k])); }
  if (v = q('mode')) { H.mode = v; $$('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === v)); return H.marks(); }
  if (v = q('jump')) { H.svx.v = v === 'start' ? -500 : 500; wake(H); H.fresh = !calm(); if (v === 'start') { H.jump = true; H.l.scrollTop = 0; H.draw(); } else H.end(); return; }
  const g = e.target.closest('[data-g]'); if (g?.dataset.g === 'camera') { A.camera = g.dataset.v; keep(); return V.cur.set(innBands()); } if (g?.dataset.g === 'tiles') { A.tiles = g.dataset.v; keep(); paint(); return W.size(); } if (g?.dataset.g === 'rstart') { A.rulesStart = +g.dataset.v; return pick('rstart', g.dataset.v); }
  if (v = q('act')) { if (v.startsWith('rule-')) { const k = v.slice(5); A.rules[k] = !A.rules[k]; keep(); e.target.closest('[role=switch]').setAttribute('aria-checked', A.rules[k]); return; } return ACT[v]?.(); }
  const b = e.target.closest('.band'); if (b && week.contains(b) && +b.dataset.i !== W.open) W.go(+b.dataset.i);
});
// Doble trykk skal verken gi to måltider eller åpne det nye.
const once = async (id) => { if (once.on || !find(id)) return; once.on = true; once.at = Date.now(); try { await copyMeal(find(id), today()); } finally { once.on = false; once.at = Date.now(); } };
// Ett trykk er klart, to er glipp, tre er ikke svart. Energidrikk har også «men trente».
const quick = (k, d) => {
  const i = wd(d), old = A.checks[k][d] || 0, cyc = k === 'bolt' ? [1, 2, -1, 0] : [1, -1, 0], nx = cyc[(cyc.indexOf(old) + 1) % cyc.length], set = (v) => { if (v) A.checks[k][d] = v; else delete A.checks[k][d]; keep(); const t = $('.quick', W.d[i]); if (t) t.outerHTML = checkHtml(d); checkBadges(6000); };
  set(nx); W.b[i].v = -380; wake(W); const n = streak(A, k, d), before = d < A.rulesStart;
  say(`<span style="flex:1">${nx > 0 ? `${nx === 2 ? 'Lov. ' : ''}${before ? `Notert. Teller fra ${dateText(A.rulesStart)}` : `${n} ${n === 1 ? 'dag' : 'dager'} på rad`}. ${k !== 'bolt' ? 'Trykk igjen ved glipp' : nx === 2 ? 'Trykk igjen uten trening' : 'Trykk igjen hvis du drakk'}` : nx < 0 ? 'Notert som glipp. Ny sjanse i morgen' : 'Ikke krysset av'}</span>${undoBtn}${nx > 0 && !before ? streakBar(n) : ''}`, 5000, true); if (nx > 0) stamp($(`.quick [data-quick="${k}"]`, W.d[i])); say.undo = () => { set(old); hush(); };
};
const read = (e) => { // dra langs kurven: nærmeste veiing
  const c = e.target.closest?.('[data-curve]') || read.c, geo = curveGeo(); if (!c?.isConnected || !geo?.ws.length) return; const { ws, X, Y } = geo, r = c.getBoundingClientRect(), x = (e.clientX - r.left) / (r.width / c.offsetWidth), w = ws.reduce((a, b) => (Math.abs(X(b.t) - x) < Math.abs(X(a.t) - x) ? b : a)), g = $('.cur', c);
  g.removeAttribute('hidden'); g.firstChild.setAttribute('transform', `translate(${X(w.t)})`); g.lastChild.setAttribute('cx', X(w.t)); g.lastChild.setAttribute('cy', Y(w.kg)); $('#cvl').textContent = `Veid ${dm(w.t)}`; const n = $('#cvn'); if (n.dataset.v !== String(w.kg)) { n.dataset.v = w.kg; if (n.firstChild.nodeType === 3) n.innerHTML = num(kg1(w.kg)); setNum(n, kg1(w.kg)); }
};
let rep = 0;
app.addEventListener('pointerdown', (e) => { read.c = e.target.closest('[data-curve]'); if (read.c) read(e); const b = e.target.closest('[data-bw],[data-w]'); if (b) rep = setTimeout(() => { rep = setInterval(() => b.click(), 70); }, 420); });
addEventListener('pointermove', (e) => { if (read.c) read(e); });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { read.c = null; clearTimeout(rep); clearInterval(rep); });
addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if ($('.camera,.film')) $('.camera .shut,.film .shut').click(); else if ($('.sheet:not(.done):not(.shut)')) closeSheet(); else if (V.full) flow.leaveFull(); });

/* ---------- Farger, font og størrelse ---------- */
const paint = () => {
  const c = C(); app.className = `app ${F().id} ${calm() ? 'calm' : ''} ${W.z < 88 ? 'short' : ''} ${W.op < 236 ? 'tiny' : ''} ${A.tiles} ${A.showChecks ? '' : 'nochk'}`; for (const e of [app, document.body]) { e.style.setProperty('--ink', c.ink); e.style.setProperty('--paper', c.paper); } document.documentElement.style.setProperty('--ink', c.ink); tint(); W.fsz = 0; W.ot = [];
  W.rowOf = null; if (W.el) W.fill(); const re = { uke: ukeBands, maal: maalBands, inn: innBands }[S.tab]; if (V.cur && re) { V.cur.set(re()); redrawDays(); } if (!hist.hidden) { H.size(); H.lay(); H.draw(); }
  document.fonts.load(`900 40px ${F().f}`).then(() => { W.fsz = 0; W.size(); fitD(dock); sizeViews(); mark(); });
};
const fit = () => {
  // Tastaturet skal ikke krympe uka bak et ark.
  if (document.activeElement?.matches('input,textarea') && innerWidth === fit.w) return; fit.w = innerWidth;
  const d = clamp(app.clientHeight * .205, 132, 182); W.dh = d; H.dh = 88; app.style.setProperty('--dh', (S.tab === 'hist' ? 88 : d) + 'px'); W.size(); if (!hist.hidden) H.size(); sizeViews(); mark();
};

/* ---------- Oppstart ---------- */
const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches, ios = /iPhone|iPad/.test(navigator.userAgent);
let day = today(), hidden = 0;
const wakeUp = () => {
  // En ny versjon tas i bruk mens appen ligger i bakgrunnen og ingenting er halvferdig.
  if (document.hidden) { hidden = Date.now(); if (S.waiting && !$('.sheet,.view.full,.camera,.film,#toast input')) { S.reload = true; S.waiting.postMessage('oppdater'); } return; }
  if (day !== today()) { day = today(); refresh(); if (S.tab === 'dag') W.goDay(day); }
  else if (hidden) W.fill(wd(day)); // forslaget følger klokka
  if (hidden && Date.now() - hidden > 6e5) { if (A.booted && A.autoCam && A.camera === 'live' && !$('.sheet,.view.full,.camera,.film')) camera(); else setTimeout(offer, 1200); void S.reg?.update().catch(() => {}); }
};
const start = async () => {
  fillScreen(standalone, fit);
  try { await boot(); } catch (e) {
    console.error(e); openFull('dag', [{ c: pal('dag', 1), g: 1, h: '<div style="padding-top:var(--top)"><h1 class="d" style="--z:52">Fikk ikke åpnet matloggen</h1><p style="font-size:19px">Ingenting er slettet. Lukk appen helt, og åpne den igjen.</p></div>' }, { btn: true, min: 150, h: '<button class="go" id="again"><span class="d">Prøv igjen</span></button>' }]); $('#again').onclick = () => location.reload(); return;
  }
  day = today(); W.p.x = W.p.to = W.open = wd(day); H.build(); W.build(); paint(); fit();
  new ResizeObserver(fit).observe(app); document.addEventListener('visibilitychange', wakeUp); setInterval(() => { if (!document.hidden && day !== today()) wakeUp(); }, 3e4);
  document.fonts.addEventListener('loadingdone', () => { W.fsz = 0; W.ot = []; W.size(); fitD(dock); sizeViews(); $$('.sheet').forEach(fitD); });
  if (!A.booted) { if (ios && !standalone && !meals.length) flow.openInstall(); else flow.openBoot(); }
  else if (A.autoCam && A.camera === 'live') camera();
  else { if (!calm()) { W.b.forEach((b, i) => { b.v = 300 + i * 90; }); wake(W); } setTimeout(offer, 1500); }
  readHues(5000); checkBadges(12000);
  setTimeout(() => void sweep(new Set(meals.map((m) => m.id))).catch(() => {}), 8000);
  if (import.meta.env.PROD && 'serviceWorker' in navigator) void worker();
};
const worker = async () => {
  const sw = navigator.serviceWorker, tell = (w) => { S.waiting = w; if (!toast.innerHTML) say('<span style="flex:1;padding:10px 0">Ny versjon klar</span><button data-act="update">Oppdater</button>', 1e4); };
  sw.addEventListener('controllerchange', () => { if (S.reload) location.reload(); });
  const reg = S.reg = await sw.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' }).catch(() => null); if (!reg) return;
  if (reg.waiting && sw.controller) tell(reg.waiting);
  reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && sw.controller) tell(w); }); });
};
void start();
