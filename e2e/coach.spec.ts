import { expect, test } from '@playwright/test';
import { addDays, ymdOf } from '../packages/shared/dist';
import { desk, notified, on, open, phone, press, tap, text, type, visit } from './people';

const COACH = 'ahmed.samir@coach.gezira.club';
const HAYA = 'haya.tanany@gezira.club';
test.describe.configure({ mode: 'serial' });

test('7. adds a session, marks attendance, rates a player and records a result', async ({ browser }) => {
  const page = await phone(browser, COACH);
  await open(page, `/coach/sessions/new?date=${addDays(ymdOf(new Date()), 9)}&type=COURT`);
  await type(page, 'title', 'Free throw morning');
  await type(page, 'place', 'Indoor Hall 2');
  await type(page, 'drill', 'Free throw routine');
  await tap(page, 'add-drill');
  await tap(page, 'save-session');
  await expect(text(page, 'Session added')).toBeVisible();

  await open(page, '/coach/attendance');
  await tap(page, 'mark-all');
  await page.getByTestId(/^ABSENT-/).first().click();
  await tap(page, 'save-attendance');
  await expect(text(page, 'Attendance saved')).toBeVisible();

  await open(page, '/coach/players');
  await tap(page, 'player-Haya Tanany');
  for (const id of ['effort-5', 'skill-4', 'teamwork-5']) await tap(page, id);
  await type(page, 'comment', 'Great work on the left side.');
  await tap(page, 'save-analytics');
  await expect(text(page, /Analytics saved|Rating saved/)).toBeVisible();

  await open(page, '/coach/results');
  await tap(page, 'record-result');
  await type(page, 'score-us', '70');
  await type(page, 'score-them', '64');
  await tap(page, 'save-result');
  if (await on(page, 'dialog-confirm').isVisible({ timeout: 2000 }).catch(() => false)) await tap(page, 'dialog-confirm');
  await expect(text(page, 'Result saved')).toBeVisible();

  const player = await phone(browser, HAYA);
  await open(player, '/standings');
  await expect(text(player, /70\s*[–-]\s*64/)).toBeVisible();
  await open(player, '/dashboard');
  await expect(text(player, /Great work on the left side/)).toBeVisible();
  await notified(player, 'New session');
  await notified(player, 'New feedback from your coach');
});

test('8. follows an injury from the coach to the doctor to the player and back', async ({ browser }) => {
  const coach = await phone(browser, COACH);
  await open(coach, '/coach/players');
  await tap(coach, 'player-Haya Tanany');
  const profile = coach.url();
  await tap(coach, 'report-injury');
  await coach.getByTestId(/^area-/).first().click();
  await tap(coach, 'pain-6');
  await type(coach, 'what', 'Fell during the last drill.');
  await tap(coach, 'send-injury');
  await expect(text(coach, 'Sent to the doctor')).toBeVisible();

  const doctor = await desk(browser, 'doctor');
  await doctor.getByRole('link', { name: /Haya Tanany/ }).click();
  await expect(doctor.getByText('Fell during the last drill.')).toBeVisible();
  await doctor.getByRole('button', { name: 'Send to the player' }).click();
  await expect(doctor.getByText(/Fill in every field/)).toBeVisible();
  await doctor.getByLabel('Diagnosis').fill('Wrist sprain, grade 1');
  await doctor.getByLabel('Short message to the player').fill('Rest your wrist');
  await doctor.getByLabel('Explain it in simple words').fill('A ligament was stretched. It heals with rest.');
  await doctor.locator('[name=task-0]').fill('Ice your wrist');
  await doctor.locator('[name=how-0]').fill('15 minutes, wrapped in a towel');
  await doctor.getByLabel('Avoid (one per line)').fill('Ball training\nLifting');
  await doctor.getByRole('button', { name: 'Save draft' }).click();
  await expect(doctor.getByRole('status')).toContainText('Draft saved');
  await doctor.getByRole('button', { name: 'Send to the player' }).click();
  await expect(doctor.getByRole('status')).toContainText('The plan was sent');

  const player = await phone(browser, HAYA);
  await notified(player, 'Your recovery plan is ready');
  await open(player, '/recovery');
  await expect(text(player, /Ice your wrist/)).toBeVisible();
  await tap(player, 'confirm-plan');
  await expect(on(player, 'confirm-plan')).toBeHidden();
  await open(player, '/recovery');
  await type(player, 'question', 'Can I swim?');
  await tap(player, 'send-question');
  await expect(text(player, 'Can I swim?')).toBeVisible();

  await coach.goto(profile);
  await expect(text(coach, 'Medical hold')).toBeVisible();
  await expect(coach.getByText(/sprain/)).toHaveCount(0);

  await doctor.reload();
  await expect(doctor.getByText('Read and confirmed')).toBeVisible();
  await doctor.getByLabel('Your answer').fill('Yes, after 10 days.');
  await doctor.getByRole('button', { name: 'Send answer' }).click();
  await expect(doctor.getByText('Yes, after 10 days.')).toBeVisible();
  await notified(player, 'The doctor answered your question');
  await doctor.getByRole('button', { name: 'Clear to train' }).click();
  await doctor.getByRole('dialog').getByRole('button', { name: 'Clear to train' }).click();
  await expect(doctor.getByRole('dialog')).toBeHidden();
  await coach.reload();
  await expect(text(coach, 'Cleared to train')).toBeVisible();
});

test('8b. keeps every role on its own pages', async ({ browser }) => {
  const doctor = await desk(browser, 'doctor');
  await visit(doctor, '/admin');
  await expect(doctor.getByRole('heading', { name: 'Injury inbox' })).toBeVisible();
  const staff = await phone(browser);
  await type(staff, 'email', 'admin@gezira.club');
  await type(staff, 'password', 'Password123!');
  await tap(staff, 'login-submit');
  await expect(text(staff, /use the club console/)).toBeVisible();
  const coach = await phone(browser, COACH);
  await open(coach, '/recovery');
  await expect(on(coach, 'tab-home')).toBeVisible();
});
