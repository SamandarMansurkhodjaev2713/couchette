import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { PATHS, render } from './src/pages/html';
import type { Lang, PageId } from './src/content/types';

const PAGES = Object.keys(PATHS) as PageId[];
const file = (p: PageId): string => (p === 'missing' ? '404.html' : `${PATHS[p]}index.html`);
const all = PAGES.flatMap((page) =>
  (['en', 'ru'] as Lang[]).map((lang) => ({
    page,
    lang,
    path: (lang === 'ru' ? 'ru/' : '') + file(page),
  })),
);

/** Every page is a real HTML file, written from the same templates in both languages. */
function pages(): Plugin {
  const at = new Map(all.map((p) => [resolve(import.meta.dirname, p.path), p]));
  return {
    name: 'pages',
    enforce: 'pre',
    resolveId: (id) =>
      at.has(resolve(import.meta.dirname, id)) ? resolve(import.meta.dirname, id) : null,
    load(id) {
      const p = at.get(id);
      return p ? render(p.page, p.lang) : null;
    },
    configureServer(server) {
      return () => {
        server.middlewares.use((req, res, next) => {
          const url = (req.originalUrl ?? '/').split('?')[0] ?? '/';
          const want = url.replace(/^\//, '').replace(/(^|\/)$/, '$1index.html');
          const p = all.find((q) => q.path === want) ?? all.find((q) => q.path === '404.html');
          if (!p) return next();
          res.statusCode = p.page === 'missing' ? 404 : 200;
          res.setHeader('Content-Type', 'text/html');
          void server.transformIndexHtml(url, render(p.page, p.lang)).then((h) => res.end(h));
        });
      };
    },
    // the preview server answers like static hosting does: unknown addresses get 404.html
    configurePreviewServer(server) {
      const dist = resolve(import.meta.dirname, 'dist');
      return () => {
        server.middlewares.use((req, res) => {
          const url = (req.originalUrl ?? '/').split('?')[0] ?? '/';
          const page = resolve(dist, `.${url.replace(/\/$/, '/index.html')}`);
          const found = page.startsWith(dist) && page.endsWith('.html') && existsSync(page);
          res.statusCode = found ? 200 : 404;
          res.setHeader('Content-Type', 'text/html');
          res.end(readFileSync(found ? page : resolve(dist, '404.html')));
        });
      };
    },
  };
}

export default defineConfig({
  base: './',
  appType: 'mpa',
  plugins: [pages()],
  server: { port: 5106, strictPort: true },
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: Object.fromEntries(
        all.map((p) => [p.path.replace(/\W+/g, '-'), resolve(import.meta.dirname, p.path)]),
      ),
    },
  },
});
