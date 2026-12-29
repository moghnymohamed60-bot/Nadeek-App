import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');

it('uses the same colours as the mobile app', () => {
  const css = [...read('./app/globals.css').matchAll(/--(\w+): (#[0-9A-F]{6});/g)];
  const tokens = read('../../../packages/ui/src/tokens.ts');
  expect(css.length).toBeGreaterThan(10);
  for (const [, name, value] of css) expect(tokens).toContain(`  ${name}: '${value}',`);
});
