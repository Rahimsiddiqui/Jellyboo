import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {createHash} from 'node:crypto';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }

          const collectFiles = (directory: string): string[] =>
            fs.readdirSync(directory, {withFileTypes: true}).flatMap((entry) => {
              const entryPath = path.join(directory, entry.name);
              return entry.isDirectory() ? collectFiles(entryPath) : [entryPath];
            });
          const allFiles = collectFiles(distDir)
            .filter((file) => path.relative(distDir, file) !== 'sw.js')
            .sort();
          const indexPath = path.resolve(distDir, 'index.html');
          const indexHtml = fs.readFileSync(indexPath, 'utf8');
          const precacheFiles = new Set([indexPath]);
          const resourceTags = indexHtml.match(/<(?:script|link)\b[^>]*>/gi) ?? [];
          for (const tag of resourceTags) {
            const resourceMatches = tag.matchAll(/\b(?:src|href)="([^"]+)"/gi);
            for (const match of resourceMatches) {
              const resourceUrl = new URL(match[1], 'https://jellyboo.local');
              if (resourceUrl.origin !== 'https://jellyboo.local') continue;
              const resourcePath = path.resolve(distDir, `.${decodeURIComponent(resourceUrl.pathname)}`);
              const relativePath = path.relative(distDir, resourcePath);
              if (!relativePath.startsWith('..') && fs.existsSync(resourcePath)) {
                precacheFiles.add(resourcePath);
              }
            }
          }
          const precacheUrls = Array.from(precacheFiles)
            .sort()
            .map((file) => `/${path.relative(distDir, file).split(path.sep).join('/')}`);
          const serviceWorkerTemplate = fs.readFileSync(
            path.resolve(__dirname, 'public/sw.js'),
            'utf8',
          );
          const buildHash = createHash('sha256');
          for (const file of allFiles) {
            buildHash.update(path.relative(distDir, file)).update(fs.readFileSync(file));
          }
          const buildId = buildHash.update(serviceWorkerTemplate).digest('hex').slice(0, 12);
          const serviceWorker = serviceWorkerTemplate
            .replace('__BUILD_ID__', buildId)
            .replace('__PRECACHE_URLS__', JSON.stringify(precacheUrls));
          fs.writeFileSync(path.resolve(distDir, 'sw.js'), serviceWorker);
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
