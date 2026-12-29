// Writes every English text of the mobile app to packages/ui/src/i18n/en.json. Usage: pnpm i18n
// To add Arabic, copy en.json to ar.json, translate the values and register it in index.ts.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = fileURLToPath(new URL('..', import.meta.url));
export const FILE = join(root, 'packages/ui/src/i18n/en.json');
/** Constants whose texts reach tr() through a variable. */
const LISTS = ['AREAS', 'ACTIONS', 'WEEK'];
/** Short words that come from a calculation or from the API: results, payment groups and skills. */
const EXTRA = ['W', 'L', 'D', 'Court bookings', 'Membership', 'Trips', 'Effort', 'Skill', 'Teamwork', 'Attendance'];

const files = (dir) => readdirSync(join(root, dir), { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && /\.tsx?$/.test(f.name) && !/\.test\.|\.d\.ts/.test(f.name)).map((f) => join(f.parentPath, f.name));

export function collect() {
  const found = new Set(EXTRA);
  const strings = (node) => {
    if (ts.isStringLiteralLike(node) && !node.text.startsWith('/')) found.add(node.text);
    else ts.forEachChild(node, strings);
  };
  for (const file of [...files('apps/mobile/app'), ...files('apps/mobile/src'), ...files('packages/ui/src'), join(root, 'packages/shared/src/schemas.ts')]) {
    const visit = (node) => {
      if (ts.isCallExpression(node) && node.expression.getText(source) === 'tr' && node.arguments[0]) {
        const text = node.arguments[0];
        if (ts.isStringLiteralLike(text)) found.add(text.text);
        else if (ts.isConditionalExpression(text)) [text.whenTrue, text.whenFalse].forEach(strings);
      }
      if (ts.isPropertyAssignment(node) && ['label', 'short'].includes(node.name.getText(source))) {
        if (ts.isStringLiteralLike(node.initializer)) found.add(node.initializer.text);
      }
      if (ts.isVariableDeclaration(node) && LISTS.includes(node.name.getText(source)) && node.initializer) {
        // The names of the properties are not texts, only their values are.
        if (ts.isObjectLiteralExpression(node.initializer)) node.initializer.properties.forEach((p) => strings(p.initializer));
        else strings(node.initializer);
      }
      if (file.endsWith('schemas.ts') && ts.isStringLiteralLike(node) && /^[A-Z].* /.test(node.text)) found.add(node.text);
      ts.forEachChild(node, visit);
    };
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    visit(source);
  }
  return Object.fromEntries([...found].sort((a, b) => (a < b ? -1 : 1)).map((t) => [t, t]));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const texts = collect();
  writeFileSync(FILE, `${JSON.stringify(texts, null, 2)}\n`);
  console.log(`${Object.keys(texts).length} texts`);
}
