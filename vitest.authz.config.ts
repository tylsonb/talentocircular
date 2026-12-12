import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

// Harness de autorización contra el sandbox desplegado (TC-006.4/006.5).
// NO corre con `npm run test` ni en CI: requiere `amplify_outputs.json`
// generado por `ampx sandbox` y credenciales del perfil tbellodev.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/authz/**/*.test.ts'],
    testTimeout: 120_000,
    hookTimeout: 180_000,
    // Las llamadas a AWS (crear usuarios, sembrar datos) son lentas; en serie.
    pool: 'forks',
    poolOptions: { forks: { singleFork: true } },
    fileParallelism: false,
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
});
