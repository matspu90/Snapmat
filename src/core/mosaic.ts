export interface Cell { x: number; y: number; w: number; h: number }
/** Fyller flata helt med n ruter i rader. Antall rader velges så rutene blir så kvadratiske som mulig. */
export const mosaic = (n: number, W: number, H: number): Cell[] => {
  let best = 1, off = Infinity;
  for (let r = 1; r <= n; r++) { const o = Math.abs(Math.log((W / (n / r)) / (H / r))); if (o < off) { off = o; best = r; } }
  const out: Cell[] = [];
  for (let r = 0, i = 0; r < best; r++) {
    const k = Math.floor((n * (r + 1)) / best) - i, y = Math.round((r * H) / best), h = Math.round(((r + 1) * H) / best) - y;
    for (let c = 0; c < k; c++) { const x = Math.round((c * W) / k); out.push({ x, y, w: Math.round(((c + 1) * W) / k) - x, h }); }
    i += k;
  }
  return out;
};
/** Høyst `max` jevnt fordelte. */
export const spread = <T>(a: T[], max: number): T[] => (a.length <= max ? a : Array.from({ length: max }, (_, i) => a[Math.floor((i * a.length) / max)]!));
