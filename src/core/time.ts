// Alle tidspunkter lagres som «veggklokke»: lokal tid lagt på UTC-aksen. Da flytter ikke
// sommertid eller reiser et gammelt måltid til feil dag, og all datoregning kan bruke UTC.
export const MIN = 6e4, HOUR = 36e5, DAY = 864e5, WEEK = 7 * DAY;
export const DAYS = ['Mandag', 'Tirsdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lørdag', 'Søndag'] as const;
export const MONTHS = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember'] as const;
export const KINDS = ['Frokost', 'Lunsj', 'Mellommat', 'Middag', 'Kvelds'] as const;
export type Kind = (typeof KINDS)[number];

/** Døgnet skifter kl. 04, så nattmat hører til dagen før. */
export const DAY_START = 4 * HOUR;

export const wall = (d: Date): number => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds());
export const now = (): number => wall(new Date());
export const dayOf = (t: number): number => Math.floor((t - DAY_START) / DAY) * DAY;
export const today = (): number => dayOf(now());
/** Ukedag for en dagsnøkkel, 0 er mandag. */
export const wd = (day: number): number => (new Date(day).getUTCDay() + 6) % 7;
export const monOf = (day: number): number => Math.floor(day / DAY) * DAY - wd(day) * DAY;
export const hm = (t: number): string => new Date(t).toISOString().slice(11, 16);
export const isoDay = (day: number): string => new Date(day).toISOString().slice(0, 10);
export const isoMonth = (t: number): string => new Date(dayOf(t)).toISOString().slice(0, 7);
export const dayName = (day: number): string => DAYS[wd(day)]!;
export const dateText = (day: number): string => { const d = new Date(day); return `${d.getUTCDate()}. ${MONTHS[d.getUTCMonth()]}`; };
export const isoWeek = (day: number): number => {
  const thursday = day + (3 - wd(day)) * DAY;
  return 1 + Math.floor((thursday - Date.UTC(new Date(thursday).getUTCFullYear(), 0, 1)) / WEEK);
};
export const kindAt = (t: number): Kind => {
  const m = (((t % DAY) + DAY) % DAY) / MIN;
  return m < 240 ? 'Kvelds' : m < 630 ? 'Frokost' : m < 870 ? 'Lunsj' : m < 990 ? 'Mellommat' : m < 1200 ? 'Middag' : 'Kvelds';
};
/** Verdi for <input type="datetime-local">, og tilbake. */
export const toInput = (t: number): string => new Date(t).toISOString().slice(0, 16);
export const fromInput = (s: string): number => Date.parse(s + ':00Z');
