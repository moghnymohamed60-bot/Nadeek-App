import { expect, test } from '@playwright/test';
import { addDays, SWITCH_DOCUMENTS, ymdOf } from '../packages/shared/dist';
import { chooseBirthDate, CARD, DECLINED, desk, emailedCode, logIn, notified, on, open, PASSWORD, pay, phone, press, review, tap, text, type, visit } from './people';

const today = ymdOf(new Date());
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

test('1. signs up with the member ID and an emailed code, then logs in', async ({ browser }) => {
  const email = 'layla.hassan@gezira.club';
  const page = await phone(browser);
  await tap(page, 'signup-link');
  await type(page, 'membershipNo', '204518');
  await type(page, 'email', 'haya.tanany@gezira.club');
  await tap(page, 'verify-membership');
  await expect(text(page, /already registered/)).toBeVisible();
  await type(page, 'membershipNo', '204540');
  await type(page, 'email', email);
  await tap(page, 'verify-membership');
  await expect(on(page, 'otp')).toBeVisible();
  await type(page, 'otp', await emailedCode(email));
  await tap(page, 'otp-submit');
  await expect(text(page, 'Layla Hassan')).toBeVisible();
  await type(page, 'new-password', PASSWORD);
  await type(page, 'repeat-password', PASSWORD);
  await tap(page, 'create-account');
  await press(page, 'Go to log in');
  await logIn(page, email);
  await expect(text(page, /Layla/)).toBeVisible();
});

test('1b. refuses a wrong password and changes it with an emailed code', async ({ browser }) => {
  const email = 'mona.adel@gezira.club';
  const page = await phone(browser);
  await type(page, 'email', email);
  await type(page, 'password', 'Wrong123!');
  await tap(page, 'login-submit');
  await expect(page.getByRole('alert').filter({ visible: true }).last()).toBeVisible();
  await tap(page, 'forgot');
  await type(page, 'email', email);
  await tap(page, 'send-reset');
  await tap(page, 'have-code');
  await type(page, 'reset-code', await emailedCode(email));
  await type(page, 'new-password', 'NewPassword1!');
  await type(page, 'repeat-password', 'NewPassword1!');
  await tap(page, 'reset-submit');
  await press(page, 'Go to log in');
  await logIn(page, email, 'NewPassword1!');
});

test('2. books Padel Court 1, pays, blocks the hour for others and cancels', async ({ browser }) => {
  const day = addDays(today, 3);
  const page = await phone(browser, 'haya.tanany@gezira.club');
  await tap(page, 'tab-services');
  await open(page, '/book');
  await tap(page, 'court-Padel Court 1');
  await tap(page, `day-${day}`);
  await tap(page, 'slot-18');
  const times = page.url();
  await tap(page, 'continue');
  await tap(page, 'pay-confirm');
  await pay(page, '4242424242424241');
  await expect(text(page, 'Check your card details')).toBeVisible();
  await tap(page, 'pay-again');
  await pay(page, DECLINED);
  await expect(text(page, 'Payment was not completed')).toBeVisible();
  await tap(page, 'pay-again');
  await pay(page);
  await expect(text(page, 'Your court is booked')).toBeVisible();

  const other = await phone(browser, 'omar.adel@gezira.club');
  await other.goto(times);
  await tap(other, `day-${day}`);
  await expect(on(other, 'slot-18')).toHaveAccessibleName(/Booked/);

  await press(page, 'Manage booking');
  await expect(on(page, 'booking-status')).toHaveText('Confirmed booking');
  const booking = page.url();
  await open(page, '/payments');
  await expect(text(page, /Padel Court 1/)).toBeVisible();
  await page.goto(booking);
  await tap(page, 'cancel-booking');
  await tap(page, 'dialog-confirm');
  await expect(on(page, 'booking-status')).toHaveText('Cancelled');
  await notified(page, 'Booking confirmed');
  await notified(page, 'Booking cancelled');
  await other.reload();
  await tap(other, `day-${day}`);
  await expect(on(other, 'slot-18')).toHaveAccessibleName(/Available/);
});

test('3. adds a child, registers them in Football U12, and the admin approves', async ({ browser }) => {
  const page = await phone(browser, 'ahmed.tanany@gezira.club');
  await open(page, '/family');
  await tap(page, 'add-family');
  await type(page, 'identifier', '204519');
  await chooseBirthDate(page, '2015-08-22');
  await tap(page, 'verify');
  await expect(text(page, 'Youssef Tanany')).toBeVisible();
  await press(page, 'Child');
  await tap(page, 'add-confirm');
  await expect(text(page, 'Youssef Tanany was added')).toBeVisible();

  await open(page, '/register');
  await tap(page, 'sport-football');
  await tap(page, 'team-Under 12');
  await press(page, 'Youssef');
  await tap(page, 'guardian');
  await tap(page, 'send-request');
  await press(page, 'View request status');
  await expect(on(page, 'registration-status')).toHaveText('Awaiting club admin review');
  const status = page.url();

  const admin = await desk(browser, 'admin');
  await review(admin, '/admin/registrations', /Youssef Tanany/, 'Approve');
  await review(admin, '/admin/families', /Youssef Tanany/, 'Confirm link');
  await page.goto(status);
  await expect(on(page, 'registration-status')).toHaveText('Approved');
  await notified(page, /Registration/);
});

test('3b. says that a team is full and that a member is already registered', async ({ browser }) => {
  const page = await phone(browser, 'haya.tanany@gezira.club');
  for (const [team, label] of [['Under 18', 'Team full'], ['Under 16', 'Already registered']] as const) {
    await open(page, '/register');
    await page.getByRole('button', { name: 'Your sport, Basketball' }).click();
    await tap(page, `team-${team}`);
    await expect(on(page, 'send-request')).toHaveText(label);
    await expect(on(page, 'send-request')).toBeDisabled();
  }
});

test('4. invites a visitor whose pass works once, on its own day, until it is cancelled', async ({ browser }) => {
  const page = await phone(browser, 'haya.tanany@gezira.club');
  const invite = async (name: string, day: string) => {
    await open(page, '/visitors/new');
    await type(page, 'visitorName', name);
    await chooseBirthDate(page, '1985-02-10');
    await type(page, 'visitorPhone', '01001234567');
    await tap(page, `day-${day}`);
    await tap(page, 'send-invite');
    await expect(on(page, 'invite-status')).toBeVisible();
    return page.url();
  };
  const admin = await desk(browser, 'admin');
  const gate = await desk(browser, 'gate');
  /** The code in the QR picture. The app gets it from the API, so the test reads that answer. */
  const token = async (url: string) => {
    const answer = page.waitForResponse((r) => /\/api\/v1\/visitors\/[0-9a-f-]{36}$/.test(r.url()) && r.request().method() === 'GET');
    await page.goto(url);
    return (await (await answer).json()).qrToken as string;
  };
  const check = async (code: string) => {
    await gate.getByLabel(/hand scanner/).fill(code);
    await gate.getByRole('button', { name: 'Check pass' }).click();
  };

  const first = await invite('Karim Fouad', today);
  await review(admin, '/admin/visitors', 'Karim Fouad', 'Approve date');
  const code = await token(first);
  await tap(page, 'view-qr');
  await expect(on(page, 'qr')).toBeVisible();
  const guest = await (await browser.newContext()).newPage();
  await visit(guest, `/pass/${code}`);
  await expect(guest.getByRole('img', { name: 'QR pass' })).toBeVisible();
  await check(code);
  await gate.getByRole('button', { name: 'Allow entry' }).click();
  await expect(gate.getByRole('status')).toContainText('Karim Fouad may enter');
  await check(code);
  await expect(gate.getByText('Do not let in')).toBeVisible();
  await page.goto(first);
  await expect(on(page, 'invite-status')).toHaveText(/completed/i);
  await notified(page, 'Your visitor has arrived');

  const later = await invite('Sara Fathy', addDays(today, 2));
  await review(admin, '/admin/visitors', 'Sara Fathy', 'Approve date');
  const early = await token(later);
  await check(early);
  await expect(gate.getByText('Do not let in')).toBeVisible();
  await tap(page, 'cancel-invite');
  await tap(page, 'dialog-confirm');
  await expect(text(page, 'Your invitation request was cancelled')).toBeVisible();
  await visit(guest, `/pass/${early}`);
  await expect(guest.getByRole('alert').filter({ hasText: /cancel/i })).toBeVisible();

  const refused = await invite('Tamer Hosny', addDays(today, 1));
  await review(admin, '/admin/visitors', 'Tamer Hosny', 'Reject', 'The club is closed that day');
  await page.goto(refused);
  await expect(text(page, 'The club is closed that day')).toBeVisible();
});

test('5. switches an adult to a main membership with 8 documents', async ({ browser }) => {
  const page = await phone(browser, 'omar.adel@gezira.club');
  await open(page, '/membership');
  await tap(page, 'switch');
  let n = 0;
  for (const kind of SWITCH_DOCUMENTS) {
    const chooser = page.waitForEvent('filechooser');
    await tap(page, `upload-${kind}`);
    await (await chooser).setFiles({ name: `${kind}.png`, mimeType: 'image/png', buffer: png });
    await expect(on(page, 'attached')).toContainText(`${++n} of 8`);
  }
  await tap(page, 'confirm');
  await tap(page, 'submit');
  await expect(text(page, 'Under review')).toBeVisible();
  const request = page.url();
  const admin = await desk(browser, 'admin');
  await visit(admin, '/admin/switches');
  await admin.getByRole('button', { name: 'Birth certificate' }).click();
  await expect(admin.getByRole('dialog').getByRole('img')).toBeVisible();
  await review(admin, '/admin/switches', 'Omar Adel', 'Approve');
  await page.goto(request);
  await expect(text(page, 'You are now a main member')).toBeVisible();
  await open(page, '/membership');
  await expect(text(page, 'Main member')).toBeVisible();
  await notified(page, /main member/i);
});

test('5b. keeps the switch form closed for a member under 21', async ({ browser }) => {
  const page = await phone(browser, 'haya.tanany@gezira.club');
  await open(page, '/membership/switch');
  await expect(text(page, 'This is available from age 21.')).toBeVisible();
});

test('6. renews by card, and at the club after the admin has the money', async ({ browser }) => {
  const page = await phone(browser, 'ahmed.tanany@gezira.club');
  await open(page, '/membership/renew');
  const row = on(page, 'renew-204515');
  await expect(row).toHaveAttribute('aria-checked', /true|false/);
  const before = await row.innerText();
  if ((await row.getAttribute('aria-checked')) === 'false') await row.click();
  await tap(page, 'continue');
  await tap(page, 'pay-confirm');
  await pay(page, CARD);
  await expect(text(page, /membership renewed/)).toBeVisible();
  await open(page, '/membership/renew');
  await expect(on(page, 'renew-204515')).toContainText('Valid until');
  const year = (t: string) => Number(/Valid until .*?(\d{4})/.exec(t)![1]);
  expect(year(await on(page, 'renew-204515').innerText())).toBe(year(before) + 1);
  await notified(page, 'Membership renewed');

  await open(page, '/membership/renew');
  if ((await on(page, 'renew-204515').getAttribute('aria-checked')) === 'false') await tap(page, 'renew-204515');
  await tap(page, 'continue');
  await tap(page, 'method-CLUB');
  await tap(page, 'pay-confirm');
  await expect(text(page, 'Pay at the club desk')).toBeVisible();
  const admin = await desk(browser, 'admin');
  await visit(admin, '/admin/payments');
  await admin.getByRole('button', { name: 'Payment received' }).first().click();
  await admin.getByRole('button', { name: 'Yes, received' }).click();
  await expect(admin.getByRole('dialog')).toBeHidden();
  await open(page, '/membership/renew');
  await expect.poll(async () => year(await on(page, 'renew-204515').innerText())).toBe(year(before) + 2);
});

test('9. books a trip with a guest', async ({ browser }) => {
  const page = await phone(browser, 'haya.tanany@gezira.club');
  await open(page, '/trips');
  await tap(page, 'trip-Alexandria');
  await tap(page, 'book-trip');
  await type(page, 'guest-id', '204516');
  await tap(page, 'guest-verify');
  await expect(on(page, 'passenger-204516')).toBeVisible();
  await tap(page, 'pay-confirm');
  await pay(page);
  await expect(text(page, 'You’re all set')).toBeVisible();
  await notified(page, 'Trip booking confirmed');
});

test('10. gets the news that the admin posts, and a new court price', async ({ browser }) => {
  const admin = await desk(browser, 'admin');
  await visit(admin, '/admin/announcements');
  await admin.getByRole('button', { name: 'Post an announcement' }).click();
  const dialog = admin.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.locator('.error').first()).toBeVisible();
  await dialog.getByLabel('Title').fill('Pool closed on Sunday');
  await dialog.getByLabel('Summary').fill('The pool closes for cleaning.');
  await dialog.getByLabel('Full text').fill('The pool closes for cleaning and opens again on Monday morning.');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  const page = await phone(browser, 'haya.tanany@gezira.club');
  await expect(text(page, 'Pool closed on Sunday')).toBeVisible();
  await notified(page, /Pool closed on Sunday/);

  await visit(admin, '/admin/courts');
  await admin.getByRole('article').filter({ hasText: 'Padel Court 2' }).getByRole('button', { name: 'Edit' }).click();
  await dialog.getByLabel('Price per hour').fill('450');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(admin.getByRole('article').filter({ hasText: 'Padel Court 2' })).toContainText('450');
});
