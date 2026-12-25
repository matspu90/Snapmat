// Ende til ende på mobilstørrelse, mot bygget. PLAYWRIGHT=<sti> node e2e/run.mjs [bredde]
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const W = +(process.argv[2] ?? 402), H = W < 390 ? 700 : 874, OUT = process.env.OUT ?? '/tmp/e2e'; mkdirSync(OUT, { recursive: true });
const srv = await preview({ preview: { port: 0 } }), URL0 = srv.resolvedUrls.local[0];
const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, locale: 'nb-NO', timezoneId: 'Europe/Oslo', permissions: ['camera', 'clipboard-read', 'clipboard-write'], acceptDownloads: true });
const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.stack)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
let n = 0, bad = 0;
const ok = (name, x, info = '') => { if (!x) bad++; console.log(x ? 'ok  ' : 'FEIL', name, info); };
const pic = async (name, ms = 900) => { await p.waitForTimeout(ms); await p.screenshot({ path: `${OUT}/${String(++n).padStart(2, '0')}-${name}.png` }); };
const act = (a) => p.locator(`[data-act="${a}"]:visible`).last().click();
const db = () => p.evaluate(() => new Promise((r) => { const o = indexedDB.open('snapmat'); o.onsuccess = () => { const t = o.result.transaction(['meals', 'kv']), a = t.objectStore('meals').getAll(), s = t.objectStore('kv').get('state'); t.oncomplete = () => { o.result.close(); r({ meals: a.result, state: s.result }); }; }; }));
try {
  await p.goto(URL0); await p.waitForSelector('.view.full'); await pic('oppstart1', 1200);
  await p.click('[data-bw="weight,1"]'); await act('next'); await pic('oppstart2', 1200);
  await p.click('[data-prog="ripped"]'); await act('next'); await pic('oppstart3', 1000); await p.fill('#bwhy', 'Mer overskudd til ungene'); await act('next'); await pic('oppstart4', 1100); await act('next'); await pic('oppstart5', 1000); await act('next');
  await pic('tom', 1200); let d = await db(); ok('oppstart lagret', d.state.booted && d.state.bodySet && d.state.prog === 'ripped' && d.state.why.startsWith('Mer') && d.state.weights.length === 1);
  await p.click('#camL'); await p.waitForSelector('.shoot:not([disabled])'); await pic('kamera', 300);
  const t0 = Date.now(); await p.click('.shoot'); await p.waitForSelector('#toast input'); console.log('     trykk til lagret', Date.now() - t0, 'ms'); await p.fill('#toast input', 'Med saus'); await pic('knipset', 900); d = await db();
  ok('bilde lagret', d.meals.length === 1 && d.meals[0].photo && d.meals[0].note === 'Med saus', JSON.stringify(d.meals[0])); await act('undo'); await p.waitForTimeout(300); ok('angre', (await db()).meals.length === 0);
  await p.click('#camL'); await p.waitForSelector('.shoot:not([disabled])'); await p.click('.shoot'); await p.waitForSelector('#toast input');
  await p.click('#noPic'); await pic('skriv', 700); await p.fill('.sheet .in', 'To skiver med egg'); await p.click('.sheet .go'); await pic('skrevet', 1100); ok('tekst lagret', (await db()).meals.length === 2);
  await p.setInputFiles('#lib', ['taco', 'pizza', 'grot'].map((x) => `${process.env.IMG ?? '/mnt/project-files/plakaten/img'}/${x}.jpg`)); await p.waitForSelector('text=3 bilder lagret'); await pic('import', 900);
  await p.locator('.day.on .tile').first().click(); await pic('maaltid', 900); await p.fill('.sheet textarea', 'Ny tekst'); await p.click('.sheet .go'); await p.waitForTimeout(700); ok('notat endret', (await db()).meals.some((m) => m.note === 'Ny tekst'));
  await p.locator('.on [data-quick="can"]').click(); await p.locator('.day.on').waitFor(); await pic('avkryss', 700); ok('avkryssing', Object.keys((await db()).state.checks.can).length === 1);
  // Bakover i tid: fire uker med data, tre tomme dager
  await p.evaluate(async () => {
    const o = await new Promise((r) => { const q = indexedDB.open('snapmat'); q.onsuccess = () => r(q.result); }), t = o.transaction(['meals', 'kv'], 'readwrite'), ms = t.objectStore('meals'), kv = t.objectStore('kv'), D = 864e5, l = new Date(), T = Date.UTC(l.getFullYear(), l.getMonth(), l.getDate());
    const s = await new Promise((r) => { const q = kv.get('state'); q.onsuccess = () => r(q.result); }); s.firstUse = T - 40 * D; s.rulesStart = T - 30 * D; s.progStart = T - 40 * D; let i = 0;
    for (let k = 1; k <= 35; k++) { if (k === 2 || k === 3) continue; const day = T - k * D; for (const [h, kind, title, nut, level] of [[8, 'Frokost', 'Havregrøt med blåbær', [420, 15, 11, 65], 2], [12, 'Lunsj', 'Kyllingsalat', [520, 45, 22, 35], 2], [18, 'Middag', k % 5 ? 'Laks og poteter' : 'Frossenpizza', [900, 48, 40, 85], k % 5 ? 2 : 0]]) ms.put({ id: `M9${1000 + ++i}`, t: day + h * 36e5, kind, note: '', title, nut, level, tags: level ? [] : ['frossenpizza'], photo: false, updated: 1 }); s.done[day] = true; for (const c of ['candy', 'can', 'bolt']) s.checks[c][day] = k === 6 && c === 'can' ? -1 : 1; if (k % 3 === 0) s.weights.push({ t: day, kg: 81 + k * .07 }); }
    s.weights.sort((a, b) => a.t - b.t); kv.put(s, 'state'); await new Promise((r) => { t.oncomplete = r; }); o.close();
  });
  await p.reload(); await p.waitForSelector('#toast >> text=dager er tomme', { timeout: 5000 }); await pic('hull', 700); await act('gaps'); await pic('hull-skriv', 1100); await p.locator('[data-gap]').first().fill('Frokost: grøt. Middag: taco'); await act('savegaps'); await p.waitForTimeout(600); ok('hel dag lagret', (await db()).meals.some((m) => m.wholeDay));
  await p.click('[data-tab=uke]'); await pic('uke', 1500); await p.evaluate(() => document.querySelector('.view').scrollTo(0, 500)); await pic('uke2', 700); await p.evaluate(() => document.querySelector('.view').scrollTo(0, 0)); await act('older'); await pic('uke-forrige', 1500);
  await p.evaluate(() => document.querySelector('.view').scrollTo(0, 9999)); await pic('uke-forrige2', 700); await act('analyse'); await p.waitForSelector('#send:not([disabled])', { timeout: 20000 }); await pic('send', 900);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#send')]); await dl.saveAs(`${OUT}/eksport.pdf`); await p.waitForTimeout(300); d = await db(); const ids = d.meals.filter((m) => m.exportId); ok('eksport merket', ids.length > 0, `${ids.length} ${readFileSync(`${OUT}/eksport.pdf`).length} byte`);
  await p.evaluate(() => navigator.clipboard.writeText('bare tull')); await act('paste'); await pic('lim-feil', 700); ok('feil vises', await p.locator('.err').isVisible());
  const ans = 'Her er svaret.\n```json\n' + JSON.stringify({ version: 1, exportId: ids[0].exportId, meals: ids.slice(1).map((m) => ({ id: m.id, title: 'Taco med kjøtt', kcal: 720, protein_g: 35, fat_g: 32, carbs_g: 70, rating: 'ok', tags: ['kjøtt'], comment: 'Godt med grønt.' })), summary: 'Mye fisk og jevnt.', nextStep: 'Hvis jeg er sliten på torsdag, så lager jeg fisk fra fryseren.' }) + '\n```';
  await p.fill('.sheet textarea', ans); await p.click('.sheet .go'); await pic('sjekk', 1100); await act('useanswer'); await pic('etter-svar', 1500); d = await db(); ok('svar lagret', d.state.analyses.length === 1 && d.meals.filter((m) => m.title === 'Taco med kjøtt').length === ids.length - 1);
  await p.click('[data-tab=hist]'); await pic('historikk', 1300); await p.fill('.find input', 'frossenpizza'); await pic('sok', 500); await act('clearq').catch(() => p.locator('.find button').click());
  await p.click('[data-tab=maal]'); await pic('maal', 1700); await p.evaluate(() => document.querySelector('.view').scrollTo(0, 620)); await pic('maal2', 700); await p.evaluate(() => document.querySelector('.view').scrollTo(0, 0)); await act('weight'); await pic('vekt', 900); await p.click('[data-w="-1"]'); await p.click('.sheet .go'); await p.waitForTimeout(700); await act('prog'); await pic('program', 1300); await act('closefull'); await p.waitForTimeout(600);
  await p.locator('[data-why=can]').click(); await pic('hvorfor', 1500); await act('closefull'); await p.waitForTimeout(500); await act('inn'); await pic('innstillinger', 1500);
  for (let y = 600, i = 2; i < 5; y += 640, i++) { await p.evaluate((q) => document.querySelector('.view').scrollTo(0, q), y); await pic('innstillinger' + i, 500); }
  await act('backup'); await pic('backup', 1200); await p.locator('[data-month]').first().click(); await p.waitForSelector('text=Lagre i Filer', { timeout: 20000 }); const [z] = await Promise.all([p.waitForEvent('download'), p.locator('[data-month]').first().click()]); await z.saveAs(`${OUT}/backup.zip`); await p.waitForTimeout(300); ok('backup merket', Object.keys((await db()).state.backups).length === 1);
  const before = (await db()).meals.length; await act('closefull'); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector('.view').scrollTo(0, 99999)); await act('wipe'); await pic('slett', 800);
  await p.locator('.sheet .go').click(); await p.waitForTimeout(300); ok('kort trykk sletter ikke', (await db()).meals.length === before);
  const go = await p.locator('.sheet .go').boundingBox(); await Promise.all([p.waitForNavigation(), (async () => { await p.mouse.move(go.x + 100, go.y + 60); await p.mouse.down(); await p.waitForTimeout(1700); await p.mouse.up(); })()]);
  await p.waitForSelector('.view.full'); d = await db(); ok('alt slettet', d.meals.length === 0); await p.setInputFiles('#zip', `${OUT}/backup.zip`); await p.waitForSelector('text=Hentet'); await pic('gjenopprettet', 1000); d = await db(); ok('gjenopprettet', d.meals.length > 0 && d.state.booted && d.state.weights.length > 5, `${d.meals.length} måltider`);
  const ph = await p.evaluate(async () => { const r = await navigator.storage.getDirectory(), k = await r.getDirectoryHandle('snapmat-bilder'); let c = 0; for await (const _ of k.keys()) c++; return c; }); ok('bildene er tilbake', ph >= 2, ph);
  await p.waitForTimeout(500); await p.reload(); await p.waitForSelector('.day.on'); await ctx.setOffline(true); await p.reload(); await p.waitForSelector('.day.on', { timeout: 5000 }); ok('virker uten nett', true); await ctx.setOffline(false);
} catch (e) { bad++; console.log('STOPP', e.message.split('\n').slice(0, 6).join('\n')); await p.screenshot({ path: `${OUT}/stopp.png` }); }
ok('ingen feil i konsollen', !errs.length, errs.slice(0, 5).join('\n'));
await b.close(); await srv.close(); process.exit(bad ? 1 : 0);
