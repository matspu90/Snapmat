import { type DBSchema, type IDBPDatabase, openDB } from 'idb';
import type { AppState, Meal } from './types';
import { upgrade } from './state';

interface Schema extends DBSchema {
  meals: { key: string; value: Meal };
  kv: { key: string; value: AppState };
}

let conn: Promise<IDBPDatabase<Schema>> | undefined;
const db = () => (conn ??= openDB<Schema>('snapmat', 1, {
  upgrade(d) { d.createObjectStore('meals', { keyPath: 'id' }); d.createObjectStore('kv'); },
  terminated() { conn = undefined; },
}).catch((e) => { conn = undefined; throw e; }));

// iOS kan lukke databasen mens appen ligger i bakgrunnen. Ett nytt forsøk med ny tilkobling løser det.
const run = async <T>(f: (d: IDBPDatabase<Schema>) => Promise<T>): Promise<T> => {
  try { return await f(await db()); } catch (e) {
    if (e instanceof DOMException && ['InvalidStateError', 'UnknownError', 'AbortError'].includes(e.name)) { conn = undefined; return f(await db()); }
    throw e;
  }
};

export const load = () => run(async (d) => {
  const [meals, raw] = await Promise.all([d.getAll('meals'), d.get('kv', 'state')]);
  return { meals: meals.sort((a, b) => a.t - b.t), state: upgrade(raw), fresh: !raw };
});

/** Måltider og tilstand skrives i samme transaksjon, så en avbrutt lagring aldri blir halv. */
export const commit = (state: AppState, put: Meal[] = [], del: string[] = []) => run(async (d) => {
  const tx = d.transaction(['meals', 'kv'], 'readwrite', { durability: 'strict' });
  const ms = tx.objectStore('meals');
  await Promise.all([...put.map((m) => ms.put(m)), ...del.map((id) => ms.delete(id)), tx.objectStore('kv').put(state, 'state'), tx.done]);
});

export const wipe = () => run(async (d) => {
  const tx = d.transaction(['meals', 'kv'], 'readwrite');
  await Promise.all([tx.objectStore('meals').clear(), tx.objectStore('kv').clear(), tx.done]);
});
