// Ukens duell: samme dager i to uker, opptil tre poeng per dag. Tomme dager gir aldri poeng, så lite logging lønner seg ikke.
import type { AppState, Meal } from './types';
import { DAY, WEEK } from './time';
import { RULE_KEYS, ruleState } from './week';

export interface Round { name: string; a: number; b: number }
export interface Duel { state: 'on' | 'soon' | 'none'; days: number[]; rounds: Round[]; a: number; b: number }

const logged = (s: AppState, ms: Meal[], day: number) => ms.length > 0 && (!!s.done[day] || ms.length >= 3 || ms.some((m) => m.wholeDay));
const goodFood = (ms: Meal[]) => { const r = ms.filter((m) => m.level !== undefined); return r.length === ms.length && r.reduce((a, m) => a + m.level!, 0) / r.length >= 1.3; };

export const duel = (s: AppState, all: Map<number, Meal[]>, mon: number, today: number): Duel => {
  // Bare dager som er over, og bare der appen var i bruk i begge ukene.
  const past = Array.from({ length: 7 }, (_, i) => mon + i * DAY).filter((d) => d < today || (d === today && !!s.done[d]));
  const days = past.filter((d) => d - WEEK >= s.firstUse || all.has(d - WEEK)), on = RULE_KEYS.filter((k) => s.rules[k]);
  const count = (f: (day: number) => boolean) => ({ a: days.filter((d) => f(d)).length, b: days.filter((d) => f(d - WEEK)).length });
  const at = (d: number) => all.get(d) ?? [], rounds: Round[] = [{ name: 'Logging', ...count((d) => logged(s, at(d), d)) }];
  // Regler teller først når de gjaldt i begge ukene, ellers ville forrige uke tapt uten å være med.
  if (on.length && days.length && days[0]! - WEEK >= s.rulesStart) rounds.push({ name: 'Regler', ...count((d) => on.every((k) => ruleState(s, k, d) > 0)) });
  rounds.push({ name: 'Bra mat', ...count((d) => logged(s, at(d), d) && goodFood(at(d))) });
  const sum = (k: 'a' | 'b') => rounds.reduce((n, r) => n + r[k], 0), a = sum('a'), b = sum('b');
  return { state: !days.length ? (past.length ? 'none' : all.size && mon - WEEK >= s.firstUse - 6 * DAY ? 'soon' : 'none') : a + b ? 'on' : 'none', days, rounds, a, b };
};
