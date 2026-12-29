// node shot.tmp.mjs email out.png path[|click selector or text][@full] ... : logs in once and photographs screens side by side
import { chromium } from '@playwright/test';
const [email, out, ...paths] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'msedge' });
const ctx = await b.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 1 });
const p = await ctx.newPage(); const errs = [];
p.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 300))); p.on('pageerror', (e) => errs.push('PAGE ' + e.message.slice(0, 400)));
await p.goto('http://localhost:3102/', { waitUntil: 'load', timeout: 90000 });
const imgs = []; const snap = async () => imgs.push((await p.screenshot()).toString('base64'));
if (email !== '-') { await p.getByTestId('email').fill(email, { timeout: 30000 }); await p.getByTestId('password').fill('Password123!'); await p.getByTestId('login-submit').click(); try { await p.getByTestId('tab-home').first().waitFor({ timeout: 60000 }); } catch (e) { console.log('LOGIN FAIL', p.url(), errs.join('\n')); await p.screenshot({ path: out }); await b.close(); process.exit(1); } await p.waitForTimeout(900); }
for (const spec of paths) {
  const [raw, ...clicks] = spec.split('|'); const full = raw.endsWith('@full'); const path = raw.replace('@full', '');
  if (path) { await p.goto('http://localhost:3102' + path, { waitUntil: 'load' }); await p.waitForTimeout(2200); }
  for (const c of clicks) {
    try { if (c.startsWith('#')) await p.getByTestId(c.slice(1)).last().click({ timeout: 5000 }); else if (c.startsWith('fill:')) { const [, id, v] = c.split(':'); await p.getByTestId(id).last().fill(v); } else await p.getByText(c, { exact: true }).last().click({ timeout: 5000 }); } catch (e) { errs.push(`CLICK ${c}: ${e.message.split('\n')[0]}`); }
    await p.waitForTimeout(900);
  }
  if (full) {
    const h = await p.evaluate(() => Math.max(...[...document.querySelectorAll('*')].filter((e) => e.scrollHeight > e.clientHeight + 5 && getComputedStyle(e).overflowY !== 'visible' && getComputedStyle(e).overflowY !== 'hidden').map((e) => e.scrollHeight), 874));
    const parts = Math.min(5, Math.ceil(h / 860)); await p.setViewportSize({ width: 402, height: Math.min(h + 100, 4300) }); await p.waitForTimeout(500); 
    for (let i = 0; i < parts; i++) imgs.push((await p.screenshot({ clip: { x: 0, y: i * 860, width: 402, height: 874 } }).catch(() => Buffer.alloc(0))).toString('base64'));
    await p.setViewportSize({ width: 402, height: 874 });
  } else await snap();
}
const q = await b.newPage({ viewport: { width: imgs.length * 408, height: 874 } });
await q.setContent(`<body style="margin:0;display:flex;gap:6px;background:#777">${imgs.map((i) => `<img width=402 src="data:image/png;base64,${i}">`).join('')}`); await q.waitForTimeout(300);
await q.screenshot({ path: out }); await b.close(); console.log([...new Set(errs)].slice(0, 12).join('\n') || 'no errors');
