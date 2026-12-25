import { describe, expect, it } from 'vitest';
import { AnswerError, applyAnswer, mealFacts, parseAnswer } from '../src/core/analysis';
import { PROGRAMS, consistent, logWeight, okWeeks, program, suggest, target, tooFast } from '../src/core/nutrition';
import { freshState, upgrade } from '../src/core/state';
import { DAY, HOUR, WEEK, dayOf, isoMonth, isoWeek, kindAt, monOf } from '../src/core/time';
import type { Meal, Nut } from '../src/core/types';
import { BADGES, badgeCounts, newBadges } from '../src/core/badges';
import { family, foodColors, shares, stripe } from '../src/core/foodcolor';
import { letterReady } from '../src/core/letter';
import { duel } from '../src/core/duel';
import { mosaic, spread } from '../src/core/mosaic';
import { again, repeat, scale, setPortion, usual } from '../src/core/repeat';
import { reusedIn } from '../src/core/pdf';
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

describe('gjenbruk og porsjon', () => {
  const at = (d: number, h: number) => MON + d * DAY + h * HOUR, oats = (d: number, x: Partial<Meal> = {}) => meal(at(d, 7), { title: 'Havregrøt', nut: [400, 15, 11, 60], level: 2, ...x });
  it('foreslår det vanligste til denne tida, men ikke når måltidet er logget', () => {
    const list = [oats(0), meal(at(0, 18), { title: 'Taco' }), oats(1, { photo: true }), meal(at(2, 7), { title: 'Egg' })];
    expect(again(list, at(3, 8))?.title).toBe('Havregrøt'); expect(again(list, at(3, 8))?.photo).toBe(true); expect(again(list, at(3, 18))?.title).toBe('Taco');
    expect(again([...list, meal(at(3, 7), { note: 'Brød' })], at(3, 8))).toBeUndefined(); expect(again(list, at(3, 12))).toBeUndefined(); expect(again([], at(3, 8))).toBeUndefined();
  });
  it('bare bilder uten navn og hele dager foreslås ikke', () => { expect(usual([meal(at(0, 7), { photo: true }), meal(at(0, 12), { note: 'Alt', wholeDay: true })], at(1, 7), 3)).toEqual([]); });
  it('kopien har tall, peker på det første og deler ingenting med det', () => {
    const a = oats(0, { tags: ['fullkorn'], exportId: 'E1' }), b = repeat(a, 'Mb', at(1, 7), 'Frokost', 9), c = repeat(b, 'Mc', at(2, 7), 'Frokost', 9);
    expect(b).toMatchObject({ nut: [400, 15, 11, 60], same: a.id, photo: false }); expect(b.exportId).toBeUndefined(); expect(c.same).toBe(a.id);
    b.tags!.push('x'); expect(a.tags).toEqual(['fullkorn']);
  });
  it('porsjonen regner om tallene og kan angres', () => {
    const m = oats(0); setPortion(m, 'L', 2); expect(m.nut).toEqual([560, 21, 15, 84]); setPortion(m, undefined, 3); expect(m.nut![0]).toBe(400); expect(m.portion).toBeUndefined();
    expect(scale([100, 10, 10, 10], 'L', 'L')).toEqual([100, 10, 10, 10]);
  });
  it('svaret passer porsjonen også når den er endret etter sending, og går til kopier som venter', () => {
    const s = freshState(), a = meal(at(0, 7), { note: 'grøt', portion: 'L' }), b = meal(at(1, 7), { note: 'grøt', same: a.id }), known = meal(at(0, 12), { portion: 'S', sentAs: 'S' });
    const it2 = (id: string) => ({ id, title: 'Havregrøt', kcal: 400, protein_g: 15, fat_g: 11, carbs_g: 60, rating: 'more', tags: [], comment: '' }), all = [a, known, b];
    const ch = applyAnswer(s, all, parseAnswer(JSON.stringify({ version: 1, exportId: 'E1', meals: [it2(a.id), it2(known.id)], summary: '', nextStep: '' }), all), 5);
    expect(a.nut![0]).toBe(560); expect(known.nut![0]).toBe(400); expect(b.nut![0]).toBe(400); expect(b.title).toBe('Havregrøt'); expect(ch).toHaveLength(3);
  });
  it('eksporten viser porsjon og gjenbruk, og lister bare gjenbrukte med tall i perioden', () => {
    const a = oats(0), b = { ...repeat(a, 'Mb', at(1, 7), 'Frokost', 9), portion: 'L' as const }, w = meal(at(0, 12)), w2 = meal(at(2, 12)), late = repeat(a, 'Md', at(5, 7), 'Frokost', 9);
    expect(mealFacts(b, a)).toBe(`Porsjon: stor. Samme som ${a.id} (11. januar)`); expect(mealFacts(w)).toBe(''); expect(reusedIn([w, w2], [a, w, b, w2, late]).map((m) => m.id)).toEqual(['Mb']);
  });
});

describe('backup', () => {
  it('tar med porsjon og gjenbruk, og leser gamle filer uten dem', async () => {
    const { makeBackup, readBackup } = await import('../src/core/backup');
    const old = meal(MON + 7 * HOUR, { title: 'Egg' }), m = { ...repeat(old, 'M900', MON + DAY + 7 * HOUR, 'Frokost', 9), portion: 'L' as const, sentAs: 'S' as const };
    const f = await makeBackup(freshState(), [old, m], isoMonth(MON), 1), r = await readBackup([f], [], false);
    expect(r.meals.find((x) => x.id === 'M900')).toEqual(m); expect(r.meals.find((x) => x.id === old.id)).toEqual(old); expect(r.state).toBeTruthy();
  });
});

describe('ukens duell', () => {
  const st = () => { const s = freshState(); s.firstUse = MON - WEEK; s.rulesStart = MON - WEEK; s.rules = { candy: true, can: false, bolt: false }; return s; };
  const at = (d: number, x: Partial<Meal> = {}) => meal(MON + d * DAY + 12 * HOUR, { level: 2, ...x });
  it('sammenligner bare dager som er over, like mange i hver uke', () => {
    const s = st(), list = [...Array.from({ length: 7 }, (_, i) => at(i - 7)), at(0), at(1), at(2)]; for (const m of list) s.done[dayOf(m.t)] = true; delete s.done[MON + 2 * DAY];
    const d = duel(s, byDay(list), MON, MON + 2 * DAY); expect(d.days).toHaveLength(2); expect(d.rounds.map((r) => [r.a, r.b])).toEqual([[2, 2], [0, 0], [2, 2]]); expect(d.a).toBe(d.b);
  });
  it('ett enkelt godt måltid slår ikke en ferdig dag', () => {
    const s = st(), list = [at(-7, { level: 1 }), at(-7, { level: 2 }), at(0)]; s.done[MON - WEEK] = true;
    const d = duel(s, byDay(list), MON, MON + DAY); expect(d.a).toBe(0); expect(d.b).toBe(2);
  });
  it('regler teller bare når de gjaldt i begge ukene, og glipp gir ikke poeng', () => {
    const s = st(), list = [at(-7), at(0)]; for (const m of list) s.done[dayOf(m.t)] = true; s.checks.candy = { [MON - WEEK]: -1, [MON]: 1 };
    expect(duel(s, byDay(list), MON, MON + DAY).rounds[1]).toEqual({ name: 'Regler', a: 1, b: 0 }); s.rulesStart = MON; expect(duel(s, byDay(list), MON, MON + DAY).rounds).toHaveLength(2);
  });
  it('sier fra når det ikke er noe å måle mot', () => {
    const s = st(); expect(duel(s, byDay([at(-6)]), MON, MON).state).toBe('soon'); s.firstUse = MON; expect(duel(s, byDay([at(0)]), MON, MON + DAY).state).toBe('none'); expect(duel(st(), new Map(), MON, MON + DAY).state).toBe('none');
  });
});

describe('månedsplakat', () => {
  it('dekker hele flata med nøyaktig så mange ruter som bilder', () => {
    for (let k = 1; k <= 120; k++) { const c = mosaic(k, 1080, 1340); expect(c).toHaveLength(k); expect(c.reduce((a, r) => a + r.w * r.h, 0)).toBe(1080 * 1340); for (const r of c) expect(r.w / r.h).toBeGreaterThan(0.45); }
  });
  it('fordeler jevnt når det er mange', () => { const a = spread(Array.from({ length: 300 }, (_, i) => i), 120); expect(a).toHaveLength(120); expect(new Set(a).size).toBe(120); expect(a[0]).toBe(0); expect(spread([1, 2], 5)).toEqual([1, 2]); });
});

describe('fargen på maten', () => {
  const px = (f: (x: number, y: number) => number[]) => { const a = new Uint8ClampedArray(1600 * 4); for (let i = 0; i < 1600; i++) a.set([...f(i % 40, Math.floor(i / 40)), 255], i * 4); return a; };
  it('kjenner igjen vanlig mat', () => { expect(['#4f8a2f', '#c22a22', '#f0a81e', '#c9a77a', '#7a4a2a', '#3b3f8f'].map(family)).toEqual(['green', 'red', 'yellow', 'beige', 'beige', 'blue']); });
  it('hvit tallerken teller ikke, og den vanligste fargen kommer først', () => {
    const c = foodColors(px((x, y) => (y < 14 ? [250, 250, 250] : x < 25 ? [80, 140, 50] : [195, 40, 35])), 40); expect(c.map(family)).toEqual(['green', 'red']);
    expect(foodColors(px(() => [250, 250, 250]), 40)).toEqual([]);
  });
  it('andelene blir hundre prosent, og måltider uten farger tåles', () => { const a = meal(MON, { colors: ['#4f8a2f', '#c22a22'] }), b = meal(MON, { colors: ['#4f8a2f'] }), c = meal(MON); expect(shares([a, b, c])).toMatchObject([{ id: 'green', pct: 80 }, { id: 'red', pct: 20 }]); expect(stripe([a, c, b])).toHaveLength(3); expect(shares([c])).toEqual([]); });
});

describe('merker og brev', () => {
  const at = (d: number, x: Partial<Meal> = {}) => meal(MON + d * DAY + 18 * HOUR, x);
  it('teller rekker, og et merke mistes ikke', () => {
    const s = freshState(); s.rulesStart = MON; for (let i = 0; i < 7; i++) s.checks.can[MON + i * DAY] = 1; const T = MON + 7 * DAY; let c = badgeCounts(s, [], new Map(), T);
    expect(c.can7).toBe(7); expect(newBadges(s, c).map((b) => b.id)).toEqual(['can7']); s.badges.can7 = T; expect(newBadges(s, c)).toEqual([]);
    s.checks.can[MON + 3 * DAY] = -1; c = badgeCounts(s, [], new Map(), T); expect(c.can7).toBe(3); expect(s.badges.can7).toBe(T);
  });
  it('teller middager, dager og uker', () => {
    const s = freshState(), list = [at(0, { title: 'Taco', tags: ['kjøtt'] }), at(1, { title: 'taco ' }), at(2, { title: 'Laks', tags: ['fisk', 'grønnsaker'], photo: true }), at(3, { title: 'Sei', tags: ['fisk'], photo: true, same: 'x' })]; for (const d of [0, 1, 3]) s.done[MON + d * DAY] = true;
    s.weights = [0, 8, 14, 35].map((d) => ({ t: MON + d * DAY, kg: 80 })); const c = badgeCounts(s, list, byDay(list), MON + 20 * DAY);
    expect(c).toMatchObject({ dinner10: 3, fish2: 2, green5: 1, photo50: 1, done7: 2, done30: 3, weigh4: 3 }); expect(BADGES.every((b) => b.id in c)).toBe(true);
  });
  it('skjult avkryssing teller verken som holdt eller brutt, og svarene beholdes', () => {
    const s = freshState(); s.rulesStart = MON; for (let i = 0; i < 7; i++) s.checks.can[MON + i * DAY] = i ? 1 : -1; s.checks.can[MON + 7 * DAY] = 1; s.showChecks = false; const w = weekInfo(s, new Map(), MON, MON + WEEK);
    expect([w.broken, w.answered, w.grades[1]]).toEqual([0, 0, '']); expect(newBadges(s, badgeCounts(s, [], new Map(), MON + WEEK))).toEqual([]); s.showChecks = true; expect(weekInfo(s, new Map(), MON, MON + WEEK).broken).toBe(1); expect(newBadges(s, badgeCounts(s, [], new Map(), MON + WEEK)).map((b) => b.id)).toEqual(['can7']);
  });
  it('brevet kommer etter tretti dager eller en tung uke, og bare én gang', () => {
    const s = freshState(), w = (x: object) => ({ ...weekInfo(s, new Map(), MON, MON + WEEK), ...x }); expect(letterReady(s, w({}), MON)).toBe(''); s.letter = { text: 'Hei', at: MON, due: MON + 30 * DAY };
    expect(letterReady(s, w({}), MON + 29 * DAY)).toBe(''); expect(letterReady(s, w({}), MON + 30 * DAY)).toBe('time'); expect(letterReady(s, w({ broken: 2 }), MON + WEEK)).toBe('hard'); expect(letterReady(s, w({ broken: 2, mon: MON - WEEK }), MON + DAY)).toBe('');
    s.letter.read = MON; expect(letterReady(s, w({ broken: 2 }), MON + 40 * DAY)).toBe('');
  });
  it('gammel lagring får de nye feltene', () => { const { badges, letter, filmSeen, showChecks, tiles, ...old } = freshState(); void badges; void letter; void filmSeen; void showChecks; void tiles; expect(upgrade(old)).toMatchObject({ showChecks: true, tiles: 'round', badges: {}, letter: null, filmSeen: 0 }); });
});
