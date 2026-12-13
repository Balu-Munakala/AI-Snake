import { existsSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const asset = path => new URL(path, import.meta.url);
const scripts = JSON.parse(readFileSync(asset('frontend/game-scripts.json'), 'utf8'));
const sounds = ['w', 'a', 's', 'd'].map(key => `sounds/${key}.wav`);

export default defineConfig({
  base: './',
  optimizeDeps: { entries: ['index.html'] },
  plugins: [{
    name: 'snake-runtime-assets',
    apply: 'build',
    generateBundle() {
      for (const path of [...scripts, ...sounds.filter(path => existsSync(asset(path)))]) {
        this.emitFile({ type: 'asset', fileName: path, source: readFileSync(asset(path)) });
      }
    }
  }]
});
