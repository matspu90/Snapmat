import type { AppState, Meal, Nut, Rule } from './types';
import { DAY, dayOf } from './time';
import { MIN_DAYS, type Sum, daysOfWeek, sumNut } from './nutrition';

export const RULES: Record<Rule, string> = { candy: 'Ikke godteri og chips', can: 'Ikke brus med sukker', bolt: 'Energidrikk bare ved trening' };
export const RULE_KEYS = Object.keys(RULES) as Rule[];
/** Reglene som gjelder nå. Ingen når avkryssingen er skjult, så skjulte dager verken holder eller bryter noe. */
export const rulesOn = (s: AppState): Rule[] => (s.showChecks ? RULE_KEYS.filter((k) => s.rules[k]) : []);
export type Grade = 'A' | 'B' | 'C' | 'D' | 'E' | '';

export const byDay = (meals: Meal[]): Map<number, Meal[]> => {
  const m = new Map<number, Meal[]>();
  for (const x of meals) { const d = dayOf(x.t), a = m.get(d); if (a) a.push(x); else m.set(d, [x]); }
  return m;
};

/** 1 holdt, -1 brutt, 0 ikke svart. */
export const ruleState = (s: AppState, k: Rule, day: number): -1 | 0 | 1 => { const v = s.checks[k][day]; return !v ? 0 : v < 0 ? -1 : 1; };
export const streak = (s: AppState, k: Rule, to: number): number => {
  let n = 0;
  for (let d = to; d >= s.rulesStart; d -= DAY) { const r = ruleState(s, k, d); if (r < 0) break; if (r > 0) n++; }
  return n;
};

/** Dagen er over, uten mat og ikke hoppet over. */
export const isWorn = (s: AppState, meals: Map<number, Meal[]>, day: number, today: number): boolean => day < today && day >= s.firstUse && !s.skipped[day] && !meals.get(day)?.length;

export interface DayInfo extends Sum { day: number; full: boolean }
export interface WeekInfo {
  mon: number; days: DayInfo[]; full: DayInfo[]; avg: Nut; n: number; done: number; broken: number; answered: number; elapsed: number;
  grades: [Grade, Grade, Grade]; less: Meal[]; fromText: number;
}
const FROM_LOST: Grade[] = ['A', 'A', 'B', 'C', 'D'];
const RULE_LOST: Grade[] = ['A', 'B', 'C', 'D'];
export const foodGrade = (score: number): Grade => (score >= 1.6 ? 'A' : score >= 1.3 ? 'B' : score >= 1 ? 'C' : score >= 0.7 ? 'D' : 'E');

export const weekInfo = (s: AppState, meals: Map<number, Meal[]>, mon: number, today: number): WeekInfo => {
  const days = daysOfWeek(mon).map((day): DayInfo => { const x = sumNut(meals.get(day) ?? []); return { ...x, day, full: x.n > 0 && !x.wait && !!s.done[day] }; });
  const full = days.filter((d) => d.full);
  const avg = [0, 1, 2, 3].map((k) => full.reduce((a, d) => a + d.v[k]!, 0) / (full.length || 1)) as Nut;
  // Dager før appen ble tatt i bruk er ikke glemt, så de teller ikke.
  const past = days.filter((d) => d.n || d.day >= s.firstUse).filter((d) => d.day < today || (d.day === today && s.done[d.day]));
  const done = past.filter((d) => s.done[d.day] && d.n).length;
  let broken = 0, answered = 0;
  const on = rulesOn(s);
  for (const d of days) {
    if (d.day > today || d.day < s.rulesStart || !on.length) continue;
    const r = on.map((k) => ruleState(s, k, d.day));
    if (r.includes(-1)) { broken++; answered++; } else if (!r.includes(0)) answered++;
  }
  const rated = full.flatMap((d) => meals.get(d.day) ?? []).filter((m) => m.level !== undefined);
  const score = rated.reduce((a, m) => a + m.level!, 0) / (rated.length || 1);
  return {
    mon, days, full, avg, done, broken, answered, elapsed: past.length, n: days.reduce((a, d) => a + d.n, 0),
    fromText: full.filter((d) => meals.get(d.day)?.some((m) => m.wholeDay)).length,
    less: days.flatMap((d) => meals.get(d.day) ?? []).filter((m) => m.level === 0),
    grades: [
      past.length >= MIN_DAYS ? FROM_LOST[past.length - done] ?? 'E' : '',
      answered >= MIN_DAYS ? RULE_LOST[broken] ?? 'E' : '',
      full.length >= MIN_DAYS && rated.length ? foodGrade(score) : '',
    ],
  };
};

/** Dager uten mat de siste sju dagene, nyeste først. Dagen i dag maser vi ikke om. */
export const gaps = (s: AppState, meals: Map<number, Meal[]>, today: number): number[] => {
  const r: number[] = [];
  for (let d = today - DAY; d >= Math.max(today - 7 * DAY, s.firstUse); d -= DAY) if (isWorn(s, meals, d, today)) r.push(d);
  return r;
};
