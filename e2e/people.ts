import { readFileSync } from 'node:fs';
import { Browser, expect, Page } from '@playwright/test';
import { fmtDate } from '../packages/shared/dist';
import { CONSOLE, MOBILE } from '../playwright.config';

export const PASSWORD = 'Password123!';
export const CARD = '4242424242424242';
export const DECLINED = '4000000000000002';

/** Screens stay mounted behind the one on top, so a test always means the last visible match. */
export const on = (page: Page, id: string) => page.getByTestId(id).filter({ visible: true }).last();
export const tap = (page: Page, id: string) => on(page, id).click();
export const type = (page: Page, id: string, text: string) => on(page, id).fill(text);
export const text = (page: Page, value: string | RegExp) => page.getByText(value).filter({ visible: true }).last();
export const press = (page: Page, label: string | RegExp) => page.getByRole('button', { name: label }).filter({ visible: true }).last().click();

export async function phone(browser: Browser, email?: string, password = PASSWORD) {
  const context = await browser.newContext({ viewport: { width: 402, height: 874 } });
  const page = await context.newPage();
  await page.goto(MOBILE, { timeout: 90_000 });
  if (email) await logIn(page, email, password);
  return page;
}
export async function logIn(page: Page, email: string, password = PASSWORD) {
  await on(page, 'email').fill(email, { timeout: 60_000 });
  await type(page, 'password', password);
  await tap(page, 'login-submit');
  await expect(on(page, 'tab-home')).toBeVisible();
}
export const open = (page: Page, path: string) => page.goto(MOBILE + path);

export async function desk(browser: Browser, role: 'admin' | 'doctor' | 'gate') {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 860 } })).newPage();
  await page.goto(CONSOLE);
  await page.getByLabel('Email').fill(`${role}@gezira.club`);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('navigation')).toBeVisible();
  return page;
}
export const visit = (page: Page, path: string) => page.goto(CONSOLE + path);

/** The admin finds one request in a list and decides on it. */
export async function review(page: Page, path: string, name: string | RegExp, action: string, note = '') {
  await visit(page, path);
  await page.getByRole('article', { name }).getByRole('button', { name: action }).click();
  const dialog = page.getByRole('dialog');
  if (note) await dialog.getByRole('textbox').fill(note);
  await dialog.getByRole('button', { name: action, exact: true }).click();
  await expect(dialog).toBeHidden();
}

export async function pay(page: Page, number = CARD) {
  await type(page, 'card-number', number);
  await type(page, 'card-expiry', '1230');
  await type(page, 'card-cvv', '123');
  await tap(page, 'pay-now');
}

export async function chooseBirthDate(page: Page, day: string) {
  await press(page, /^Date of birth/);
  const [date, month, year] = fmtDate(day).split(' ');
  await page.getByRole('button', { name: year, exact: true }).click();
  await page.getByRole('button', { name: month, exact: true }).click();
  await page.getByRole('button', { name: `${date} ${month} ${year}`, exact: true }).click();
}

export async function notified(page: Page, title: string | RegExp) {
  await open(page, '/notifications');
  await expect(page.getByTestId('notification').filter({ hasText: title }).first()).toBeVisible();
}

/** The last 6-digit code that was emailed to this address. */
export async function emailedCode(email: string) {
  let code: string | undefined;
  await expect.poll(() => {
    const mail = readFileSync('e2e/.api.log', 'utf8').split('To ').filter((m) => m.startsWith(`${email}:`)).at(-1);
    code = mail && /\b\d{6}\b/.exec(mail)?.[0];
    return code;
  }).toBeTruthy();
  return code!;
}
