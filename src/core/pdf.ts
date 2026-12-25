// Lastes først når brukeren sender til analyse.
import { jsPDF } from 'jspdf';
import type { AppState, Meal } from './types';
import { PROMPT, example, mealFacts, mealHead } from './analysis';
import { program, target } from './nutrition';
import { RULES, RULE_KEYS } from './week';
import { dateText, dayName, dayOf, hm } from './time';
import { decode, getPhoto, toJpeg } from './photos';

export const MAX_MEALS = 120; // to per side holder PDF-en godt under 100 sider, som er grensen for at Claude ser bildene
const W = 210, H = 297, M = 14;
// Standardfontene i PDF kan bare Latin-1, så andre tegn (emoji) byttes ut.
const safe = (s: string) => s.replace(/[–—−]/g, '-').replace(/[“”]/g, '"').replace(/[’‘]/g, "'").replace(/…/g, '...').replace(/[^\n\x20-\x7e\xa0-\xff]/gu, '?');

export interface PdfInput { state: AppState; meals: Meal[]; exportId: string; empty: number[]; all: Meal[]; onProgress?: (n: number) => void }

export const makePdf = async ({ state: s, meals, exportId, empty, all, onProgress }: PdfInput): Promise<File> => {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  let y = 20;
  const text = (t: string, size = 10, style: 'normal' | 'bold' = 'normal', font: 'helvetica' | 'courier' = 'helvetica') => {
    doc.setFont(font, style).setFontSize(size);
    const lh = size * 0.44;
    for (const l of doc.splitTextToSize(safe(t), W - 2 * M) as string[]) { if (y > H - M) { doc.addPage(); y = 20; } doc.text(l, M, y); y += lh; }
    y += 2;
  };
  const p = program(s.prog), t = target({ ...s.body, weight: s.weight, goal: s.goal }, p, s.adjust);
  text(`Snapmat, eksport ${exportId}`, 18, 'bold');
  text(`${meals.length} måltider. Neste sider viser dem med ID, tidspunkt, notat og bilde.`);
  text('Oppgave', 12, 'bold'); text(PROMPT);
  text('Svarformat', 12, 'bold'); text(example(exportId, 'M000000'), 9, 'normal', 'courier');
  text('Mål og regler', 12, 'bold');
  if (s.why) text(`Hvorfor: ${s.why}`);
  if (s.bodySet && !t.stop) text(`Program: ${p.n}. Per dag ca. ${t.kcal} kcal, ${t.pro} g protein, ${t.fett} g fett, ${t.karbo} g karbohydrat.`);
  text(`Regler: ${RULE_KEYS.filter((k) => s.rules[k]).map((k) => RULES[k]).join('. ') || 'ingen'}.`);
  if (empty.length) text(`Dager uten registrering i perioden: ${empty.map((d) => `${dayName(d)} ${dateText(d)}`).join(', ')}. Ikke gjett på disse.`);
  const reused = reusedIn(meals, all), byId = new Map(all.map((m) => [m.id, m]));
  if (reused.length) {
    text('Gjenbrukte måltider med tall fra før', 12, 'bold');
    text('Disse er spist i perioden og talt med i appen. Bruk dem i oppsummeringen, men ikke ta dem med i JSON.');
    text(reused.map((m) => `${dayName(dayOf(m.t))} ${dateText(dayOf(m.t))} kl. ${hm(m.t)}: ${m.title || m.note}, ca. ${m.nut![0]} kcal`).join('\n'), 9);
  }

  const half = (H - 2 * M) / 2;
  let slot = 2;
  for (const [i, m] of meals.entries()) {
    if (slot === 2) { doc.addPage(); slot = 0; }
    const top = M + slot * half;
    doc.setFont('helvetica', 'bold').setFontSize(13).text(safe(mealHead(m)), M, top + 5);
    doc.setFont('helvetica', 'normal').setFontSize(11);
    const lines = (doc.splitTextToSize(safe([mealFacts(m, byId.get(m.same ?? '')), m.note ? `Notat: ${m.note}` : 'Uten notat'].filter(Boolean).join('\n')), W - 2 * M) as string[]).slice(0, m.photo ? 5 : 22);
    doc.text(lines, M, top + 11);
    const file = m.photo ? await getPhoto(m.id) : null;
    if (file) {
      const img = await decode(file), jpg = await toJpeg(img, img.naturalWidth, img.naturalHeight, 1100, 0.72);
      const iy = top + 12 + lines.length * 4.8, mh = half - (iy - top) - 6, k = Math.min((W - 2 * M) / img.naturalWidth, mh / img.naturalHeight);
      doc.addImage(new Uint8Array(await jpg.arrayBuffer()), 'JPEG', M, iy, img.naturalWidth * k, img.naturalHeight * k, m.id, 'NONE');
    } else if (m.photo) doc.text('Bildet mangler på telefonen. Bruk notatet.', M, top + 13 + lines.length * 4.8);
    slot++; onProgress?.(i + 1);
  }
  return new File([doc.output('arraybuffer')], `snapmat-${exportId}.pdf`, { type: 'application/pdf' });
};

/** Gjenbrukte måltider som alt har tall, i dagene eksporten dekker. */
export const reusedIn = (list: Meal[], all: Meal[]) => (list.length ? all.filter((m) => m.same && m.nut && dayOf(m.t) >= dayOf(list[0]!.t) && dayOf(m.t) <= dayOf(list.at(-1)!.t)).slice(0, 40) : []);

/** Alt som ikke er analysert, eldste først. */
export const pending = (meals: Meal[]) => meals.filter((m) => !m.nut);
export const emptyDays = (meals: Meal[], all: Map<number, Meal[]>): number[] => {
  if (!meals.length) return [];
  const r: number[] = [];
  for (let d = dayOf(meals[0]!.t); d < dayOf(meals.at(-1)!.t); d += 864e5) if (!all.get(d)?.length) r.push(d);
  return r;
};
