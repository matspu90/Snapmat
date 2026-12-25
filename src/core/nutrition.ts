import type { Body, Meal, Nut, ProgramId, Weighing } from './types';
import { DAY, WEEK, monOf } from './time';

export interface Program { id: ProgramId; n: string; t: string; kcal: number; max: number; pro: number }
// kcal: andel av behovet. max: største underskudd per dag. pro: gram per kilo. Fett er 30 % av kaloriene, karbo er resten.
export const PROGRAMS: Program[] = [
  { id: 'lyn', n: 'Lett og rask', t: 'Raskt ned i vekt', kcal: -0.25, max: 750, pro: 1.6 },
  { id: 'ripped', n: 'Get ripped', t: 'Ned i vekt, behold musklene', kcal: -0.15, max: 500, pro: 2 },
  { id: 'strand', n: 'Strandklar', t: 'Rolig ned, mest mat', kcal: -0.1, max: 300, pro: 1.6 },
  { id: 'body', n: 'Bodybuilding', t: 'Bygg muskler, litt opp i vekt', kcal: 0.1, max: 0, pro: 1.8 },
  { id: 'viking', n: 'Vikingen', t: 'Hold vekta, bli sterkere', kcal: 0, max: 0, pro: 1.8 },
  { id: 'hverdag', n: 'Hverdagshelten', t: 'Hold vekta, spis jevnt', kcal: 0, max: 0, pro: 1.2 },
];
export const program = (id: ProgramId): Program => PROGRAMS.find((p) => p.id === id)!;
export const ACTS = [[1.4, 'Lite'], [1.6, 'Middels'], [1.8, 'Mye']] as const;
export const SEX = [[5, 'Mann'], [-161, 'Kvinne'], [-78, 'Ikke oppgitt']] as const;

export interface Person extends Body { weight: number; goal: number }
export interface Target { kcal: number; pro: number; fett: number; karbo: number; tdee: number; perWeek: number; weeks: number; stop: string }

const r5 = (x: number) => Math.round(x / 5) * 5;
export const floorKcal = (b: Pick<Body, 'sex'>) => (b.sex === -161 ? 1200 : 1500);

/** Mifflin-St Jeor ganger aktivitet. Aldri under 1500 kcal, eller 1200 for kvinner. */
export const target = (b: Person, p: Program, adjust = 0): Target => {
  const h2 = (b.height / 100) ** 2, bmi = b.weight / h2, down = p.kcal < 0;
  const tdee = (10 * b.weight + 6.25 * b.height - 5 * b.age + b.sex) * b.act;
  const stop = !down ? '' : b.preg ? 'Ikke når du er gravid eller ammer' : b.age < 18 ? 'Ikke for deg under 18 år'
    : bmi < 20 || b.goal / h2 < 18.5 ? 'Målvekta er for lav til dette' : b.goal >= b.weight ? 'Målvekta må være lavere enn vekta' : '';
  const raw = (down ? tdee - Math.min(p.max, -p.kcal * tdee) : tdee * (1 + p.kcal)) * (1 + adjust);
  const kcal = Math.round(Math.max(raw, floorKcal(b)) / 10) * 10;
  const pro = r5(Math.min(b.weight, 25 * h2) * p.pro), fett = r5((kcal * 0.3) / 9), karbo = r5((kcal - pro * 4 - fett * 9) / 4);
  // Planlagt fart følger programmet, ikke justeringen: justeringen finnes fordi behovet var feil anslått.
  const plan = Math.max(down ? tdee - Math.min(p.max, -p.kcal * tdee) : tdee * (1 + p.kcal), floorKcal(b));
  const perWeek = ((tdee - plan) * 7) / 7700;
  return { kcal, pro, fett, karbo, tdee: Math.round(tdee / 10) * 10, perWeek, weeks: down && !stop && perWeek > 0.05 ? Math.ceil((b.weight - b.goal) / perWeek) : 0, stop };
};

export const ZONE_KCAL = 0.1, ZONE_MACRO = 0.2, MIN_DAYS = 5;

export interface Sum { v: Nut; wait: number; n: number }
export const sumNut = (ms: Meal[]): Sum => ms.reduce<Sum>((a, m) => {
  if (m.nut) m.nut.forEach((x, i) => { a.v[i]! += x; }); else a.wait++;
  return a;
}, { v: [0, 0, 0, 0], wait: 0, n: ms.length });

/** Stemmer gram og kalorier omtrent? Alkohol kan gi avvik, derfor bare et merke. */
export const consistent = ([kcal, p, f, c]: Nut): boolean => kcal < 50 || Math.abs(4 * p + 9 * f + 4 * c - kcal) <= kcal * 0.2;

// Vekt. Enkeltveiinger svinger med vann og mat, så bare ukesnittet (mandag til søndag) vurderes.
export interface WeekWeight { mon: number; t: number; kg: number; n: number }
export const weekly = (ws: Weighing[]): WeekWeight[] => {
  const m = new Map<number, WeekWeight>();
  for (const w of ws) {
    const mon = monOf(w.t), o = m.get(mon) ?? { mon, t: 0, kg: 0, n: 0 };
    o.t += w.t; o.kg += w.kg; o.n++; m.set(mon, o);
  }
  return [...m.values()].map((o) => ({ ...o, t: o.t / o.n, kg: o.kg / o.n }));
};
/** Hele uker på rad som kan vurderes, til og med uka til `at`. Første uke teller ikke, fordi mye kan være væske. */
export const okWeeks = (ws: Weighing[], start: number, at: number, foodDays: (mon: number) => number): WeekWeight[] => {
  const ok = new Map(weekly(ws).filter((w) => w.mon > monOf(start) && w.n >= 2 && foodDays(w.mon) >= MIN_DAYS).map((w) => [w.mon, w]));
  const r: WeekWeight[] = [];
  for (let k = monOf(at), w = ok.get(k); w; k -= WEEK, w = ok.get(k)) r.unshift(w);
  return r;
};
/** 5 % færre eller flere kalorier når farten avviker mer enn 0,25 kg i uka over fire uker. `want` er kilo per uke, minus er ned. */
export const suggest = (weeks: WeekWeight[], want: number): { pace: number; adj: number } | null => {
  if (weeks.length < 4) return null;
  const a = weeks.slice(-4), my = a.reduce((p, c) => p + c.kg, 0) / 4;
  const pace = a.reduce((p, c, i) => p + (i - 1.5) * (c.kg - my), 0) / 5, off = pace - want;
  return { pace, adj: off > 0.25 ? -0.05 : off < -0.25 ? 0.05 : 0 };
};
/** Går ned mer enn 1 kg i uka to uker på rad, etter den første uka. */
export const tooFast = (ws: Weighing[], start: number, at: number): boolean => {
  const by = new Map(weekly(ws).map((w) => [w.mon, w.kg])), m = monOf(at);
  const [a, b, c] = [by.get(m - 2 * WEEK), by.get(m - WEEK), by.get(m)];
  return m - 2 * WEEK > monOf(start) && a !== undefined && b !== undefined && c !== undefined && a - b > 1 && b - c > 1;
};
export const logWeight = (ws: Weighing[], t: number, kg: number): Weighing[] =>
  [...ws.filter((w) => w.t !== t), { t, kg: Math.round(kg * 10) / 10 }].sort((a, b) => a.t - b.t);
export const daysOfWeek = (mon: number): number[] => Array.from({ length: 7 }, (_, i) => mon + i * DAY);
