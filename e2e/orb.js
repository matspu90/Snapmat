// Kjøres i siden: dagen i Uke som åpner og lukker seg som en kule, også med raske trykk. Gir en liste over feil.
window.orbTest = async (setMid) => {
  const out = [], nap = (t) => new Promise((r) => setTimeout(r, t)), all = (s) => [...document.querySelectorAll(s)], last = (s) => all(s).pop();
  const ok = (name, v) => { if (!v) out.push(name); };
  const orbs = () => all('.view.orb:not(.leave)'), caps = () => all('#cap>div').length, base = () => document.querySelector('.view.uke:not(.orb):not(.leave)');
  const tap = (i, from = last('.view.uke:not(.leave)')) => { const e = from.querySelector(`.bars [data-sel="${i}"]`), b = e.getBoundingClientRect(); const x = b.left + b.width / 2, y = b.top + 60; e.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1, clientX: x, clientY: y })); return [x, y]; };
  const text = (v) => v.querySelector('.bars').parentElement.querySelector('.row b').textContent;
  const clipOf = (v) => getComputedStyle(v).clipPath.match(/[\d.]+/g)?.map(Number);
  const clean = (name) => { ok(`${name}: rester`, !orbs().length && !caps()); ok(`${name}: snittet kan ikke trykkes`, !base().inert); ok(`${name}: ikke snittet`, text(base()) === 'Snitt per dag'); };
  // Testdataene har «Mindre bevegelse» på. Den skal tone inn, uten sirkel.
  document.querySelector('[data-tab=dag]').click(); await nap(100); document.querySelector('[data-tab=uke]').click(); await nap(300);
  tap(2); ok('Mindre bevegelse skal ikke gi sirkel', getComputedStyle(orbs()[0]).clipPath === 'none'); await nap(300); ok('Mindre bevegelse åpner ikke', base().inert && !caps()); tap(2); await nap(300); clean('Mindre bevegelse');
  document.querySelector('[data-tab=maal]').click(); await nap(100); document.querySelector('[data-act=inn]').click(); await nap(100); last('[data-act=calm]').click(); await nap(100);
  // Malingen: ny palett er på plass, og et bytte midt i vinner.
  const sys = () => last('[data-sys][aria-pressed=true]').dataset.sys, had = sys(); if (!document.startViewTransition) console.log('uten maling'); last('[data-sys="3"]').click(); await nap(150); last('[data-sys="6"]').click(); await nap(1200); ok('maling', sys() === '6'); last(`[data-sys="${had}"]`).click(); await nap(1000); ok('maling tilbake', sys() === had);
  document.querySelector('[data-tab=dag]').click(); await nap(700); document.querySelector('[data-tab=uke]').click(); await nap(1500); clean('start');
  const color = () => getComputedStyle(document.querySelector('#cap')).backgroundColor, paper = color(), bar = base().querySelector('.bars').getBoundingClientRect().top;

  const [x, y] = tap(2); await nap(280); const v = orbs()[0], c = clipOf(v), box = v.getBoundingClientRect();
  ok(`sirkelen er ikke i gang: ${getComputedStyle(v).clipPath}`, c?.[0] > 20 && c[0] < 900);
  ok(`sirkelen starter ikke ved fingeren: ${c} mot ${x},${y}`, Math.abs(c?.[1] - (x - box.left)) < 1.5 && Math.abs(c?.[2] - (y - box.top)) < 1.5);
  ok('søylene flytter seg', Math.abs(v.querySelector('.bars').getBoundingClientRect().top - bar) < 1);
  await nap(600); ok('dagen fyller ikke skjermen', getComputedStyle(v).clipPath === 'none' && base().inert && !caps() && text(v).startsWith('Onsdag')); ok('fargen bak klokka følger ikke dagen', color() !== paper);
  tap(2); await nap(250); ok('lukkingen er ikke i gang', clipOf(v)?.[0] < 900); await nap(600); clean('lukket'); ok('fargen bak klokka kom ikke tilbake', color() === paper);

  tap(2); await nap(200); tap(2); await nap(60); const r1 = clipOf(orbs()[0])[0]; await nap(100); const r2 = clipOf(orbs()[0])?.[0] ?? 0; ok(`snur ikke midt i: ${r1} til ${r2}`, r2 < r1); await nap(700); clean('snudd');
  for (let i = 0; i < 7; i++) { tap(3); await nap(45); } await nap(1300); ok('sju raske trykk skal ende åpent', orbs().length === 1 && text(orbs()[0]).startsWith('Torsdag') && !caps());
  tap(1); await nap(150); ok('to dager samtidig', orbs().length === 2); tap(4); await nap(1300); ok('bytte midt i', orbs().length === 1 && text(orbs()[0]).startsWith('Fredag') && !caps());
  tap(0); await nap(150); tap(0); await nap(1300); clean('ny dag avbrutt');

  tap(2); await nap(900); orbs()[0].scrollTo(0, 60); await nap(150); orbs()[0].querySelector('[data-sel="-1"]').click(); ok('rullingen følger ikke med tilbake', Math.abs(base().scrollTop - 60) < 2); await nap(900); clean('Vis snitt etter rulling');
  base().scrollTo(0, 0); tap(2); await nap(900); last('.orb [data-act=older]').click(); await nap(1300); clean('annen uke'); document.querySelector('.uke [data-act=newer]').click(); await nap(300);
  tap(2); await nap(900); document.querySelector('[data-tab=maal]').click(); await nap(1300); ok('rester etter å ha gått til Mål', all('.view').length === 1 && !caps()); document.querySelector('[data-tab=uke]').click(); await nap(1300); clean('tilbake til Uke');
  tap(2); await nap(150); document.querySelector('[data-tab=dag]').click(); await nap(1300); ok('rester etter å ha gått midt i', !all('.view').length && !caps()); document.querySelector('[data-tab=uke]').click(); await nap(1300); clean('tilbake igjen');
  if (setMid) { tap(2); await nap(250); document.getAnimations().forEach((a) => a.pause()); }
  return out;
};
