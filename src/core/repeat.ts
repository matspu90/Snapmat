// Faste måltider og porsjoner.
import type { Meal, Nut, Portion } from './types';
import { DAY, dayOf, kindAt } from './time';

export const PORTIONS: [Portion, string][] = [['S', 'Liten'], ['M', 'Vanlig'], ['L', 'Stor']];
const SIZE: Record<Portion, number> = { S: 0.7, M: 1, L: 1.4 };
/** Regner tall fra én porsjon til en annen. Uten valg regnes den som vanlig. */
export const scale = (n: Nut, from?: Portion, to?: Portion): Nut => { const k = SIZE[to ?? 'M'] / SIZE[from ?? 'M']; return n.map((v) => Math.round(v * k)) as Nut; };
export const setPortion = (m: Meal, p: Portion | undefined, at: number): void => {
  if (m.nut) m.nut = scale(m.nut, m.portion, p);
  if (p) m.portion = p; else delete m.portion;
  m.updated = at;
};

const nameOf = (m: Meal) => (m.title || m.note).trim().toLowerCase();
/** Navngitte måltider fra de siste 60 dagene, de vanligste først. Like navn slås sammen, og det nyeste med bilde brukes. */
export const usual = (meals: Meal[], now: number, max: number, only: (m: Meal) => boolean = () => true): Meal[] => {
  const by = new Map<string, { n: number; m: Meal }>(), from = now - 60 * DAY;
  for (let i = meals.length - 1; i >= 0 && meals[i]!.t > from; i--) {
    const m = meals[i]!, k = nameOf(m);
    if (m.wholeDay || !k || !only(m)) continue;
    const o = by.get(k);
    if (!o) by.set(k, { n: 1, m }); else { o.n++; if (!o.m.photo && m.photo) o.m = m; }
  }
  return [...by.values()].sort((a, b) => b.n - a.n).slice(0, max).map((o) => o.m);
};
/** Måltidet som foreslås akkurat nå: det vanligste til denne tida av døgnet, hvis det ikke alt er logget i dag. */
export const again = (meals: Meal[], now: number): Meal | undefined => {
  const kind = kindAt(now), day = dayOf(now);
  for (let i = meals.length - 1; i >= 0 && meals[i]!.t >= day; i--) { const m = meals[i]!; if (dayOf(m.t) === day && (m.wholeDay || m.kind === kind)) return undefined; }
  return usual(meals, now, 1, (m) => m.kind === kind)[0];
};
/** Nytt måltid likt et tidligere. Tallene følger med når de finnes, og `same` peker alltid på det første. */
export const repeat = (src: Meal, id: string, t: number, kind: Meal['kind'], at: number): Meal => {
  const m: Meal = { id, t, kind, note: src.note, photo: false, same: src.same ?? src.id, updated: at };
  for (const k of ['title', 'nut', 'level', 'tags', 'comment', 'unsure', 'portion', 'colors'] as const) if (src[k] !== undefined) Object.assign(m, { [k]: structuredClone(src[k]) });
  return m;
};
