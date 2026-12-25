// Ti skrifter. id er css-klassen i fonts.css. open(q) gir aksene for dagnavnene: 0 når ruta er lav, 1 når den er åpen.
// Størrelsen måles når skrifta er lastet, så alle får plass uansett bredde på telefonen.
const mix = (a, b, q) => Math.round(a + (b - a) * q);
export const FONTS = [
  { n: 'Tøyelig', id: 'fA', f: 'Anybody', open: (q) => `"wdth" ${mix(128, 62, q)},"wght" 900` },
  { n: 'Smeltende', id: 'fB', f: 'Climate', open: (q) => `"YEAR" ${mix(2022, 1979, q)}` },
  { n: 'Mykt trykk', id: 'fC', f: 'Fraunces', open: (q) => `"SOFT" ${mix(0, 100, q)},"wght" ${mix(420, 900, q)}` },
  { n: 'Kiosk', id: 'fD', f: 'Bricolage', open: (q) => `"wdth" ${mix(100, 75, q)},"wght" ${mix(500, 800, q)}` },
  { n: 'Romskip', id: 'fE', f: 'Unbounded', open: (q) => `"wght" ${mix(300, 900, q)}` },
  { n: 'Skyskraper', id: 'fF', f: 'Shoulders', open: (q) => `"wght" ${mix(500, 900, q)}` },
  { n: 'Hoppende', id: 'fG', f: 'Shantell', open: (q) => `"BNCE" ${mix(0, 45, q)},"wght" 800` },
  { n: 'Terminal', id: 'fH', f: 'Recursive', open: (q) => `"MONO" ${(1 - q).toFixed(2)},"wght" ${mix(700, 1000, q)}` },
  { n: 'Magasin', id: 'fI', f: 'Bodoni', open: (q) => `"opsz" ${mix(11, 30, q)},"wght" ${mix(600, 900, q)}` },
  { n: 'Ballong', id: 'fJ', f: 'Fredoka', open: (q) => `"wdth" ${mix(125, 80, q)},"wght" ${mix(500, 700, q)}` },
];
