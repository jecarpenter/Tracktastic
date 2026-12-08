import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Relative base so the built app works from any static host path (e.g. GitHub Pages)
  base: './',
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // Native file events were being missed on this machine, so the dev server kept serving stale
  // modules after edits. Polling notices every change.
  server: { watch: { usePolling: true, interval: 300 } },
  test: { include: ['src/**/*.test.ts', 'worker/src/**/*.test.ts'] },
});
