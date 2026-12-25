// Pynten: handlingen skal være ferdig før animasjonen, ingenting skal bli liggende igjen, og «Mindre bevegelse» skal slå alt av.
// node e2e/fx.mjs [mappe for bilder]. Med mappe lagres en serie bilder fra hver animasjon.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const srv = await preview({ preview: { port: 0 } }), url = srv.resolvedUrls.local[0], out = process.argv[2];
const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
if (out) mkdirSync(out, { recursive: true });
const js = `${readFileSync('e2e/check.js', 'utf8')};${readFileSync('e2e/pages.js', 'utf8').replace(/^const /gm, 'var ')};0`;
let bad = 0;
const db = () => new Promise((r) => { const o = indexedDB.open('snapmat'); o.onsuccess = () => { const t = o.result.transaction(['meals', 'kv']), a = t.objectStore('meals').getAll(), s = t.objectStore('kv').get('state'); t.oncomplete = () => { o.result.close(); r({ meals: a.result, state: s.result }); }; }; });

const run = async (calm) => {
  const ctx = await b.newContext({ viewport: { width: 402, height: 874 }, permissions: ['camera', 'clipboard-read', 'clipboard-write'], acceptDownloads: true }), p = await ctx.newPage();
  const ok = (n, v, info = '') => { if (!v) { bad++; console.log('FEIL', calm ? 'rolig' : 'full', n, info); } };
  p.on('pageerror', (e) => ok('kode', false, e.stack));
  const film = async (n, k = 6, gap = 0) => { if (!out || calm) return; for (let i = 0; i < k; i++) { await p.screenshot({ path: `${out}/${n}-${i}.jpg`, type: 'jpeg', quality: 70 }); if (gap) await p.waitForTimeout(gap); } };
  const fx = () => p.locator('.fx').count(), gone = async (n) => { await p.waitForTimeout(1900); ok(`${n}: rester`, await fx() === 0 && await p.locator('.flyer').count() === 0); const e = await p.evaluate('layoutErrors()'); ok(`${n}: tekst`, !e.length, e.slice(0, 3).join('\n')); };
  await p.goto(url); await p.waitForSelector('.view.full'); await p.evaluate(js); await p.evaluate('seed(0)');
  await p.evaluate(async (c) => { const o = await new Promise((r) => { const q = indexedDB.open('snapmat'); q.onsuccess = () => r(q.result); }), t = o.transaction('kv', 'readwrite'), k = t.objectStore('kv'), g = k.get('state'); g.onsuccess = () => { const s = g.result, l = new Date(), T = Date.UTC(l.getFullYear(), l.getMonth(), l.getDate()); s.calm = c; for (const k of ['can7', 'can30', 'candy7', 'candy30', 'done7', 'done30', 'dinner10', 'green5', 'fish2', 'photo50', 'photo250', 'weigh4']) s.badges[k] = T; s.rulesStart = T - 40 * 864e5; for (let i = 1; i < 9; i++) s.checks.can[T - i * 864e5] = 1; delete s.checks.can[T]; k.put(s, 'state'); }; await new Promise((r) => { t.oncomplete = r; }); o.close(); }, calm);
  await p.reload(); await p.waitForSelector('.day.on'); await p.evaluate(js); await p.waitForTimeout(1200);

  // Stempel og stripe
  await p.click('.on [data-quick=can]'); await film('stempel', 6); ok('stripen', await p.locator('.streak i').count() === 21, await p.locator('.streak i').count()); await gone('stempel'); await p.screenshot({ path: `${out ?? '/tmp'}/stripe.png` });

  // To bilder rett etter hverandre
  await p.click('#camL'); await p.waitForSelector('.shoot:not([disabled])'); const t0 = Date.now(); await p.click('.shoot'); await p.waitForFunction(() => !document.querySelector('.camera')); await p.locator('#camL').click({ timeout: 300 }); const t1 = Date.now() - t0; await p.waitForSelector('.shoot:not([disabled])'); await p.click('.shoot'); await p.waitForFunction(() => !document.querySelector('.camera')); await film('bilde', 6);
  ok(`kan ta neste bilde straks (${t1} ms)`, t1 < 900); await p.waitForTimeout(1900); ok('bilde: rester', await p.locator('.flyer').count() === 0); ok('begge bildene er lagret', (await p.evaluate(db)).meals.filter((m) => m.photo).length === 2);

  // Send, lim inn og kopier
  await p.click('[data-tab=uke]'); await p.waitForTimeout(700); await p.evaluate(() => { const v = document.querySelector('.view.uke'); v.scrollTo(0, 520); }); await film('karakter', 9, 25); await p.waitForTimeout(1500); ok('karakterene synes', await p.evaluate(() => [...document.querySelectorAll('.gr3 .d')].every((e) => getComputedStyle(e).opacity === '1'))); await gone('karakter');
  await p.locator('[data-act=analyse]').last().click(); await p.waitForSelector('#send:not([disabled])', { timeout: 20000 });
  await Promise.all([p.waitForEvent('download'), p.click('#send')]); if (!calm) ok('arket flyr', await fx() === 1); else ok('ingen pynt', await fx() === 0); await film('send', 18); const ex = (await p.evaluate(db)).meals.filter((m) => m.exportId?.startsWith('E')); await gone('send');
  const id = ex.at(-1).exportId, list = ex.filter((m) => m.exportId === id); ok('sendt er lagret', list.length > 0);
  await p.evaluate((t) => navigator.clipboard.writeText(t), JSON.stringify({ version: 1, exportId: id, meals: list.map((m) => ({ id: m.id, title: 'Taco', kcal: 700, protein_g: 35, fat_g: 32, carbs_g: 70, rating: 'ok', tags: [], comment: '' })), summary: 'Bra.', nextStep: 'Hvis x, så y.' }));
  await p.locator('[data-act=paste]').click(); await p.locator('[data-act=useanswer]').waitFor(); await p.waitForTimeout(900); await p.locator('[data-act=useanswer]').click(); await p.waitForTimeout(60); ok('svaret er lagret før arket lander', (await p.evaluate(db)).meals.filter((m) => m.title === 'Taco').length === list.length); await film('svar', 26);
  await p.waitForTimeout(1600); ok('snittet står til slutt', await p.evaluate(() => { const x = document.querySelector('.view.uke:not(.leave) .bars').parentElement; return x.querySelector('b').textContent === 'Snitt per dag' && !!x.querySelector('.sum .reel'); })); await gone('svar');
  await p.locator('[data-copy]').first().scrollIntoViewIfNeeded(); await p.waitForTimeout(300); await p.locator('[data-copy]').first().click(); await film('kopier', 5); await gone('kopier'); ok('kopiert', (await p.evaluate(() => navigator.clipboard.readText())).startsWith('Bra.'));

  // Maling, også med raske bytter
  await p.click('[data-tab=maal]'); await p.waitForTimeout(500); await p.locator('[data-act=inn]').click(); await p.waitForTimeout(1200); await p.locator('[data-sys="4"]').click(); await film('maling', 14);
  await p.waitForTimeout(900); for (const s of [1, 5, 2]) { await p.evaluate((n) => document.querySelector(`[data-sys="${n}"]`).click(), s); await p.waitForTimeout(70); } await gone('maling'); ok('siste farge gjelder', (await p.evaluate(db)).state.sys === 2 && await p.evaluate(() => document.querySelector('[data-sys="2"]').getAttribute('aria-pressed')) === 'true');
  await ctx.close();
};
await Promise.all([run(false), run(true)].map((x) => x.catch((e) => { bad++; console.log('STOPP', e.message.slice(0, 700)); })));
console.log('pynt, feil:', bad);
await b.close(); await srv.close(); process.exit(bad ? 1 : 0);
