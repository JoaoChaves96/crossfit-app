/**
 * Journey 20 — a plan chosen when inviting is active the moment the athlete joins.
 *
 * The owner invites an existing account and picks "Unlimited" in the invite
 * form; the athlete logs in through the invite, joins, and sees the class
 * straight away. Without the plan they would have met the "No plan yet" notice
 * (journey 3's shape), so the class card on screen is the proof the plan landed.
 * The invite carries no plan until accepted, so the athlete had none before.
 */
import { expect, newActorPage, test } from '../fixtures';
import { loginAs, fillStable, visibleTestId } from '../helpers/auth';
import { openAthleteSchedule } from '../helpers/actions';
import { expectClassOnAthleteDay } from '../helpers/assert';
import { bookableDay } from '../helpers/dates';
import { seedClass, seedGym, seedUser } from '../helpers/seed';

test('an invite with a plan gives the athlete that plan on joining', async ({ page, browser }) => {
  const gym = await seedGym('j20-plan-at-invite');
  const invitee = await seedUser('j20-invitee', 'Dana');
  const day = bookableDay();
  const cls = await seedClass({ gym, date: day, capacity: 8 });

  await loginAs(page, gym.owner);
  await visibleTestId(page, 'nav-invites').click();
  await page.getByTestId('create-invite-btn').click();
  await fillStable(page.getByTestId('invite-email-input'), invitee.email);
  await page.getByTestId('invite-plan-select').click();
  await page.getByTestId(`invite-plan-option-${gym.plans.unlimited.id}`).click();
  await page.getByTestId('invite-send-btn').click();

  const linkText = page.getByTestId('invite-link-text');
  await expect(linkText).toBeVisible({ timeout: 20_000 });
  const token = ((await linkText.innerText()) ?? '').trim().split('/invite/')[1];
  expect(token).toBeTruthy();

  // The owner can see which plan the pending invite carries, also after a
  // reload (the list comes from the server, not from this page's memory).
  await page.reload();
  await expect(page.getByText(invitee.email)).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Plan: Unlimited')).toBeVisible();

  const actor = await newActorPage(browser);
  try {
    const athlete = actor.page;
    await loginAs(athlete, invitee);
    await athlete.goto(`/invite/${token}`);
    const joinBtn = visibleTestId(athlete, 'invite-join-btn');
    await expect(joinBtn).toBeVisible({ timeout: 20_000 });
    await joinBtn.click();

    await openAthleteSchedule(athlete);
    await expectClassOnAthleteDay(athlete, cls.id, day);
    await expect(athlete.getByTestId('no-plan-notice')).toHaveCount(0);
  } finally {
    await actor.close();
  }
});
