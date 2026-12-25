// Kontrastfargene når en dag er åpnet i Uke: lyshet og fargetone snus i OKLab, så fargene er inverterte uten at bildene rammes.
import { luminance, mix, rgb, toHex, toLab, toRgb } from '../core/color';

const known = new Map();
/** [bakgrunn, tekst] inn, motsatt par ut. `ink` er fargeoppsettets mørke farge. `turn` 1 beholder fargetonen, -1 snur den. */
export const flip = ([bg, fg], ink, turn = -1) => {
  const key = bg + fg + ink + turn;
  if (known.has(key)) return known.get(key);
  const [L, ...ab] = toLab(rgb(bg)), [a, b] = ab.map((v) => v * turn), light = luminance(fg) < 0.5, to = light ? Math.min(0.42, Math.max(0.2, 1.17 - L)) : Math.min(0.96, Math.max(0.8, 1.17 - L));
  // Metningen dempes til fargen finnes på skjermen, så fargetonen ikke forskyves.
  let k = 1, c = toRgb([to, a, b]);
  while (k > 0 && c.some((v) => v < -1e-4 || v > 1.0001)) { k -= 0.04; c = toRgb([to, a * k, b * k]); }
  const out = [toHex(c), light ? '#ffffff' : ink];
  known.set(key, out);
  return out;
};
/** Fyllfarge som synes på mørk bunn: mørke farger lysnes, lyse er som før. */
export const lift = (c, ink) => (luminance(c[1]) > 0.5 ? flip(c, ink, 1) : c);
/** Et felt som er slitt: blekt mot papiret, alltid med mørk tekst. */
export const faded = ([bg], paper, ink) => { const key = `${bg}${paper}slitt`; if (!known.has(key)) known.set(key, [mix(bg, paper, 0.66), ink]); return known.get(key); };
