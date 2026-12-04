import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: true, // lytt på alle nettverkskort, så mobilen på samme wifi kan koble til
    port: 5173,
  },
  preview: {
    host: true,
    port: 4173,
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 6000, // Rapier-WASM er innebygd i JS-fila, så den blir stor
  },
});
