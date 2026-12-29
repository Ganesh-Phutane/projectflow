import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';

// The browser talks only to this dev server; /api is proxied to the NestJS backend, so the
// SameSite=Strict refresh cookie is first-party and no CORS is involved in development.
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: {
    rollupOptions: {
      output: {
        // Stable vendor chunks cache well across deployments; recharts is by far the largest dependency.
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          charts: ['recharts'],
          data: ['@tanstack/react-query', 'react-hook-form', 'zod', '@hookform/resolvers'],
        },
      },
    },
  },
  server: { port: 5173, proxy: { '/api': { target: process.env.API_URL ?? 'http://localhost:3000' } } },
  preview: { port: 5173, proxy: { '/api': { target: process.env.API_URL ?? 'http://localhost:3000' } } },
});
