import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base so the built app works from any static host path (e.g. GitHub Pages)
export default defineConfig({
  base: './',
  plugins: [react()],
  // Native file events were being missed on this machine, so the dev server kept serving stale
  // modules after edits. Polling notices every change.
  server: { watch: { usePolling: true, interval: 300 } },
});
