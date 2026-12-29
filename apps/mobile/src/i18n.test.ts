import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('lists every text of the app. Run `pnpm i18n` when this fails', async () => {
  const { collect, FILE } = (await import('../../../scripts/i18n.mjs' as string)) as { collect: () => Record<string, string>; FILE: string };
  expect(JSON.parse(readFileSync(FILE, 'utf8'))).toEqual(collect());
});
