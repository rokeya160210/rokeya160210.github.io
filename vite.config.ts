import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // Relative addresses work at username.github.io and at username.github.io/repository/ alike.
  base: './',
  plugins: [react(), tailwindcss()],
});
