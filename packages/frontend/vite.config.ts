import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const backend = `http://localhost:${process.env.BACKEND_PORT ?? 3000}`;

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
  ],
  resolve: {
    // Resolve the "@/*" alias from tsconfig "paths"
    tsconfigPaths: true,
  },
  server: {
    // Reachable from phones on the LAN; /ws and /api go to the backend.
    host: true,
    proxy: {
      "/ws": { target: backend, ws: true },
      "/api": backend,
      "/media": backend,
    },
  },
});
