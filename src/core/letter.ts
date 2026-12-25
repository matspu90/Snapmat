import type { AppState } from './types';
import type { WeekInfo } from './week';
import { DAY } from './time';

export const LETTER_DAYS = 30;
/** En tung uke: minst to dager med glipp, eller D eller E i regler eller kosthold. Lite logging regnes ikke som en dårlig uke. */
export const hardWeek = (w: WeekInfo): boolean => w.broken >= 2 || w.grades.slice(1).some((g) => g === 'D' || g === 'E');
/** Hvorfor brevet skal vises nå, eller '' når det skal ligge. `last` er forrige hele uke. */
export const letterReady = (s: AppState, last: WeekInfo, today: number): '' | 'time' | 'hard' => {
  const l = s.letter;
  if (!l || l.read) return '';
  if (today >= l.due) return 'time';
  return today >= l.due - (LETTER_DAYS - 7) * DAY && hardWeek(last) ? 'hard' : '';
};
