import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Ionic 9 exposes standalone components directly. Let Vite resolve their ESM imports.
  test: {
    server: {
      deps: {
        inline: [/^@ionic\/angular/, /^@ionic\/core/],
      },
    },
  },
});
