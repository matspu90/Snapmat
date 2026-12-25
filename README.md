# Snapmat

Matlogg med bilder for iPhone. Webapp uten konto og server: alt lagres på telefonen.

- App: https://matspu90.github.io/Snapmat/
- Kameratest: https://matspu90.github.io/Snapmat/kameratest/

## Utvikling

```sh
npm install
npm run dev
npm test          # regnelogikk, analyse og datoer
npm run build     # typesjekk og bygg til dist/
npm run e2e       # hele løypa i Chromium, krever Playwright
```

- `src/core` er lagring og regnelogikk i TypeScript, uten skjermkode.
- `src/ui` er skjermene i JavaScript. `kit.js` har fjærer, bøyde felt og ark.
- `src/sw.js` gjør at appen virker uten nett. Versjonen følger innholdet i bygget.
- Måltider ligger i IndexedDB, bilder som filer i OPFS.

`dist/` publiseres på grenen `gh-pages`. Mappa `kameratest/` og `.nojekyll` der skal beholdes.
