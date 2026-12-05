import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  // Resolves the path aliases declared in tsconfig.json, including the ones
  // added by `nest g library`.
  plugins: [tsconfigPaths()],
  // Shared schemas from source, no build needed.
  resolve: { alias: { '@quizzem/shared': fileURLToPath(new URL('../shared/src/index.ts', import.meta.url)) } },
  test: {
    globals: true,
    root: './',
    include: ['**/*.spec.ts'],
  },
});
