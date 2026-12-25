import { describe, expect, it } from 'vitest';
import { AnswerError, applyAnswer, parseAnswer } from '../src/core/analysis';
import { PROGRAMS, consistent, logWeight, okWeeks, program, suggest, target, tooFast } from '../src/core/nutrition';
import { freshState, upgrade } from '../src/core/state';
import { DAY, HOUR, WEEK, dayOf, isoMonth, isoWeek, kindAt, monOf } from '../src/core/time';
import type { Meal, Nut } from '../src/core/types';
import { byDay, gaps, streak, weekInfo } from '../src/core/week';

const MON = Date.UTC(2027, 0, 11), base = { height: 182, age: 35, sex: 5, act: 1.6, preg: 0, weight: 85, goal: 78 } as const;
let n = 0;
const meal = (t: number, x: Partial<Meal> = {}): Meal => ({ id: `M${++n}`, t, kind: kindAt(t), note: '', photo: false, updated: 1, ...x });
const fullWeek = (lvl: 0 | 1 | 2 = 2, nut: Nut = [2000, 150, 65, 200]) => Array.from({ length: 7 }, (_, i) => meal(MON + i * DAY + 12 * HOUR, { nut, level: lvl }));

describe('tid', () => {
  it('nattmat hører til dagen før, også over årsskiftet', () => {
    expect(dayOf(Date.UTC(2027, 0, 1, 3, 59))).toBe(Date.UTC(2026, 11, 31));
    expect(dayOf(Date.UTC(2027, 0, 1, 4))).toBe(Date.UTC(2027, 0, 1));
    expect(isoMonth(Date.UTC(2027, 0, 1, 2))).toBe('2026-12');
  });
  it('uker', () => { expect(isoWeek(Date.UTC(2027, 0, 1))).toBe(53); expect(isoWeek(Date.UTC(2027, 0, 4))).toBe(1); expect(monOf(Date.UTC(2027, 0, 17))).toBe(MON); });
  it('måltid etter klokka', () => { expect(['03:00', '07:00', '12:00', '15:00', '18:00', '21:00'].map((h) => kindAt(Date.parse(`2027-01-11T${h}Z`)))).toEqual(['Kvelds', 'Frokost', 'Lunsj', 'Mellommat', 'Middag', 'Kvelds']); });
});

describe('målprogram', () => {
  it('regner eksempelet i planen', () => { expect(target(base, program('ripped'))).toMatchObject({ kcal: 2470, fett: 80, tdee: 2910, stop: '' }); });
  it('går aldri under gulvet, heller ikke etter justering', () => {
    for (const p of PROGRAMS) for (const sex of [5, -161, -78] as const) for (const weight of [45, 60, 85, 140]) for (const age of [18, 50, 80]) for (const adjust of [0, -0.05, -0.2])
      expect(target({ ...base, sex, weight, age, height: 160, goal: 48, act: 1.4 }, p, adjust).kcal).toBeGreaterThanOrEqual(sex === -161 ? 1200 : 1500);
  });
  it('sperrer vektnedgang når det ikke er trygt', () => {
    const p = program('lyn');
    expect(target({ ...base, age: 17 }, p).stop).toMatch(/18/);
    expect(target({ ...base, preg: 1 }, p).stop).toMatch(/gravid/);
    expect(target({ ...base, goal: 60 }, p).stop).toMatch(/for lav/);
    expect(target({ ...base, goal: 90 }, p).stop).toMatch(/lavere/);
    expect(target({ ...base, age: 17 }, program('hverdag')).stop).toBe('');
  });
  it('gram og kalorier må henge sammen', () => { expect(consistent([900, 38, 36, 105])).toBe(true); expect(consistent([900, 10, 10, 10])).toBe(false); });
});

describe('vekt', () => {
  const ws = (f: (w: number) => number, weeks = 6) => Array.from({ length: weeks }, (_, w) => [0, 3].map((d) => ({ t: MON + w * WEEK + d * DAY, kg: f(w) }))).flat();
  it('foreslår først etter fire uker, og første uke teller ikke', () => {
    expect(suggest(okWeeks(ws(() => 90, 4), MON, MON + 3 * WEEK, () => 7), -0.5)).toBeNull();
    expect(suggest(okWeeks(ws(() => 90, 5), MON, MON + 4 * WEEK, () => 7), -0.5)?.adj).toBe(-0.05);
    expect(suggest(okWeeks(ws((w) => 90 - w * 0.5, 5), MON, MON + 4 * WEEK, () => 7), -0.5)?.adj).toBe(0);
    expect(suggest(okWeeks(ws((w) => 90 - w, 5), MON, MON + 4 * WEEK, () => 7), -0.5)?.adj).toBe(0.05);
  });
  it('sier ikke noe når maten mangler', () => { expect(okWeeks(ws(() => 90), MON, MON + 5 * WEEK, () => 4)).toEqual([]); });
  it('varsler når det går for fort', () => { const f = ws((w) => 95 - w * 1.5); expect(tooFast(f, MON, MON + WEEK)).toBe(false); expect(tooFast(f, MON, MON + 3 * WEEK)).toBe(true); });
  it('én veiing per dag', () => { expect(logWeight(logWeight([], MON, 90), MON, 89.44)).toEqual([{ t: MON, kg: 89.4 }]); });
});

describe('ukeskort', () => {
  const s = () => { const x = freshState(); x.firstUse = MON; x.rulesStart = MON; for (let i = 0; i < 7; i++) { x.done[MON + i * DAY] = true; for (const k of ['candy', 'can', 'bolt'] as const) x.checks[k][MON + i * DAY] = 1; } return x; };
  const after = MON + 8 * DAY;
  it('full uke gir A', () => { expect(weekInfo(s(), byDay(fullWeek()), MON, after).grades).toEqual(['A', 'A', 'A']); });
  it('tom dag uten svar er ikke brudd', () => {
    const x = s(); delete x.checks.candy[MON]; const w = weekInfo(x, byDay(fullWeek()), MON, after);
    expect([w.broken, w.answered, w.grades[1]]).toEqual([0, 6, 'A']);
  });
  it('energidrikk på treningsdag er lov, glipp trekker ned', () => {
    const x = s(); x.checks.bolt[MON] = 2; expect(weekInfo(x, byDay(fullWeek()), MON, after).grades[1]).toBe('A');
    x.checks.can[MON] = -1; expect(weekInfo(x, byDay(fullWeek()), MON, after).grades[1]).toBe('B');
  });
  it('for lite data gir ingen karakter', () => { const x = s(); for (let i = 0; i < 3; i++) delete x.done[MON + i * DAY]; expect(weekInfo(x, byDay(fullWeek()), MON, after).grades[2]).toBe(''); });
  it('kalorier påvirker ikke karakteren', () => { expect(weekInfo(s(), byDay(fullWeek(2, [9000, 10, 900, 200])), MON, after).grades[2]).toBe('A'); });
  it('regler før startdatoen teller ikke', () => { const x = s(); x.rulesStart = after; x.checks.candy[MON] = -1; expect(weekInfo(x, byDay(fullWeek()), MON, after).broken).toBe(0); expect(streak(x, 'candy', MON + 6 * DAY)).toBe(0); });
  it('finner tomme dager, men ikke i dag, hoppet over eller før appen ble tatt i bruk', () => {
    const x = s(); x.skipped[MON + 2 * DAY] = true;
    expect(gaps(x, byDay([meal(MON + DAY + 12 * HOUR)]), MON + 4 * DAY)).toEqual([MON + 3 * DAY, MON]);
  });
});

describe('svar fra Claude', () => {
  const item = (id: string, x = {}) => ({ id, title: 'Laks', kcal: 600, protein_g: 40, fat_g: 28, carbs_g: 45, rating: 'more', tags: ['fisk', 'tull'], comment: 'Bra', ...x });
  const ms = () => [meal(MON, { id: 'M0001', exportId: 'E0001' }), meal(MON, { id: 'M0002', exportId: 'E0001' })];
  const ans = (meals: unknown[]) => `Her er svaret {ok}.\n\`\`\`json\n${JSON.stringify({ version: 1, exportId: 'E0001', meals, summary: 'Med } i teksten', nextStep: 'Hvis, så' })}\n\`\`\`\nLykke til!`;
  it('leser hele svaret med tekst rundt, og kan limes inn på nytt', () => {
    const m = ms(), s = freshState(), p = parseAnswer(ans([item('M0001'), item('M0002')]), m);
    applyAnswer(s, m, p, 5); applyAnswer(s, m, p, 6);
    expect(m[0]).toMatchObject({ title: 'Laks', level: 2, tags: ['fisk'], nut: [600, 40, 28, 45] }); expect(s.analyses).toHaveLength(1);
  });
  it('sier fra om manglende, ukjente og ugyldige', () => {
    const p = parseAnswer(ans([item('M0001'), item('M9'), item('M0002', { kcal: '600' })]), ms());
    expect([p.items.length, p.missing, p.unknown, p.bad]).toEqual([1, ['M0002'], ['M9'], ['M0002']]);
  });
  it('forklarer hva som er galt', () => {
    expect(() => parseAnswer('hei', ms())).toThrow(/Fant ikke/); expect(() => parseAnswer('', ms())).toThrow(AnswerError);
    expect(() => parseAnswer(ans([item('M0001')]).slice(0, 200), ms())).toThrow(/kuttet/);
  });
  it('merker tall som ikke henger sammen', () => { expect(parseAnswer(ans([item('M0001', { kcal: 2000 })]), ms()).items[0]!.unsure).toBe(true); });
});

it('eldre lagring får nye felter', () => { const s = upgrade({ weight: 91, checks: { candy: { 1: 1 } } as never }); expect([s.weight, s.camera, s.checks.candy[1], s.checks.can]).toEqual([91, 'live', 1, {}]); });
