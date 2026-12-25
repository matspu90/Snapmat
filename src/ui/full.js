// Fullskjerm: fargen bak klokka følger øverste felt, og siden strekkes til hele skjermen.
import { $, $$, C, V, app } from './kit';
import { S } from './store';

/** Fargene til feltet som ligger øverst i en visning. */
export const topOf = (b) => {
  const y = b.v.scrollTop + 1;
  let i = b.y.length - 1;
  while (i > 0 && b.y[i] > y) i--;
  return b.bands[i].c;
};
/** Bakgrunn og tekstfarge til det som ligger øverst akkurat nå. */
const topColor = () => {
  if ($('.camera,.film')) return ['#000000', '#fff'];
  const s = $$('.sheet:not(.done):not(.shut)').pop();
  if (s) return [$('.bgr', s).style.backgroundColor, s.style.color];
  const b = V.full ?? (['uke', 'maal', 'inn'].includes(S.tab) ? V.face?.b ?? V.cur : null);
  if (b?.y) return topOf(b);
  return S.tab === 'hist' ? [C().paper, C().ink] : V.top ?? C().dag[0];
};

let was = '';
/** `now` bytter uten overgang, når noe annet allerede dekker feltet. */
export const tint = (now) => {
  const [bg, fg] = topColor(), key = bg + fg;
  if (key === was) return;
  was = key;
  const cap = $('#cap');
  if (now === true) cap.style.transition = 'none';
  cap.style.backgroundColor = bg;
  if (now === true) { void cap.offsetWidth; cap.style.transition = ''; }
  $('meta[name=theme-color]').content = bg;
  // Et hint til iOS om lys eller mørk klokke. .app er alltid lys, så datofeltene endres ikke.
  document.documentElement.style.colorScheme = /^(#fff(fff)?|white|rgb\(255, 255, 255\))$/i.test(fg) ? 'dark' : 'light';
};

const missing = () => screen.height - innerHeight;

/** Kalles én gang ved start. Hjelper ikke strekkingen, tas den bort, og menyen går i ett med den svarte stripa under. */
export const fillScreen = (standalone, done) => {
  // Ark, fullskjermer og kamera kommer og går som elementer, så ett sted følger med på alle.
  const look = new MutationObserver(() => tint());
  for (const e of [app, $('#views')]) look.observe(e, { childList: true });
  look.observe($('#over'), { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  $('#views').addEventListener('scroll', () => tint(), { capture: true, passive: true });

  if (!standalone || missing() <= 20) return;
  const h = document.documentElement;
  const check = () => { h.classList.toggle('short', missing() > 20 && innerHeight > innerWidth); done(); };
  h.classList.add('tall', 'short');
  setTimeout(() => {
    if (missing() > 20) h.classList.remove('tall');
    scrollTo(0, 0);
    check();
  }, 600);
  addEventListener('resize', check);
  addEventListener('focusout', () => setTimeout(() => scrollTo(0, 0), 60));
};
