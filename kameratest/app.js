'use strict';
const $ = id => document.getElementById(id);
const ms = n => Math.round(n);
const KEY = 'kameratest-log';
const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

let log = [];
try { log = JSON.parse(localStorage.getItem(KEY)) || []; } catch { /* tom logg */ }
const run = (log.at(-1)?.run || 0) + 1;

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(log)); } catch { /* vises uansett på skjermen */ }
  $('out').textContent = report();
}
function add(test, data) {
  const entry = { run, test, ...data };
  log.push(entry);
  save();
  return entry;
}
function report() {
  const head = `Kameratest 1 | ${navigator.userAgent}`;
  return [head, ...log.map(({ run, test, ...d }) =>
    `#${run} ${test}: ` + Object.entries(d).map(([k, v]) => `${k}=${v}`).join(', '))].join('\n');
}
const fail = (test, e) => add(test, { feil: `${e.name}: ${e.message}` });

// --- Lagring: hvert bilde som egen fil i OPFS
const photos = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('kameratest-bilder', { create: true });
async function store(blob) {
  const dir = await photos();
  const name = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`;
  const w = await (await dir.getFileHandle(name, { create: true })).createWritable();
  await w.write(blob);
  await w.close();
  const back = await (await dir.getFileHandle(name)).getFile();
  if (back.size !== blob.size) throw new Error('Filen ble ikke lagret riktig');
}
async function stored() {
  const files = [];
  for await (const h of (await photos()).values()) if (h.kind === 'file') files.push(await h.getFile());
  return files.sort((a, b) => a.name.localeCompare(b.name));
}

async function exifDate(file) {
  const head = new TextDecoder('latin1').decode(await file.slice(0, 262144).arrayBuffer());
  return head.match(/\d{4}:\d\d:\d\d \d\d:\d\d:\d\d/)?.[0] || 'mangler';
}

let shotUrl, lastShot;
function show(blob, entry) {
  URL.revokeObjectURL(shotUrl);
  $('shot').src = shotUrl = URL.createObjectURL(blob);
  $('last').hidden = $('upright').hidden = false;
  lastShot = entry;
}

// --- A: iPhones kamera via filvelger
let tapA = 0;
const PENDING = 'kameratest-a';
$('fileA').addEventListener('click', () => {
  tapA = performance.now();
  try { sessionStorage.setItem(PENDING, '1'); } catch { /* bare for å oppdage omlasting */ }
});
const clearPending = () => { try { sessionStorage.removeItem(PENDING); } catch { /* ok */ } };
$('fileA').addEventListener('cancel', () => { clearPending(); add('A', { avbrutt: 'ja' }); });
$('fileA').addEventListener('change', async e => {
  const back = performance.now();
  const file = e.target.files[0];
  clearPending();
  if (!file) return;
  try {
    await store(file);
    const done = performance.now();
    const entry = add('A', {
      trykk_til_bilde_ms: ms(back - tapA), lagring_ms: ms(done - back), totalt_ms: ms(done - tapA),
      kB: ms(file.size / 1024), type: file.type, bildetid: await exifDate(file),
    });
    show(file, entry);
  } catch (err) { fail('A', err); }
  e.target.value = '';
});

// --- B: kamera i siden
let stream, lastB;
const video = $('video');
function stopB() {
  stream?.getTracks().forEach(t => t.stop());
  stream = null;
  video.srcObject = null;
  $('live').hidden = true;
  $('startB').hidden = false;
}
async function startB(how) {
  if (stream) return;
  const t0 = performance.now();
  $('startB').hidden = true;
  let state = 'ukjent';
  try { state = (await navigator.permissions.query({ name: 'camera' })).state; } catch { /* ikke støttet */ }
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } },
    });
    const t1 = performance.now();
    $('live').hidden = false;
    video.srcObject = stream;
    await video.play();
    await new Promise(r => video.requestVideoFrameCallback ? video.requestVideoFrameCallback(r) : requestAnimationFrame(r));
    const t2 = performance.now();
    lastB = add('B-start', {
      start: how, tilgang_før: state, tilgang_ms: ms(t1 - t0), første_bilde_ms: ms(t2 - t0),
      fra_sidestart_ms: how === 'auto' ? ms(t2) : '-', video: `${video.videoWidth}x${video.videoHeight}`,
    });
    $('ask').hidden = false;
  } catch (err) {
    stopB();
    fail('B-start', err);
  }
}
$('startB').addEventListener('click', () => startB('trykk'));
$('shoot').addEventListener('click', async () => {
  if (!video.videoWidth) return;
  const t0 = performance.now();
  const c = document.createElement('canvas');
  c.width = video.videoWidth;
  c.height = video.videoHeight;
  c.getContext('2d').drawImage(video, 0, 0);
  try {
    const blob = await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('Tomt bilde')), 'image/jpeg', .85));
    await store(blob);
    const entry = add('B-knips', { knips_til_lagret_ms: ms(performance.now() - t0), størrelse: `${c.width}x${c.height}`, kB: ms(blob.size / 1024) });
    show(blob, entry);
  } catch (err) { fail('B-knips', err); }
});
$('ask').addEventListener('click', e => {
  if (!e.target.dataset.asked) return;
  lastB.ios_spurte = e.target.dataset.asked;
  $('ask').hidden = true;
  save();
});
$('upright').addEventListener('click', e => {
  if (!e.target.dataset.upright) return;
  lastShot.riktig_vei = e.target.dataset.upright;
  $('upright').hidden = true;
  save();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) stopB(); });
const AUTO = 'kameratest-auto';
$('auto').addEventListener('change', e => {
  try { localStorage.setItem(AUTO, e.target.checked ? '1' : ''); } catch { /* huskes ikke */ }
});

// --- C: import
$('fileC').addEventListener('change', async e => {
  const files = [...e.target.files];
  try {
    for (const f of files) {
      await store(f);
      add('C', { type: f.type, kB: ms(f.size / 1024), bildetid: await exifDate(f), filtid: new Date(f.lastModified).toISOString() });
    }
  } catch (err) { fail('C', err); }
  e.target.value = '';
});

// --- D: liten PDF, ett JPEG-bilde per side
async function jpeg(file) {
  const url = URL.createObjectURL(file), bmp = new Image(); // <img> tåler også HEIC i Safari
  bmp.src = url;
  await bmp.decode();
  const s = Math.min(1, 1000 / Math.max(bmp.naturalWidth, bmp.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.naturalWidth * s);
  c.height = Math.round(bmp.naturalHeight * s);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  const blob = await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('Tomt bilde')), 'image/jpeg', .8));
  return { w: c.width, h: c.height, data: new Uint8Array(await blob.arrayBuffer()) };
}
function pdf(images) {
  const enc = new TextEncoder(), parts = [], offs = [];
  let len = 0, n = 2;
  const put = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (i, ...body) => { offs[i] = len; put(`${i} 0 obj\n`); body.forEach(put); put('\nendobj\n'); };
  put('%PDF-1.4\n');
  const kids = [];
  obj(1, '<</Type/Catalog/Pages 2 0 R>>');
  for (const { w, h, data } of images) {
    const [page, content, img] = [++n, ++n, ++n];
    const k = Math.min(555 / w, 800 / h), W = (w * k).toFixed(1), H = (h * k).toFixed(1);
    const cmd = `q ${W} 0 0 ${H} 20 20 cm /I Do Q`;
    kids.push(`${page} 0 R`);
    obj(page, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents ${content} 0 R/Resources<</XObject<</I ${img} 0 R>>>>>>`);
    obj(content, `<</Length ${cmd.length}>>stream\n${cmd}\nendstream`);
    obj(img, `<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${data.length}>>stream\n`, data, '\nendstream');
  }
  obj(2, `<</Type/Pages/Kids[${kids.join(' ')}]/Count ${kids.length}>>`);
  const xref = len;
  put(`xref\n0 ${n + 1}\n0000000000 65535 f \n`);
  for (let i = 1; i <= n; i++) put(`${String(offs[i]).padStart(10, '0')} 00000 n \n`);
  put(`trailer<</Size ${n + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`);
  return new File(parts, 'kameratest.pdf', { type: 'application/pdf' });
}
let pdfFile;
$('makePdf').addEventListener('click', async () => {
  $('share').hidden = true;
  try {
    const files = (await stored()).slice(-5);
    if (!files.length) { $('msg').textContent = 'Ta minst ett bilde først.'; return; }
    const t0 = performance.now(), images = [];
    for (const f of files) images.push(await jpeg(f));
    pdfFile = pdf(images);
    const can = !!navigator.canShare?.({ files: [pdfFile] });
    add('D-pdf', { bilder: files.length, tid_ms: ms(performance.now() - t0), kB: ms(pdfFile.size / 1024), kan_deles: can ? 'ja' : 'nei' });
    $('share').hidden = !can;
    $('msg').textContent = '';
  } catch (err) { fail('D-pdf', err); }
});
$('share').addEventListener('click', async () => {
  try { await navigator.share({ files: [pdfFile] }); add('D-del', { resultat: 'delt' }); }
  catch (err) { err.name === 'AbortError' ? add('D-del', { resultat: 'avbrutt' }) : fail('D-del', err); }
});

$('copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(report()); $('msg').textContent = 'Kopiert. Lim det inn i tråden.'; }
  catch { $('msg').textContent = 'Kunne ikke kopiere. Marker teksten under.'; }
});
$('wipe').addEventListener('click', async () => {
  try {
    stopB();
    await (await navigator.storage.getDirectory()).removeEntry('kameratest-bilder', { recursive: true }).catch(e => { if (e.name !== 'NotFoundError') throw e; });
    log = [];
    localStorage.removeItem(KEY);
    $('last').hidden = true;
    $('out').textContent = '';
    $('msg').textContent = 'Testdata er slettet.';
  } catch (err) { fail('slett', err); }
});

// --- Oppstart
(async () => {
  const ready = ms(performance.now());
  $('install').hidden = standalone;
  let auto = false;
  try { auto = localStorage.getItem(AUTO) === '1'; } catch { /* av */ }
  $('auto').checked = auto;
  if (auto) startB('auto');
  const start = add('oppstart', { hjemskjerm: standalone ? 'ja' : 'nei', klar_ms: ready, nett: navigator.onLine ? 'ja' : 'nei' });
  try {
    if (sessionStorage.getItem(PENDING)) { clearPending(); add('A', { feil: 'siden ble lastet på nytt mens kameraet var åpent' }); }
  } catch { /* ok */ }
  try {
    start.varig_lagring = await navigator.storage.persist() ? 'ja' : 'nei';
    start.bilder_fra_før = (await stored()).length;
  } catch (err) { start.lagringsfeil = `${err.name}: ${err.message}`; }
  save();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(err => fail('sw', err));
})();
