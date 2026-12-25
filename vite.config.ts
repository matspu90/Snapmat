import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { type Plugin, defineConfig } from 'vite';

// Lager sw.js med en liste over alle filene i bygget. Navnet på cachen følger innholdet.
const serviceWorker = (): Plugin => {
  let out = '';
  return {
    name: 'snapmat-sw', apply: 'build', enforce: 'post',
    configResolved(c) { out = join(c.root, c.build.outDir); },
    async closeBundle() {
      const { writeFileSync } = await import('node:fs');
      const files = readdirSync(out, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && !/\.(map|txt)$|^sw\.js$|^\.nojekyll$/.test(f.name)).map((f) => relative(out, join(f.parentPath, f.name)).replaceAll('\\', '/')).sort();
      const tpl = readFileSync('src/sw.js', 'utf8'), h = createHash('sha256').update(tpl);
      for (const f of files) h.update(f).update(readFileSync(join(out, f)));
      writeFileSync(join(out, 'sw.js'), tpl.replace('__VERSION__', h.digest('hex').slice(0, 10)).replace("['__FILES__']", JSON.stringify(files.map((f) => (f === 'index.html' ? './' : f)))));
    },
  };
};

const empty = join(import.meta.dirname, 'src/empty.ts');

export default defineConfig({
  base: '/Snapmat/',
  define: { __VER__: JSON.stringify(process.env.npm_package_version ?? '') },
  // jsPDF kan tegne HTML med disse. Snapmat gjør ikke det, så de holdes ute av bygget.
  resolve: { alias: { html2canvas: empty, dompurify: empty, canvg: empty } },
  build: { target: 'safari26', assetsInlineLimit: 0, modulePreload: { polyfill: false } },
  plugins: [serviceWorker()],
});
