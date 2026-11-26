import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Untuk GitHub Pages: base path = nama repository
  // Ganti 'warmindo-bekawan' dengan nama repo GitHub kamu
  base: process.env.GITHUB_PAGES === 'true' ? '/warmindo-bekawan/' : '/',
  server: { port: 5173, proxy: { '/api': 'http://localhost:4000' } },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
