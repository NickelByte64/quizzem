import { networkInterfaces } from "node:os";
import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/** LAN IPv4 for the join URL on the screen view. `LAN_IP` overrides; prefers 192.168.x (skips WSL/VM adapters). */
function lanIp(): string {
  if (process.env.LAN_IP) return process.env.LAN_IP;
  const ips = Object.values(networkInterfaces())
    .flat()
    .filter((a) => a?.family === "IPv4" && !a.internal)
    .map((a) => a!.address);
  return ips.find((ip) => ip.startsWith("192.168.")) ?? ips[0] ?? "";
}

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
  define: {
    __LAN_IP__: JSON.stringify(lanIp()),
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
