// Kontrastfargene når en dag er åpnet i Uke: lyshet og fargetone snus i OKLCH, så fargene er inverterte uten at bildene rammes.
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gam = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const rgb = (hex) => { const h = hex.length === 4 ? hex.replace(/[^#]/g, '$&$&') : hex; return [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255)); };

const toLab = ([r, g, b]) => {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
};
const toRgb = (L, a, b) => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
};

/** Fyllfarge som synes på mørk bunn: mørke farger lysnes, lyse er som før. */
export const lift = (c, ink) => (luminance(c[1]) > 0.5 ? flip(c, ink, 1) : c);

export const luminance = (hex) => { const [r, g, b] = rgb(hex); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

const known = new Map();
/** [bakgrunn, tekst] inn, motsatt par ut. `ink` er fargeoppsettets mørke farge. `turn` 1 beholder fargetonen, -1 snur den. */
export const flip = ([bg, fg], ink, turn = -1) => {
  const key = bg + fg + ink + turn;
  if (known.has(key)) return known.get(key);
  const [L, ...ab] = toLab(rgb(bg)), [a, b] = ab.map((v) => v * turn), light = luminance(fg) < 0.5, to = light ? Math.min(0.42, Math.max(0.2, 1.17 - L)) : Math.min(0.96, Math.max(0.8, 1.17 - L));
  // Metningen dempes til fargen finnes på skjermen, så fargetonen ikke forskyves.
  let k = 1, c = toRgb(to, a, b);
  while (k > 0 && c.some((v) => v < -1e-4 || v > 1.0001)) { k -= 0.04; c = toRgb(to, a * k, b * k); }
  const hex = `#${c.map((v) => Math.round(gam(Math.min(1, Math.max(0, v))) * 255).toString(16).padStart(2, '0')).join('')}`;
  const out = [hex, light ? '#ffffff' : ink];
  known.set(key, out);
  return out;
};
