import { expect, test } from 'vitest';
import { SYSTEMS } from '../src/ui/palettes';
import { contrast, luminance } from '../src/core/color';
import { faded, flip, lift } from '../src/ui/night';

test.each(SYSTEMS.map((s) => [s.name, s]))('%s: åpnet dag er lesbar og tydelig annerledes', (_, s) => {
  const pairs = [[s.paper, s.ink], [s.ink, '#fff'], ['#ffffff', s.ink], ...s.uke, ...s.maal, ...s.dag];
  for (const p of pairs) {
    const [bg, fg] = flip(p, s.ink);
    expect(contrast(bg, fg), `${p[0]} til ${bg}`).toBeGreaterThanOrEqual(4.5);
    expect(luminance(fg) > 0.5, p[0]).toBe(luminance(p[1]) < 0.5);
    expect(contrast(bg, p[0]), `${p[0]} mot ${bg}`).toBeGreaterThanOrEqual(1.8);
  }
  for (const d of s.dag) { const [bg, fg] = faded(d, s.paper, s.ink); expect(contrast(bg, fg), `slitt ${d[0]}`).toBeGreaterThanOrEqual(4.5); expect(bg).not.toBe(d[0]); }
  const glass = flip(['#ffffff', s.ink], s.ink)[0];
  for (const c of [s.dag[1], s.dag[3], s.maal[1]]) expect(contrast(lift(c, s.ink)[0], glass)).toBeGreaterThanOrEqual(3);
});
