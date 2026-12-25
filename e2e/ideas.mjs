// Slitte dager, matfarger, ukefilm, samlemerker og brev. IMG=<mappe med jpg> node e2e/ideas.mjs [mappe for bilder]
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const srv = await preview({ preview: { port: 0 } }), url = srv.resolvedUrls.local[0], out = process.argv[2] ?? '/tmp/ideas', IMG = process.env.IMG ?? '/mnt/project-files/plakaten/img';
const files = readdirSync(IMG).filter((f) => f.endsWith('.jpg')).map((f) => `${IMG}/${f}`).slice(0, 9), b = await chromium.launch(); mkdirSync(out, { recursive: true });
const js = `${readFileSync('e2e/check.js', 'utf8')};${readFileSync('e2e/pages.js', 'utf8').replace(/^const /gm, 'var ')};0`;
let bad = 0;
const db = () => new Promise((r) => { const o = indexedDB.open('snapmat'); o.onsuccess = () => { const t = o.result.transaction(['meals', 'kv']), a = t.objectStore('meals').getAll(), s = t.objectStore('kv').get('state'); t.oncomplete = () => { o.result.close(); r({ meals: a.result, state: s.result }); }; }; });
const put = async ({ calm, state, shift }) => {
  const o = await new Promise((r) => { const q = indexedDB.open('snapmat'); q.onsuccess = () => r(q.result); }), t = o.transaction(['meals', 'kv'], 'readwrite'), l = new Date(), T = Date.UTC(l.getFullYear(), l.getMonth(), l.getDate());
  const kv = t.objectStore('kv'), g = kv.get('state'); g.onsuccess = () => { const s = g.result; s.calm = calm; for (const [k, v] of Object.entries(state)) s[k] = typeof v === 'string' && v.startsWith('T') ? T + +v.slice(1) * 864e5 : v; if (s.letter) for (const k of ['at', 'due']) s.letter[k] = T + s.letter[k] * 864e5; kv.put(s, 'state'); };
  if (shift) { const m = t.objectStore('meals'), a = m.getAll(); a.onsuccess = () => a.result.filter((x) => x.photo).forEach((x, i) => { x.t = T - (i % 3) * 864e5 + (8 + i) * 36e5; delete x.colors; m.put(x); }); }
  await new Promise((r) => { t.oncomplete = r; }); o.close();
};
const run = async (w, h, font, calm) => {
  const ctx = await b.newContext({ viewport: { width: w, height: h } }), p = await ctx.newPage(), name = `${w}${calm ? '-rolig' : ''}`;
  const ok = (n, v, info = '') => { if (!v) { bad++; console.log('FEIL', name, n, info); } };
  p.on('pageerror', (e) => ok('kode', false, e.stack));
  const look = async (n, ms = 900) => { await p.waitForTimeout(ms); const e = await p.evaluate('layoutErrors()'); ok(`${n}: tekst`, !e.length, e.slice(0, 4).join('\n')); await p.screenshot({ path: `${out}/${name}-${n}.png` }); };
  // En torsdag kveld, så uka har både dager som er over og dager som ikke har vært.
  const day = new Date(); day.setDate(day.getDate() + (4 - (day.getDay() || 7))); day.setHours(20, 0, 0, 0); await p.clock.install({ time: day }); const load = async () => { await p.reload(); await p.waitForSelector('.day.on'); await p.evaluate(js); };
  await p.goto(url); await p.waitForSelector('.view.full'); await p.evaluate(js); await p.evaluate(`seed(${font})`); await p.evaluate(put, { calm, state: {} }); await load();

  // Slitt dag fylles inn og retter seg ut
  await p.waitForTimeout(700); const worn = await p.locator('.band.worn').count(); ok('én slitt dag', worn === 1, worn); await p.locator('.band.worn .hit').click(); await look('slitt'); const flap = () => p.evaluate(() => [...document.querySelectorAll('#week g path')].filter((x) => x.getAttribute('d')).length); ok('hjørnene er krøllet', await flap() === 1);
  await p.locator('.day.on [data-fill]').click(); await p.fill('.sheet .in', 'Taco'); await p.click('.sheet .go'); await p.waitForTimeout(250); if (!calm) await p.screenshot({ path: `${out}/${name}-retter.png` }); await p.waitForTimeout(2200); ok('dagen er rettet ut', await p.locator('.band.worn').count() === 0 && await flap() === 0);

  // Farger på bilder som alt ligger der
  await p.setInputFiles('#lib', files); await p.waitForSelector(`text=${files.length} bilder lagret`); const before = (await p.evaluate(db)).meals.filter((m) => m.photo).map((m) => m.updated).join(); await p.evaluate(put, { calm, shift: true, state: {} }); await load();
  await p.waitForTimeout(8500); const d = await p.evaluate(db), pics = d.meals.filter((m) => m.photo); ok('alle bildene har fått farger', pics.every((m) => Array.isArray(m.colors)), JSON.stringify(pics.map((m) => m.colors))); ok('noen har farger', pics.some((m) => m.colors.length)); ok('måltidene er ellers urørt', pics.map((m) => m.updated).join() === before);
  ok('nyeste måltid er i syne', await p.evaluate(() => { const r = document.querySelector('.day.on .ph3'), m = [...r.querySelectorAll('[data-meal]')].pop().getBoundingClientRect(); return r.scrollLeft > 0 && m.right <= innerWidth && m.left >= 0; })); await look('mange', 100);
  const see = async (sel) => { await p.locator(sel).last().scrollIntoViewIfNeeded(); };
  await p.click('[data-tab=uke]'); await p.waitForTimeout(900); await see('.hues'); await look('uke'); await p.locator('.uke [data-act=colors]').click(); await look('maaned', 1300); await p.click('.view.full [data-act=closefull]');
  await p.click('[data-tab=hist]'); await p.waitForTimeout(900); await p.evaluate(() => { document.querySelector('.list').scrollTop -= 330; }); await look('historikk', 500); ok('striper i Historikk', await p.locator('.sepd u i').count() > 0); await p.click('[data-tab=uke]'); await p.waitForTimeout(900);

  // Ukefilmen
  await see('[data-film]'); await p.locator('[data-film]').first().click(); await p.waitForSelector('.film'); const t0 = Date.now(); if (!calm) for (const [i, ms] of [130, 500, 500, 1500].entries()) { await p.waitForTimeout(ms); await p.screenshot({ path: `${out}/${name}-film${i}.png` }); }
  await p.waitForFunction(() => !document.querySelector('.film'), undefined, { timeout: 25000 }); const ms = Date.now() - t0; console.log(name, 'filmen varte', ms, 'ms'); ok('lengden på filmen', ms > 4000 && ms < 13500, ms); await look('filmslutt', 1500); ok('karakterene synes', await p.evaluate(() => [...document.querySelectorAll('.full .gr3 .d')].every((e) => getComputedStyle(e).opacity === '1')));
  await p.locator('.full [data-film]').click(); await p.waitForSelector('.film'); await p.waitForTimeout(300); await p.click('.film .shut'); await p.waitForTimeout(900); ok('hopp over gir sluttbildet', await p.locator('.view.slutt:not(.leave)').count() === 1); await p.locator('.view.full:not(.leave) .go').click(); await p.waitForTimeout(700); ok('film: rester', await p.locator('.film,.view.full').count() === 0);

  // Merker kommer av seg selv, og bare én gang
  await p.evaluate(put, { calm, state: { badges: {} } }); await load(); await p.waitForSelector('text=nye samlemerker', { timeout: 20000 }); if (!calm) await p.screenshot({ path: `${out}/${name}-merke.png` }); ok('merkene er lagret', Object.keys((await p.evaluate(db)).state.badges).length > 1); await p.locator('#toast [data-act=badges]').click(); await look('merker', 2000); await p.click('.view.full [data-act=closefull]');

  // Skjult avkryssing: svarene blir liggende, og merker og regler forsvinner
  await p.evaluate(put, { calm, state: { badges: {}, showChecks: false, tiles: 'round' } }); await load(); ok('ingen avkryssing', await p.locator('.quick').count() === 0); await p.locator('[data-tab=dag]').click(); await look('rund'); await p.click('[data-tab=maal]'); await p.waitForTimeout(700); ok('ingen regler på Mål', await p.locator('[data-why]').count() === 0); const st = (await p.evaluate(db)).state; ok('svarene er der', Object.keys(st.checks.can).length > 40); await p.click('[data-act=badges]'); await look('merker-uten'); ok('ingen brusmerker', await p.locator('text=uten brus').count() === 0); await p.click('.view.full [data-act=closefull]');
  await p.evaluate(put, { calm, state: { showChecks: true, tiles: 'sharp', badges: { x: 1 } } });

  // Brevet kommer etter 30 dager, og film og merker venter
  await p.evaluate(put, { calm, state: { letter: { text: 'Hei. Husk hvorfor.', at: -30, due: 0 } } }); await load(); await p.waitForSelector('text=Du har et brev', { timeout: 5000 }); await look('brevvarsel', 600); await p.locator('#toast [data-act=letter]').click(); if (!calm) for (const i of [0, 1, 2, 3]) { await p.waitForTimeout(200); await p.screenshot({ path: `${out}/${name}-konvolutt${i}.png` }); } await p.waitForSelector('.ltr'); await look('brev', 1300); ok('konvolutten er borte', await p.locator('.fx').count() === 0); ok('brevet er lest', (await p.evaluate(db)).state.letter.read > 0);
  await p.click('[data-act=againletter]'); await p.waitForTimeout(700); const l = (await p.evaluate(db)).state.letter; ok('brevet er lukket igjen', !l.read && l.due > Date.now()); await load(); await p.waitForTimeout(2500); ok('brevet maser ikke', await p.locator('text=Du har et brev').count() === 0);

  // Søndag kveld: filmen er klar, og «Ikke nå» gjelder
  const sun = new Date(day); sun.setDate(sun.getDate() + 3); await p.clock.setFixedTime(sun); await p.reload(); await p.waitForSelector('.day.on'); await p.waitForSelector('text=Ukefilmen er klar', { timeout: 6000 }); await p.click('[data-act=laterfilm]'); await p.waitForTimeout(400); ok('filmvalget er lagret', (await p.evaluate(db)).state.filmSeen > 0); await p.reload(); await p.waitForTimeout(2600); ok('filmen maser ikke', await p.locator('text=Ukefilmen er klar').count() === 0);
  await ctx.close();
};
await Promise.all([[402, 874, 0, false], [360, 700, 4, true]].map((x) => run(...x).catch((e) => { bad++; console.log('STOPP', x[0], e.message.slice(0, 600)); })));
console.log('ideer, feil:', bad); await b.close(); await srv.close(); process.exit(bad ? 1 : 0);
