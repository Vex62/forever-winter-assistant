import { defineConfig } from 'vitest/config';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  base: './',
  plugins: [
    vue(),
    // Vite inyecta estilos en línea solo en desarrollo
    { name: 'csp', apply: 'build', transformIndexHtml: (h) => h.replace(" 'unsafe-inline'", '') },
  ],
  define: { __VUE_OPTIONS_API__: 'false' },
  build: { target: 'es2022', sourcemap: false },
  // Solo en desarrollo: Steam no admite CORS (en Android la petición es nativa)
  server: { proxy: { '/steam': { target: 'https://api.steampowered.com', changeOrigin: true, rewrite: (p) => p.replace(/^\/steam/, '') } } },
  test: { environment: 'jsdom', include: ['tests/**/*.test.ts'] },
});
