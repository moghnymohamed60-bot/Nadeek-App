import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

// Nest reads the decorator metadata that SWC writes. Vite's own transform leaves it out.
export default defineConfig({
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: { include: ['src/**/*.spec.ts'] },
});
