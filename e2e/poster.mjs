// Månedsplakat og ukens duell. IMG=<mappe med jpg> node e2e/poster.mjs [mappe for bilder]
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const srv = await preview({ preview: { port: 0 } }), url = srv.resolvedUrls.local[0], out = process.argv[2] ?? '/tmp/poster', IMG = process.env.IMG ?? '/mnt/project-files/plakaten/img';
const files = readdirSync(IMG).filter((f) => f.endsWith('.jpg')).map((f) => `${IMG}/${f}`), b = await chromium.launch();
mkdirSync(out, { recursive: true });
const js = `${readFileSync('e2e/check.js', 'utf8')};${readFileSync('e2e/pages.js', 'utf8').replace(/^const /gm, 'var ')};0`;
let bad = 0;

// Gir alle måltidene i basen et av bildene som er importert, og gjør hver annen dag ferdig.
const fill = async () => {
  const root = await (await navigator.storage.getDirectory()).getDirectoryHandle('snapmat-bilder'), names = [];
  for await (const k of root.keys()) if (!k.includes('-liten')) names.push(k.slice(0, -4));
  const o = await new Promise((r) => { const q = indexedDB.open('snapmat'); q.onsuccess = () => r(q.result); }), get = (s, k) => new Promise((r) => { const st = o.transaction(s).objectStore(s), q = k ? st.get(k) : st.getAll(); q.onsuccess = () => r(q.result); });
  const ms = await get('meals'), s = await get('kv', 'state');
  for (const [i, m] of ms.entries()) if (!m.photo) { m.photo = true; for (const t of ['', '-liten']) { const f = await (await root.getFileHandle(`${names[i % names.length]}${t}.jpg`)).getFile(), w = await (await root.getFileHandle(`${m.id}${t}.jpg`, { create: true })).createWritable(); await w.write(f); await w.close(); } }
  for (const m of ms) { const d = Math.floor((m.t - 144e5) / 864e5) * 864e5; s.done[d] = true; s.checks.can[d] = 1; }
  const t = o.transaction(['meals', 'kv'], 'readwrite'); for (const m of ms) t.objectStore('meals').put(m); t.objectStore('kv').put(s, 'state'); await new Promise((r) => { t.oncomplete = r; }); o.close();
};
const run = async (w, h, font) => {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, acceptDownloads: true }), p = await ctx.newPage(), name = `${w}-${font}`;
  const ok = (n, v, info = '') => { if (!v) { bad++; console.log('FEIL', name, n, info); } };
  p.on('pageerror', (e) => ok('kode', false, e.stack));
  const look = async (n, ms = 900) => { await p.waitForTimeout(ms); const e = await p.evaluate('layoutErrors()'); ok(`${n}: tekst`, !e.length, e.slice(0, 4).join('\n')); await p.screenshot({ path: `${out}/${name}-${n}.png` }); };
  const poster = async (n) => { await p.waitForSelector('.poster.in1', { timeout: 20000 }); await look(n); const [d] = await Promise.all([p.waitForEvent('download'), p.click('[data-act=postershare]')]); await d.saveAs(`${out}/${name}-${n}.jpg`); ok('filnavn', /^snapmat-\d{4}-\d\d\.jpg$/.test(d.suggestedFilename())); };
  await p.goto(url); await p.waitForSelector('.view.full'); await p.evaluate(js); await p.evaluate(`seed(${font})`); await p.reload(); await p.waitForSelector('.day.on'); await p.evaluate(js);
  await p.click('[data-tab=hist]'); await p.waitForTimeout(500); await p.click('[data-act=poster]'); ok('sier fra uten bilder', await p.waitForSelector('text=minst ett bilde', { timeout: 3000 }).catch(() => null));
  await p.click('[data-tab=dag]'); await p.setInputFiles('#lib', files); await p.waitForSelector(`text=${files.length} bilder lagret`);
  await p.click('[data-tab=hist]'); await p.waitForTimeout(500); await p.click('[data-act=poster]'); await poster('faa'); await p.click('[data-act=closefull]');
  await p.evaluate(fill); await p.reload(); await p.waitForSelector('.day.on'); await p.evaluate(js); await p.click('[data-tab=hist]'); await look('historikk'); await p.click('[data-act=poster]'); const t = Date.now(); await poster('mange'); console.log('plakat laget på', Date.now() - t - 900, 'ms');
  await p.click('[data-act=posterprev]'); await p.waitForTimeout(200); await p.waitForSelector('.poster.in1', { timeout: 20000 }); await look('forrige'); await p.click('[data-act=closefull]');
  await p.click('[data-tab=uke]'); await p.waitForTimeout(500); const duel = async (n) => { await p.evaluate(() => { const v = [...document.querySelectorAll('.view')].pop(); v.scrollTo(0, v.scrollTop + v.querySelector('.duel, .uke').closest('.band').getBoundingClientRect().top - 120); }); await look(n, 1700); };
  await duel('duell'); ok('to ukers duell', await p.locator('.view .duel').count() >= 2); await p.evaluate(() => document.querySelector('.view').scrollTo(0, 0)); await p.locator('[data-sel="2"]').first().click(); await p.waitForTimeout(900); await duel('duell-dag'); await p.locator('.orb [data-act=older]').click(); await p.waitForTimeout(900); await duel('duell-forrige');
  await ctx.close();
};
await Promise.all([[402, 874, 0], [360, 700, 4], [440, 894, 8]].map((x) => run(...x))).catch((e) => { bad++; console.log('STOPP', e.message.slice(0, 700)); });
console.log('plakat og duell, feil:', bad); await b.close(); await srv.close(); process.exit(bad ? 1 : 0);
