// Lastes først når brukeren åpner backup.
import { unzipSync, strFromU8, strToU8, zipSync } from 'fflate';
import type { AppState, Meal } from './types';
import { getPhoto, putRaw } from './photos';
import { isoMonth } from './time';
import { upgrade } from './state';

const FORMAT = 'snapmat-backup';
interface Manifest { format: string; v: 1; month: string; made: number; meals: Meal[]; state: AppState }

export interface Month { id: string; n: number; stale: boolean }
export const months = (s: AppState, meals: Meal[]): Month[] => {
  const m = new Map<string, Month>();
  for (const x of meals) {
    const id = isoMonth(x.t), o = m.get(id) ?? { id, n: 0, stale: !s.backups[id] };
    o.n++; if (x.updated > (s.backups[id] ?? 0)) o.stale = true; m.set(id, o);
  }
  return [...m.values()].sort((a, b) => b.id.localeCompare(a.id));
};

/** Én fil per måned. Hver fil har også mål, regler, vekt og avkryssinger for hele appen, så den nyeste alltid gir alt tilbake. */
export const makeBackup = async (state: AppState, meals: Meal[], month: string, made: number): Promise<File> => {
  const ms = meals.filter((m) => isoMonth(m.t) === month), files: Record<string, Uint8Array> = {};
  const man: Manifest = { format: FORMAT, v: 1, month, made, meals: ms, state };
  files['snapmat.json'] = strToU8(JSON.stringify(man));
  for (const m of ms) if (m.photo) for (const small of [false, true]) {
    const f = await getPhoto(m.id, small);
    if (f) files[`bilder/${m.id}${small ? '-liten' : ''}.jpg`] = new Uint8Array(await f.arrayBuffer());
  }
  return new File([zipSync(files, { level: 0 }) as Uint8Array<ArrayBuffer>], `snapmat-${month}.zip`, { type: 'application/zip' });
};

export interface Restored { meals: Meal[]; state: AppState | null; skipped: number; bad: string[] }
/** Fletter inn backup. Et måltid som er endret senere på telefonen enn i fila, beholdes. */
export const readBackup = async (files: File[], current: Meal[], hasData: boolean): Promise<Restored> => {
  const have = new Map(current.map((m) => [m.id, m])), out = new Map<string, Meal>();
  const bad: string[] = [];
  let best: Manifest | null = null, skipped = 0;
  for (const f of files) {
    let z: Record<string, Uint8Array>, man: Manifest;
    try { z = unzipSync(new Uint8Array(await f.arrayBuffer())); man = JSON.parse(strFromU8(z['snapmat.json']!)) as Manifest; } catch { bad.push(f.name); continue; }
    if (man.format !== FORMAT || man.v !== 1 || !Array.isArray(man.meals)) throw new Error(`«${f.name}» er laget av en annen versjon av Snapmat.`);
    if (!best || man.made > best.made) best = man;
    for (const m of man.meals) {
      if (!/^[MD]\d+$/.test(m.id) || typeof m.t !== 'number') continue;
      const old = out.get(m.id) ?? have.get(m.id);
      if (old && old.updated >= m.updated) { skipped++; continue; }
      if (m.photo) for (const small of [false, true]) { const b = z[`bilder/${m.id}${small ? '-liten' : ''}.jpg`]; if (b) await putRaw(m.id, small, new Blob([b as Uint8Array<ArrayBuffer>], { type: 'image/jpeg' })); }
      out.set(m.id, m);
    }
  }
  if (!best) throw new Error(`«${bad[0]}» er ikke en backup fra Snapmat, eller fila er skadet. Åpne den i Filer og prøv igjen.`);
  return { bad, meals: [...out.values()], state: best && !hasData ? upgrade(best.state) : null, skipped };
};
