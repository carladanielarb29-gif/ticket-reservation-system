import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Pin the timezone so date formatting in tests doesn't depend on whoever runs them.
process.env.TZ = 'UTC';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, host: true },
  preview: { port: 5173, host: true },
  build: {
    rollupOptions: {
      output: {
        // Vendor code changes far less often than ours, so give it its own cacheable chunks.
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          mui: ['@mui/material', '@emotion/react', '@emotion/styled'],
          state: ['@reduxjs/toolkit', 'react-redux', 'react-hook-form', 'zod'],
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    restoreMocks: true,
  },
});
