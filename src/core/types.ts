import type { Kind } from './time';

/** [kcal, protein, fett, karbo] */
export type Nut = [number, number, number, number];
export type Level = 0 | 1 | 2;
export type Portion = 'S' | 'M' | 'L';

export interface Meal {
  id: string;
  /** Veggklokke, se time.ts. For hele dager: kl. 12 den dagen. */
  t: number;
  kind: Kind;
  note: string;
  photo: boolean;
  /** En hel dag beskrevet i fritekst. */
  wholeDay?: boolean;
  /** Navnet fra analysen. */
  title?: string;
  nut?: Nut;
  level?: Level;
  tags?: string[];
  comment?: string;
  /** Gram og kalorier fra analysen stemmer ikke sammen. */
  unsure?: boolean;
  exportId?: string;
  /** Brukerens eget anslag. Mangler: ikke valgt, regnes som vanlig. */
  portion?: Portion;
  /** Porsjonen Claude fikk vite om i siste eksport, så senere endringer kan regnes om. */
  sentAs?: Portion;
  /** Gjenbrukt måltid: ID-en til det første. */
  same?: string;
  /** Hovedfargene i bildet, den vanligste først. Tom når bildet ikke ga noen. */
  colors?: string[];
  updated: number;
}

export type Rule = 'candy' | 'can' | 'bolt';
/** 1 klart, -1 glipp, 2 energidrikk på en treningsdag (lov). Mangler: ikke svart. */
export type Check = 1 | -1 | 2;
export type ProgramId = 'lyn' | 'ripped' | 'strand' | 'body' | 'viking' | 'hverdag';

export interface Body { height: number; age: number; sex: 5 | -161 | -78; act: 1.4 | 1.6 | 1.8; preg: 0 | 1 }
export interface Weighing { t: number; kg: number }
export interface Analysis { exportId: string; t: number; ids: string[]; summary: string; nextStep: string }
export interface Period { start: number; prog: ProgramId; weight: number; goal: number; why: string }

export interface AppState {
  v: 1;
  seq: number;
  exportSeq: number;
  booted: boolean;
  bodySet: boolean;
  weight: number;
  goal: number;
  body: Body;
  prog: ProgramId;
  progStart: number;
  /** Justering av kaloriene som brukeren har godtatt, f.eks. -0.05. */
  adjust: number;
  adjustedAt: number;
  why: string;
  rules: Record<Rule, boolean>;
  rulesStart: number;
  checks: Record<Rule, Record<string, Check>>;
  done: Record<string, true>;
  skipped: Record<string, true>;
  weights: Weighing[];
  analyses: Analysis[];
  periods: Period[];
  sys: number;
  font: number;
  calm: boolean;
  /** live: kameraet i appen. native: iPhones eget, valgt av brukeren. */
  camera: 'native' | 'live';
  /** Åpne rett i kameraet. */
  autoCam: boolean;
  /** Måneder (åååå-mm) og når de sist ble sikkerhetskopiert. */
  backups: Record<string, number>;
  firstUse: number;
  /** Dagen varselet om tomme dager sist ble lukket. */
  gapHush: number;
  /** Av skjuler avkryssingen og alt som bygger på den. Svarene beholdes. */
  showChecks: boolean;
  /** Matboksene i uka: høye, runde kort eller skarpe ruter. */
  tiles: 'round' | 'sharp';
  /** Samlemerker og dagen de ble gitt. */
  badges: Record<string, number>;
  /** Brev til deg selv. Er aldri med i eksporten. */
  letter: { text: string; at: number; due: number; read?: number; hush?: number } | null;
  /** Mandagen i siste uke det er sagt fra om ukefilmen. */
  filmSeen: number;
}
