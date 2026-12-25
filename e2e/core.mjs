// Kjører lagring, bilder, PDF og backup i en ekte nettleser. Bruk: node e2e/core.mjs
import { createServer } from 'vite';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const srv = await createServer({ server: { port: 5199 }, logLevel: 'error' }); await srv.listen();
const b = await pw[process.env.BROWSER ?? 'chromium'].launch(), p = await (await b.newContext()).newPage(), errs = [];
p.on('pageerror', (e) => errs.push(e.message)); await p.goto('http://localhost:5199/Snapmat/e2e/core.html'); await p.waitForFunction('window.ready');
const r = await p.evaluate(async () => {
  const { db, ph, pdf, bk, st } = window, ok = {}, state = st.freshState(), t0 = Date.UTC(2027, 0, 11, 12), meals = [];
  for (let i = 0; i < 130; i++) {
    const c = document.createElement('canvas'); c.width = 1920; c.height = 1440; const g = c.getContext('2d'); g.fillStyle = `hsl(${i * 9} 80% 50%)`; g.fillRect(0, 0, 1920, 1440); g.fillStyle = '#fff'; g.font = '400px sans-serif'; g.fillText(i, 300, 900);
    const m = { id: `M${String(i + 1).padStart(4, '0')}`, t: t0 + i * 6 * 36e5, kind: 'Lunsj', note: i % 3 ? 'Brød med æøå – og “saus” 🍕' : '', photo: i % 5 !== 0, updated: 1 };
    if (m.photo && i < 12) await ph.savePhoto(m.id, c, 1920, 1440); meals.push(m);
  }
  await db.commit(state, meals); const l = await db.load(); ok.lagret = l.meals.length === 130 && !l.fresh;
  const f = await ph.getPhoto('M0002'), s = await ph.getPhoto('M0002', true); ok.kB = [f.size >> 10, s.size >> 10]; ok.mangler = (await ph.getPhoto('M9999')) === null;
  const a = performance.now(), d = await pdf.makePdf({ state, meals: meals.slice(0, 14), exportId: 'E0001', empty: [t0 - t0 % 864e5] }); ok.pdfMs = Math.round(performance.now() - a); ok.pdf = [...new Uint8Array(await d.arrayBuffer())];
  ok.maaneder = bk.months(state, meals); const z = await bk.makeBackup(state, meals, '2027-01', 5); ok.zipMB = z.size / 1e6;
  await db.wipe(); await ph.wipePhotos(); const e = await db.load(); ok.tom = e.meals.length === 0 && e.fresh && (await ph.getPhoto('M0002')) === null;
  const back = await bk.readBackup([z], [], false); ok.tilbake = back.meals.length === ok.maaneder.find((x) => x.id === '2027-01').n && !!back.state && (await ph.getPhoto('M0002')).size === f.size;
  ok.igjen = (await bk.readBackup([z], back.meals, true)).skipped === back.meals.length;
  try { await bk.readBackup([new File(['x'], 'feil.zip')], [], false); } catch (x) { ok.feil = x.message; }
  await ph.sweep(new Set(['M0002']), 0); ok.sweep = (await ph.getPhoto('M0003')) === null && !!(await ph.getPhoto('M0002'));
  return ok;
});
writeFileSync('/tmp/snapmat-test.pdf', Buffer.from(r.pdf)); delete r.pdf; console.log(r, errs); await b.close(); await srv.close();
