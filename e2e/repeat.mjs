// «Samme som sist» og porsjon, i flere skjermstørrelser. Klokka settes til neste morgen.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const srv = await preview({ preview: { port: 0 } }), url = srv.resolvedUrls.local[0], out = process.argv[2] ?? '/tmp/repeat';
const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
mkdirSync(out, { recursive: true });
const js = `${readFileSync('e2e/check.js', 'utf8')};${readFileSync('e2e/pages.js', 'utf8').replace(/^const /gm, 'var ')};0`;
let bad = 0;
const all = () => new Promise((r) => { const o = indexedDB.open('snapmat'); o.onsuccess = () => { const q = o.result.transaction('meals').objectStore('meals').getAll(); q.onsuccess = () => { o.result.close(); r(q.result.sort((a, b2) => a.t - b2.t)); }; }; });

const run = async (w, h, font) => {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, permissions: ['camera'] }), p = await ctx.newPage(), name = `${w}-${font}`;
  const ok = (n, v, info = '') => { if (!v) { bad++; console.log('FEIL', name, n, info); } };
  p.on('pageerror', (e) => ok('kode', false, e.stack));
  const look = async (n) => { await p.waitForTimeout(700); const e = await p.evaluate('layoutErrors()'); ok(`${n}: tekst`, !e.length, e.slice(0, 4).join('\n')); await p.screenshot({ path: `${out}/${name}-${n}.png` }); };
  await p.goto(url); await p.waitForSelector('.view.full'); await p.evaluate(js); await p.evaluate(`seed(${font})`);
  await p.clock.install({ time: new Date(new Date().setHours(31, 30, 0, 0)) }); // neste dag 07:30
  await p.reload(); await p.waitForSelector('.day.on .again'); await p.evaluate(js);
  await look('forslag');
  const n0 = (await p.evaluate(all)).length;
  await p.locator('.day.on .again').click(); await p.locator('#toast [data-por=L]').waitFor();
  let m = (await p.evaluate(all)).at(-1);
  ok('logget', (await p.evaluate(all)).length === n0 + 1 && m.title === 'Havregrøt med blåbær' && m.same && m.nut[0] === 420, JSON.stringify(m)); ok('forslaget er borte', await p.locator('.again').count() === 0);
  await look('logget');
  await p.locator('#toast [data-por=L]').click(); await p.waitForTimeout(200); m = (await p.evaluate(all)).at(-1); ok('stor', m.portion === 'L' && m.nut[0] === 588, JSON.stringify(m));
  await p.locator('#toast [data-act=undo]').click(); await p.waitForTimeout(200); ok('angre', (await p.evaluate(all)).length === n0);
  await p.locator('.day.on .again').dblclick(); await p.waitForTimeout(600); ok('dobbelt trykk gir ett måltid', (await p.evaluate(all)).length === n0 + 1);
  await p.locator('.day.on .tile').first().click(); await look('ark'); await p.locator('.sheet [data-g=por][data-v=S]').click(); await p.locator('.sheet .go').click(); await p.waitForTimeout(300); m = (await p.evaluate(all)).at(-1); ok('liten i arket', m.portion === 'S' && m.nut[0] === 294, JSON.stringify(m));
  // Bilde: lagringen venter ikke på porsjonen
  await p.waitForTimeout(700); await p.click('#camL'); await p.waitForSelector('.shoot:not([disabled])'); const t = Date.now(); await p.click('.shoot'); await p.waitForSelector('#toast input'); const ms = Date.now() - t; m = (await p.evaluate(all)).at(-1); ok('bilde lagret uten porsjon', m.photo && !m.portion && ms < 900, `${ms} ms`);
  await look('bilde'); await p.fill('#toast input', 'Med saus'); await p.locator('#toast [data-por=M]').click(); await p.waitForTimeout(700); m = (await p.evaluate(all)).at(-1); ok('notat og porsjon', m.note === 'Med saus' && m.portion === 'M', JSON.stringify(m));
  await p.locator('#noPic').click(); await look('skriv');
  await ctx.close();
};
await Promise.all([[402, 874, 0], [360, 700, 4], [440, 894, 8]].map((x) => run(...x)));
console.log('gjenbruk og porsjon, feil:', bad); await b.close(); await srv.close(); process.exit(bad ? 1 : 0);
