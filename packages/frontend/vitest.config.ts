import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/** Unit tests of the pure helpers (no browser): `pnpm test`. */
export default defineConfig({
  resolve: {
    alias: {
      "@quizzem/shared": fileURLToPath(new URL("../shared/src/index.ts", import.meta.url)),
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: { include: ["src/**/*.test.ts"], environment: "node" },
});
