import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // works at the web root or under a sub-path
  build: { target: 'es2022', assetsDir: 'assets', sourcemap: false },
  server: { port: 5173 },
});
