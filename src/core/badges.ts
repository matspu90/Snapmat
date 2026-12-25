// Samlemerker for vaner. Vekt og kalorier gir aldri merker, så det lønner seg ikke å spise for lite.
import type { AppState, Meal, Rule } from './types';
import { DAY, WEEK, dayOf, monOf } from './time';
import { ruleState } from './week';

export interface BadgeDef { id: string; n: number; t: string; rule?: true }
export const BADGES: BadgeDef[] = [
  { id: 'can7', n: 7, t: 'dager uten brus', rule: true }, { id: 'candy7', n: 7, t: 'dager uten godteri', rule: true }, { id: 'done7', n: 7, t: 'ferdige dager på rad' }, { id: 'dinner10', n: 10, t: 'ulike middager' },
  { id: 'green5', n: 5, t: 'grønne dager på en uke' }, { id: 'fish2', n: 2, t: 'fiskedager på en uke' }, { id: 'photo50', n: 50, t: 'matbilder' }, { id: 'weigh4', n: 4, t: 'uker på vekta' },
  { id: 'can30', n: 30, t: 'dager uten brus', rule: true }, { id: 'candy30', n: 30, t: 'dager uten godteri', rule: true }, { id: 'done30', n: 30, t: 'ferdige dager' }, { id: 'photo250', n: 250, t: 'matbilder' },
];

/** Lengste rekke. Ubesvarte dager bryter ikke, men teller heller ikke, som på Mål. */
const run = (s: AppState, k: Rule, today: number) => { let n = 0, best = 0; for (let d = s.rulesStart; d <= today; d += DAY) { const r = ruleState(s, k, d); if (r < 0) n = 0; else if (r > 0) best = Math.max(best, ++n); } return best; };
const inRow = (days: number[], step: number) => { let n = 0, best = 0, last = NaN; for (const d of [...new Set(days)].sort((a, b) => a - b)) { n = d - last === step ? n + 1 : 1; last = d; best = Math.max(best, n); } return best; };
const bestWeek = (meals: Meal[], tags: string[]) => { const w = new Map<number, Set<number>>(); for (const m of meals) if (m.tags?.some((t) => tags.includes(t))) { const d = dayOf(m.t), k = monOf(d); (w.get(k) ?? w.set(k, new Set()).get(k)!).add(d); } return Math.max(0, ...[...w.values()].map((x) => x.size)); };

export const badgeCounts = (s: AppState, meals: Meal[], all: Map<number, Meal[]>, today: number): Record<string, number> => {
  const done = [...all].filter(([d, ms]) => ms.length && s.done[d] && d <= today).map(([d]) => d), photos = meals.filter((m) => m.photo && !m.same).length, can = run(s, 'can', today), candy = run(s, 'candy', today);
  return {
    can7: can, can30: can, candy7: candy, candy30: candy, done7: inRow(done, DAY), done30: done.length, photo50: photos, photo250: photos,
    dinner10: new Set(meals.filter((m) => m.kind === 'Middag' && !m.wholeDay && m.title).map((m) => m.title!.trim().toLowerCase())).size,
    green5: bestWeek(meals, ['grønnsaker', 'frukt', 'belgvekster']), fish2: bestWeek(meals, ['fisk']), weigh4: inRow(s.weights.map((w) => monOf(dayOf(w.t + 12 * 36e5))), WEEK),
  };
};
/** Merker for regler er borte mens avkryssingen er skjult, unntatt de som alt er vunnet. */
export const shownBadges = (s: AppState): BadgeDef[] => BADGES.filter((b) => !b.rule || s.showChecks || s.badges[b.id]);
/** Merker som er klare nå, men ikke gitt før. Et merke mistes aldri. */
export const newBadges = (s: AppState, counts: Record<string, number>): BadgeDef[] => shownBadges(s).filter((b) => !s.badges[b.id] && (counts[b.id] ?? 0) >= b.n);
