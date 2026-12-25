// Skjermen til en stor iPhone: full høyde (956) og den for korte siden iOS gir (894). Sjekker fargen bak klokka og at menyen når bunnen.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const srv = await preview({ preview: { port: 0 } }), url = srv.resolvedUrls.local[0];
const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const out = process.argv[2] ?? '/tmp/full';
mkdirSync(out, { recursive: true });
const js = `${readFileSync('e2e/check.js', 'utf8')};${readFileSync('e2e/pages.js', 'utf8').replace(/^const /gm, 'var ')}`;
let bad = 0;

const lum = (c) => {
  const v = c.match(/[\d.]+/g).slice(0, 3).map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};
const measure = () => {
  const box = (s) => document.querySelector(s).getBoundingClientRect(), bg = (s) => getComputedStyle(document.querySelector(s)).backgroundColor;
  return { cap: bg('#cap'), capH: box('#cap').height, scheme: document.documentElement.style.colorScheme, gap: innerHeight - box('nav').bottom, app: box('#app').height - innerHeight, html: bg('html'), nav: bg('nav') };
};
const pixels = async (s) => {
  const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode();
  const c = document.createElement('canvas'); c.width = i.width; c.height = i.height;
  const x = c.getContext('2d'); x.drawImage(i, 0, 0);
  return [30, 64].map((y) => `rgb(${[...x.getImageData(3, y, 1, 1).data].slice(0, 3).join(', ')})`);
};

const run = async (h, systems) => {
  const ctx = await b.newContext({ viewport: { width: 440, height: h }, screen: { width: 440, height: 956 }, permissions: ['camera'] });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => { bad++; console.log(e.stack); });
  await p.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 62, bottom: 34 } });
  await p.goto(url);
  await p.waitForSelector('.view.full');
  const names = await p.evaluate(`${js};PAGES.map((x) => x[0])`);
  for (const sys of systems) {
    await p.evaluate(`seed(${sys})`);
    await p.reload();
    await p.waitForTimeout(900);
    await p.evaluate(`${js};0`);
    const see = async (n) => {
      await p.waitForTimeout(340);
      const r = await p.evaluate(measure), px = await p.evaluate(pixels, (await p.screenshot({ path: `${out}/${h}-${sys}-${n}.png` })).toString('base64'));
      const L = lum(r.cap), contrast = r.scheme === 'dark' ? 1.05 / (L + 0.05) : (L + 0.05) / 0.05;
      // Måltidsbildet og kameraet har bilde under klokka, og ved rulling er det en feltgrense der.
      if (n === 'maaltid' && r.cap !== await p.evaluate(() => getComputedStyle([...document.querySelectorAll('.sheet .bgr')].pop()).backgroundColor)) { bad++; console.log(h, sys, 'feil farge over måltidet'); }
      const seam = px[0] !== px[1] && !n.startsWith('maaltid') && !n.startsWith('rull');
      if (r.capH !== 62 || r.gap || r.app || r.html !== r.nav || contrast < 4.5 || seam) { bad++; console.log(h, sys, n, JSON.stringify(r), px.join(' | '), contrast.toFixed(1)); }
    };
    for (const [i, n] of names.entries()) {
      const e = await p.evaluate(`goPage(${i})`);
      if (e.length) { bad += e.length; console.log(h, sys, n, e.slice(0, 3)); }
      await see(n);
      if (n !== 'uke' && n !== 'maal') continue;
      for (const y of [260, 700]) {
        await p.evaluate((q) => [...document.querySelectorAll('.view')].pop().scrollTo(0, q), y);
        await see(`rull-${n}${y}`);
      }
    }
  }
  await p.reload();
  await p.click('#camL');
  await p.waitForSelector('.shoot:not([disabled])');
  await p.waitForTimeout(400);
  const cam = await p.evaluate(measure);
  if (cam.cap !== 'rgb(0, 0, 0)' || cam.scheme !== 'dark') { bad++; console.log(h, 'kamera', JSON.stringify(cam)); }
  await p.screenshot({ path: `${out}/${h}-kamera.png` });
  await ctx.close();
};
const pick = process.argv[3]?.split(',').map(Number);
await Promise.all([run(956, pick ?? [0, 5]), run(894, pick ?? [0])]);
console.log('fullskjerm, feil:', bad);
await b.close();
await srv.close();
process.exit(bad ? 1 : 0);
