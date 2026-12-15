import babel from '@rolldown/plugin-babel';
import tailwindcss from '@tailwindcss/vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const backend = `http://localhost:${process.env.BACKEND_PORT ?? 3000}`;

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), babel({ presets: [reactCompilerPreset()] }), tailwindcss()],
  resolve: {
    // Resolve the "~/*" alias from tsconfig "paths"
    tsconfigPaths: true,
  },
  // so it is reachable from phones on the same network
  server: {
    host: true,
    proxy: {
      // xfwd: pass the client IP on, so the backend rate-limits per device
      '/api': { target: backend, xfwd: true },
      // '/ws': { target: backend, ws: true },
      // '/media': backend,
    },
  },
});
