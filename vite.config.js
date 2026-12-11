import { defineConfig } from 'vite';

// Relative Pfade, damit die gebaute Seite offline aus der APK (file/https-Schema von Capacitor) läuft.
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 2000,
    target: 'es2020'
  },
  server: { host: true }
});
