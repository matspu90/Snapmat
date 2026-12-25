// Kjøres i siden. Finner tekst som går ut av skjermen, knappen eller feltet sitt, og tekst som ligger oppå annen tekst.
window.layoutErrors = () => {
  const cv = document.createElement('canvas').getContext('2d'), app = document.getElementById('app'), A = app.getBoundingClientRect(), items = [], out = [];
  const roots = [...app.querySelectorAll('.sheet:not(.done):not(.shut)')]; const top = roots[0] || app.querySelector('.view.full:not(.leave)') || [...app.querySelectorAll('.view:not(.leave)')].pop() || (app.querySelector('.hist:not([hidden])') || app);
  const tw = document.createTreeWalker(top, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  while (tw.nextNode()) {
    const n = tw.currentNode, e = n.parentElement; if (!n.data.trim() || e.closest('[hidden],textarea,svg,.ruler')) continue;
    let o = 1; for (let p = e; p && p !== app; p = p.parentElement) { const s = getComputedStyle(p); if (s.visibility === 'hidden' || s.display === 'none') o = 0; o *= +s.opacity; } if (o < .3) continue;
    const reel = e.closest('.reel'); if (reel) { if (seen.has(reel)) continue; seen.add(reel); }
    const host = reel || e, cs = getComputedStyle(host); let r;
    if (reel) r = reel.getBoundingClientRect(); else { const g = document.createRange(); g.selectNodeContents(n); r = g.getBoundingClientRect(); }
    if (!r.width || !r.height) continue;
    const lines = reel ? 1 : (() => { const g = document.createRange(); g.selectNodeContents(n); return new Set([...g.getClientRects()].map((x) => Math.round(x.top))).size; })();
    cv.font = `${cs.fontWeight} 100px ${cs.fontFamily}`; const txt = reel ? reel.getAttribute('aria-label') : n.data.trim(), m = cv.measureText(txt), lh = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent;
    let t = r.top, b = r.bottom;
    if (lines === 1 && !reel) { const k = r.height / lh; t = r.top + (m.fontBoundingBoxAscent - m.actualBoundingBoxAscent) * k; b = r.bottom - (m.fontBoundingBoxDescent - m.actualBoundingBoxDescent) * k; } else if (reel) { t += r.height * .16; b -= r.height * .16; } else { t += 3; b -= 3; }
    items.push({ e: host, txt: txt.slice(0, 28), l: r.left, r: r.right, t, b });
  }
  const say = (k, i, x) => out.push(`${k}: «${i.txt}» ${x}`);
  for (const i of items) {
    if (i.e.closest('.scrub,.bub')) continue;
    if ((i.l < A.left - 1 || i.r > A.right + 1) && !i.e.closest('.ph3')) say('ut av skjermen', i, `${Math.round(i.l - A.left)}–${Math.round(i.r - A.left)}`);
    const bt = i.e.closest('button'); if (bt && !bt.classList.contains('lnk') && !bt.classList.contains('row')) { const q = bt.getBoundingClientRect(); if (i.l < q.left - 1 || i.r > q.right + 1 || i.t < q.top - 1 || i.b > q.bottom + 1) say('ut av knappen', i, `v${Math.round(i.l - q.left)} h${Math.round(q.right - i.r)} o${Math.round(i.t - q.top)} n${Math.round(q.bottom - i.b)}`); }
    const bd = i.e.closest('.band'); if (bd && !i.e.classList.contains('ttl')) { const q = bd.getBoundingClientRect(); if (i.t < q.top - 2 || i.b > q.bottom + 2) say('ut av feltet', i, `o${Math.round(i.t - q.top)} n${Math.round(q.bottom - i.b)}`); }
    for (let p = i.e; p && p !== app; p = p.parentElement) if (p.clientWidth && !p.classList.contains('reel') && getComputedStyle(p).overflowX === 'hidden' && p.scrollWidth > p.clientWidth + 1 && !p.closest('.find')) { say('kuttet', i, `${p.scrollWidth} i ${p.clientWidth} (${p.className || p.tagName})`); break; }
  }
  for (let a = 0; a < items.length; a++) for (let b = a + 1; b < items.length; b++) {
    const x = items[a], y = items[b]; if (x.e.closest('#toast') || y.e.closest('#toast') || x.e.closest('.scrub') || y.e.closest('.scrub')) continue; if (Math.min(x.r, y.r) - Math.max(x.l, y.l) > 2 && Math.min(x.b, y.b) - Math.max(x.t, y.t) > 2) {
      const cx = (Math.max(x.l, y.l) + Math.min(x.r, y.r)) / 2, cy = (Math.max(x.t, y.t) + Math.min(x.b, y.b)) / 2; if (cy < A.top || cy > A.bottom) continue; const h = document.elementsFromPoint(cx, cy); if (!h.length) continue;
      const nav = (i) => i.e.closest('nav,.dock,.hist .head'); if (!!nav(x) !== !!nav(y)) continue;
      say('oppå', x, `og «${y.txt}» ${Math.round(Math.min(x.r, y.r) - Math.max(x.l, y.l))}×${Math.round(Math.min(x.b, y.b) - Math.max(x.t, y.t))}`);
    }
  }
  return [...new Set(out)];
};
