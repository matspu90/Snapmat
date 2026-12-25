import type { AppState } from './types';
import { today } from './time';

// Måltids-ID-ene starter et tilfeldig sted, så en backup fra før «Slett alt» ikke får samme ID som nye måltider.
export const freshState = (): AppState => ({
  v: 1, seq: 1e5 + Math.floor(Math.random() * 8e5), exportSeq: 0, booted: false, bodySet: false, weight: 80, goal: 75,
  body: { height: 175, age: 30, sex: -78, act: 1.6, preg: 0 }, prog: 'hverdag', progStart: today(), adjust: 0, adjustedAt: 0,
  why: '', rules: { candy: true, can: true, bolt: true }, rulesStart: Date.UTC(2027, 0, 1),
  checks: { candy: {}, can: {}, bolt: {} }, done: {}, skipped: {}, weights: [], analyses: [], periods: [],
  sys: 0, font: 0, calm: false, camera: 'live', autoCam: false, backups: {}, firstUse: today(), gapHush: 0, showChecks: true, tiles: 'round', badges: {}, letter: null, filmSeen: 0,
});

/** Fyller inn felter som mangler, så en eldre lagring eller backup alltid kan åpnes. */
export const upgrade = (raw: Partial<AppState> | undefined): AppState => {
  const f = freshState();
  if (!raw) return f;
  return { ...f, ...raw, v: 1, body: { ...f.body, ...raw.body }, rules: { ...f.rules, ...raw.rules }, checks: { ...f.checks, ...raw.checks } };
};
