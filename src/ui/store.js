// Limet mellom skjermene og lagringen. A er alt som lagres, S er bare hva skjermen viser nå.
import { commit, load } from '../core/db';
import { freshState } from '../core/state';
import { program, target } from '../core/nutrition';
import { DAY, dayOf, monOf, now, today } from '../core/time';
import { byDay } from '../core/week';

export { now, today };
export const A = freshState();
export const S = { tab: 'dag', wk: 0, sel: -1, span: 31 };
export let meals = [];
let days = new Map();
export const index = () => { meals.sort((a, b) => a.t - b.t); days = byDay(meals); };
export const allDays = () => days;
export const dayMeals = (d) => days.get(d) ?? [];
export const find = (id) => meals.find((m) => m.id === id);
export const mon = () => monOf(today());
export const first = () => (meals.length ? dayOf(meals[0].t) : today());
export const title = (m) => m.title || m.note || 'Uten notat';
export const nextId = (whole) => `${whole ? 'D' : 'M'}${String(++A.seq).padStart(4, '0')}`;
export const person = () => ({ ...A.body, weight: A.weight, goal: A.goal });
export const goalOf = (id = A.prog) => target(person(), program(id), id === A.prog ? A.adjust : 0);
/** Målet som kan vises: null når kroppsmålene mangler eller programmet er sperret. */
export const goal = () => { if (!A.bodySet) return null; const t = goalOf(); return t.stop ? null : t; };

// Én lagring om gangen, i rekkefølge. En feil stopper ikke de neste.
let queue = Promise.resolve();
export const save = (put = [], del = []) => {
  const s = structuredClone(A), p = structuredClone(put);
  return (queue = queue.catch(() => {}).then(() => commit(s, p, del)));
};
export const settled = () => queue.catch(() => {});

export const boot = async () => {
  const d = await load();
  Object.assign(A, d.state); meals = d.meals; index();
  return d;
};
export const add = (m) => { if (!find(m.id)) meals.push(m); index(); };
export const drop = (m) => { const i = meals.indexOf(m); if (i >= 0) meals.splice(i, 1); index(); };
export const replaceAll = (state, list) => { Object.assign(A, state); meals = list; index(); };
export const yesterday = () => today() - DAY;
