// Leter etter tekst som ikke får plass, på alle skjermer. node e2e/layout.mjs chromium|webkit bredde høyde skrifter [mappe for bilder]
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { preview } from 'vite';
const [eng, w, h, fo, out] = process.argv.slice(2), srv = await preview({ preview: { port: 0 } }), url = srv.resolvedUrls.local[0], js = readFileSync('e2e/check.js', 'utf8') + ';' + readFileSync('e2e/pages.js', 'utf8').replace(/^const /gm, 'var ') + ';' + readFileSync('e2e/orb.js', 'utf8'); if (out) mkdirSync(out, { recursive: true });
let bad = 0, ev, shot, load, end;
if (eng === 'chromium') {
  const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright'), b = await chromium.launch(), p = await b.newPage({ viewport: { width: +w, height: +h } }); p.on('pageerror', (e) => { bad++; console.log(e.stack); });
  ev = (s) => p.evaluate(s); shot = (f) => p.screenshot({ path: f }); load = () => p.goto(url, { waitUntil: 'load' }); end = () => b.close();
} else {
  // iPhone-bredde i WebKitGTK: siden vises i en ramme, fra samme opphav gjennom en liten mellomtjener.
  const port = 20000 + process.pid % 9000, fr = createServer(async (q, r) => { if (q.url === '/ramme') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(`<body style="margin:0"><iframe src="/Snapmat/" style="border:0;width:${w}px;height:${h}px"></iframe>`); } const x = await fetch(new URL(q.url, url)); r.writeHead(x.status, { 'content-type': x.headers.get('content-type') ?? '' }); r.end(Buffer.from(await x.arrayBuffer())); }).listen(port);
  const env = { ...process.env, no_proxy: '*', NO_PROXY: '*', http_proxy: '', https_proxy: '', HTTPS_PROXY: '', HTTP_PROXY: '' }, d = spawn('/usr/bin/WebKitWebDriver', [`--port=${port + 1}`], { stdio: 'ignore', env }); await new Promise((r) => setTimeout(r, 1200));
  const call = async (m, p, b) => { const r = await fetch(`http://127.0.0.1:${port + 1}${p}`, { method: m, body: b ? JSON.stringify(b) : undefined }), j = await r.json(); if (!r.ok) throw Error(JSON.stringify(j).slice(0, 400)); return j.value; };
  const s = await call('POST', '/session', { capabilities: { alwaysMatch: { 'webkitgtk:browserOptions': { binary: '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', args: ['--automation'] } } } }), S = `/session/${s.sessionId}`; await call('POST', `${S}/window/rect`, { width: 1000, height: 1000 });
  ev = async (code) => { const x = await call('POST', `${S}/execute/async`, { script: 'const cb=arguments[1];Promise.resolve((0,eval)(arguments[0])).then(x=>cb({x:x??null}),e=>cb({e:String(e)}))', args: [code] }); if (x.e) throw Error(x.e); return x.x; };
  load = async () => { await call('POST', `${S}/frame`, { id: null }); await call('POST', `${S}/url`, { url: `http://localhost:${port}/ramme` }); await new Promise((r) => setTimeout(r, 700)); await call('POST', `${S}/frame`, { id: 0 }); };
  shot = async (f) => writeFileSync(f, Buffer.from(await call('GET', `${S}/screenshot`), 'base64')); end = async () => { await call('DELETE', S).catch(() => {}); d.kill(); fr.close(); };
}
try {
  await load(); await new Promise((r) => setTimeout(r, 500));
  for (const f of fo.split(',')) {
    await ev(js + ';0'); await ev(`seed(${f})`); await load(); await new Promise((r) => setTimeout(r, 400)); await ev(js + ';0'); const names = await ev('PAGES.map((x) => x[0])');
    for (const [i, n] of names.entries()) { const e = await ev(`goPage(${i})`); bad += e.length; if (e.length) console.log(`${eng} ${w} skrift ${f} ${n}\n  ${e.slice(0, 5).join('\n  ')}`); if (out) await shot(`${out}/${f}-${String(i).padStart(2, '0')}-${n}.png`); }
  }
  const im = (await ev('!navigator.storage?.getDirectory')) ? ['hoppet over, nettleseren mangler OPFS', true, 2] : await ev('importTest()'); if (!im[1] || im[2] !== 2) bad++; console.log('bildeimport', JSON.stringify(im));
  const orb = await load().then(() => new Promise((r) => setTimeout(r, 500))).then(() => ev(js + ';0')).then(() => ev('orbTest(true)')); bad += orb.length; console.log('kule i Uke', orb.length ? `\n  ${orb.join('\n  ')}` : 'ok'); if (out) await shot(`${out}/kule.png`);
} catch (e) { bad++; console.log('STOPP', e.message.slice(0, 500)); }
console.log(eng, w, fo, 'feil:', bad); await end(); await srv.close(); process.exit(bad ? 1 : 0);
