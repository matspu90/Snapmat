// Bildene ligger som egne filer i nettleserens private filområde (OPFS). IndexedDB unngås for bilder,
// fordi en åpen WebKit-feil kan forveksle binærdata der (bugs.webkit.org 282093).
import { foodColors } from './foodcolor';

const LONG = 1600, THUMB = 400;
const DIR = 'snapmat-bilder';

const dir = async () => (await navigator.storage.getDirectory()).getDirectoryHandle(DIR, { create: true });
const fileName = (id: string, thumb: boolean) => `${id}${thumb ? '-liten' : ''}.jpg`;

const write = async (name: string, blob: Blob) => {
  const h = await (await dir()).getFileHandle(name, { create: true });
  const w = await h.createWritable();
  await w.write(blob);
  await w.close();
  if ((await h.getFile()).size !== blob.size) throw new Error('Bildet ble ikke lagret riktig');
};

type Source = CanvasImageSource & { width: number; height: number };
export const toJpeg = (src: CanvasImageSource, w: number, h: number, long: number, q: number): Promise<Blob> => {
  const k = Math.min(1, long / Math.max(w, h)), c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => { c.width = c.height = 0; if (b) ok(b); else no(new Error('Bildet kunne ikke lages')); }, 'image/jpeg', q));
};

/** Leser også HEIC på iPhone, og snur bildet etter EXIF. */
export const decode = async (file: Blob): Promise<HTMLImageElement> => {
  const url = URL.createObjectURL(file), img = new Image();
  img.src = url;
  try { await img.decode(); return img; } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
};

export const savePhoto = async (id: string, src: Source, w: number, h: number): Promise<Blob> => {
  const big = await toJpeg(src, w, h, LONG, 0.82), small = await toJpeg(src, w, h, THUMB, 0.75);
  await write(fileName(id, false), big);
  await write(fileName(id, true), small);
  return small;
};
export const putRaw = (id: string, thumb: boolean, blob: Blob) => write(fileName(id, thumb), blob);
export const getPhoto = async (id: string, thumb = false): Promise<File | null> => {
  try { return await (await (await dir()).getFileHandle(fileName(id, thumb))).getFile(); } catch (e) {
    if (e instanceof DOMException && e.name === 'NotFoundError') return null;
    throw e;
  }
};
/** Kopierer begge størrelsene uten å pakke dem på nytt. */
export const copyPhoto = async (from: string, to: string): Promise<boolean> => {
  const [big, small] = await Promise.all([getPhoto(from), getPhoto(from, true)]);
  if (!big || !small) return false;
  await putRaw(to, false, big); await putRaw(to, true, small);
  return true;
};
/** Hovedfargene i bildet, lest fra miniatyren. */
export const readColors = async (id: string): Promise<string[]> => {
  const f = (await getPhoto(id, true)) ?? (await getPhoto(id));
  if (!f) return [];
  const b = await createImageBitmap(f), n = 40, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true })!, k = Math.min(b.width, b.height) * 0.72;
  c.width = c.height = n;
  x.drawImage(b, (b.width - k) / 2, (b.height - k) / 2, k, k, 0, 0, n, n); b.close();
  return foodColors(x.getImageData(0, 0, n, n).data, n);
};
export const deletePhoto = async (id: string) => {
  const d = await dir();
  for (const t of [false, true]) await d.removeEntry(fileName(id, t)).catch((e) => { if (e.name !== 'NotFoundError') throw e; });
};
/** Fjerner filer som ikke hører til et måltid. Ferske filer får ligge, så «Angre» og en lagring som pågår er trygge. */
export const sweep = async (known: Set<string>, age = 864e5) => {
  const d = await dir();
  for await (const [name, h] of (d as unknown as { entries(): AsyncIterable<[string, FileSystemFileHandle]> }).entries()) {
    if (known.has(name.replace(/(-liten)?\.jpg$/, '')) || Date.now() - (await h.getFile()).lastModified < age) continue;
    await d.removeEntry(name).catch(() => {});
  }
};
export const wipePhotos = async () => {
  await (await navigator.storage.getDirectory()).removeEntry(DIR, { recursive: true }).catch((e) => { if (e.name !== 'NotFoundError') throw e; });
};

// Miniatyrer som objekt-URL-er. De eldste frigis, så lang rulling i historikken ikke fyller minnet.
const cache = new Map<string, Promise<string>>(), MAX = 240;
export const thumbUrl = (id: string): Promise<string> => {
  let p = cache.get(id);
  if (p) { cache.delete(id); cache.set(id, p); return p; }
  p = getPhoto(id, true).then(async (f) => f ?? (await getPhoto(id))).then((f) => (f ? URL.createObjectURL(f) : ''));
  cache.set(id, p);
  p.catch(() => cache.delete(id));
  if (cache.size > MAX) { const [old, q] = cache.entries().next().value!; cache.delete(old); void q.then((u) => u && URL.revokeObjectURL(u), () => {}); }
  return p;
};
export const primeThumb = (id: string, blob: Blob) => { cache.set(id, Promise.resolve(URL.createObjectURL(blob))); };
export const dropThumb = (id: string) => { void cache.get(id)?.then((u) => u && URL.revokeObjectURL(u), () => {}); cache.delete(id); };

/** Opptakstid fra EXIF som veggklokke, ellers null. Leser bare starten av fila. */
export const exifTime = async (file: Blob): Promise<number | null> => {
  const s = new TextDecoder('latin1').decode(await file.slice(0, 256 * 1024).arrayBuffer());
  const at = s.search(/Exif|ftyp/);
  if (at < 0) return null;
  const all = [...s.matchAll(/((?:19|20)\d\d):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)\0/g)].map((m) => Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!, +m[6]!)).filter((t) => !Number.isNaN(t));
  // Endringsdato kan være nyere enn opptaket, så den eldste gjelder.
  return all.length ? Math.min(...all) : null;
};
