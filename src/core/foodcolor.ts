// Fargen på maten, regnet ut fra midten av bildet. Hvit tallerken og mørke skygger teller ikke.
import { type Lab, fromBytes, rgb, toHex, toLab, toRgb } from './color';
import type { Meal } from './types';

export const FAMILIES = [['green', 'Grønt'], ['red', 'Rødt'], ['yellow', 'Gult og oransje'], ['beige', 'Beige og brunt'], ['blue', 'Blått og lilla']] as const;
export type Family = (typeof FAMILIES)[number][0];

const familyOf = ([L, a, b]: Lab): Family | null => {
  const c = Math.hypot(a, b), h = (Math.atan2(b, a) * 180 / Math.PI + 360) % 360;
  if (c < 0.03) return null;
  if (h >= 110 && h < 190) return 'green';
  if (h >= 190 && h < 340) return 'blue';
  if (h < 42 || h >= 340) return c > 0.09 ? 'red' : 'beige';
  return c > 0.115 && L > 0.55 ? 'yellow' : 'beige';
};
export const family = (hex: string): Family => familyOf(toLab(rgb(hex))) ?? 'beige';

/** Opptil tre farger, den vanligste først. `px` er RGBA for en kvadratisk utklipping med side `n`. */
export const foodColors = (px: Uint8ClampedArray, n: number): string[] => {
  const sum = new Map<Family, [number, number, number, number]>(); let all = 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (Math.hypot(x - n / 2 + 0.5, y - n / 2 + 0.5) > n / 2) continue;
    const i = (y * n + x) * 4, lab = toLab(fromBytes(px[i]!, px[i + 1]!, px[i + 2]!)), f = familyOf(lab), w = 0.03 + Math.hypot(lab[1], lab[2]);
    if (!f || lab[0] < 0.2 || lab[0] > 0.95) continue;
    const s = sum.get(f) ?? [0, 0, 0, 0]; s[0] += w; for (const k of [0, 1, 2] as const) s[k + 1]! += lab[k] * w; sum.set(f, s); all += w;
  }
  return [...sum.values()].filter((s) => s[0] / all >= 0.12).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([w, L, a, b]) => toHex(toRgb([L / w, a / w, b / w])));
};

/** Fargene fra måltidene i rekkefølge, uten naboer som er like. */
export const stripe = (ms: Meal[]): string[] => ms.flatMap((m) => m.colors ?? []);
/** Andel per fargefamilie i prosent, størst først. Første farge i hvert bilde teller mest. */
export const shares = (ms: Meal[]): { id: Family; name: string; pct: number }[] => {
  const n = new Map<Family, number>(); let all = 0;
  for (const m of ms) (m.colors ?? []).forEach((c, i) => { const w = 1 / (i + 1), f = family(c); n.set(f, (n.get(f) ?? 0) + w); all += w; });
  return FAMILIES.map(([id, name]) => ({ id, name, pct: all ? Math.round((n.get(id) ?? 0) / all * 100) : 0 })).filter((x) => x.pct).sort((a, b) => b.pct - a.pct);
};
