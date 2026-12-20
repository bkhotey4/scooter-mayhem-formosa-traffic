import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { createHash } from 'node:crypto';

// Writes dist/sw.js: the offline service worker with every built file in its precache list.
// The version is a hash of the file list + contents, so each deploy replaces the old cache.
function pwaServiceWorker() {
  let outDir = 'dist';
  return {
    name: 'pwa-service-worker',
    apply: 'build',
    configResolved(cfg) { outDir = cfg.build.outDir; },
    closeBundle() {
      const files = [];
      const walk = (dir) => {
        for (const name of readdirSync(dir)) {
          const full = join(dir, name);
          if (statSync(full).isDirectory()) walk(full);
          else files.push(full);
        }
      };
      walk(outDir);
      const hash = createHash('sha256');
      const urls = [];
      for (const full of files.sort()) {
        const rel = relative(outDir, full).split(sep).join('/');
        if (rel === 'sw.js' || rel.endsWith('.md') || rel.endsWith('.svg') && rel.startsWith('icons/')) continue;
        hash.update(rel).update(readFileSync(full));
        urls.push('./' + rel);
      }
      urls.unshift('./');
      const template = readFileSync(fileURLToPath(new URL('./src/pwa/sw.template.js', import.meta.url)), 'utf8');
      const sw = template
        .replace('__VERSION__', hash.digest('hex').slice(0, 12))
        .replace('__PRECACHE__', JSON.stringify(urls, null, 2));
      writeFileSync(join(outDir, 'sw.js'), sw);
    }
  };
}

export default defineConfig({
  plugins: [pwaServiceWorker()],
  base: './', // Enables seamless deployment to GitHub Pages / Cloudflare Workers
  build: {
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      input: {
        game: fileURLToPath(new URL('./index.html', import.meta.url)),
        tour: fileURLToPath(new URL('./tour.html', import.meta.url)),
        showroom: fileURLToPath(new URL('./showroom.html', import.meta.url))
      },
      output: {
        manualChunks(id) {
          if (id.includes('three')) {
            return 'three-vendor';
          }
        }
      }
    }
  },
  server: {
    port: 3000,
    host: true
  }
});
