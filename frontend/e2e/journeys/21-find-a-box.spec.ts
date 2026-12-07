/**
 * Journey 21 — a box is findable only while its owner lists it.
 *
 * A person with no gym opens Find a box from the no-gym screen and searches the
 * box's name. Nothing appears until the owner turns "List my box in search" on
 * and saves; once on, the box and the "ask this box to add you" line appear;
 * after the owner turns it off the same search finds nothing again. The search
 * comes from the server on every attempt, so the result changing is the proof
 * the owner's setting, not the page's memory, decides what is findable.
 */
import { expect, newActorPage, test } from '../fixtures';
import { loginAs, fillStable } from '../helpers/auth';
import { openOwnerSection } from '../helpers/actions';
import { seedGym, seedUser } from '../helpers/seed';

test('a box appears in search only while its owner lists it', async ({ page, browser }) => {
  const gym = await seedGym('j21-find-a-box');
  const seeker = await seedUser('j21-seeker', 'Sam');

  const actor = await newActorPage(browser);
  try {
    const person = actor.page;
    await loginAs(person, seeker);
    await person.getByTestId('no-gym-find-box-btn').click();
    const input = person.getByTestId('find-box-input');
    await fillStable(input, gym.name);
    await expect(
      person.getByText('No boxes found. Boxes only appear here when their owner lists them.'),
    ).toBeVisible({ timeout: 20_000 });

    // The owner lists the box.
    await loginAs(page, gym.owner);
    await openOwnerSection(page, 'settings');
    await page.getByTestId('settings-tab-profile').click();
    await page.getByTestId('gym-listed-on').click();
    const saved = page.waitForResponse(
      (r) => r.url().includes('/profile') && r.request().method() === 'PATCH',
    );
    await page.getByTestId('gym-profile-save-btn').click();
    expect((await saved).ok()).toBe(true);

    // Now the same search finds it, with the line telling the person what to do.
    await fillStable(input, '');
    await fillStable(input, gym.name);
    await expect(person.getByTestId('find-box-result')).toContainText(gym.name, {
      timeout: 20_000,
    });
    await expect(person.getByText('Ask this box to add you with your email.')).toBeVisible();

    // The owner reaches the same search from the left rail.
    await openOwnerSection(page, 'find-box');
    await expect(page.getByTestId('find-box-input')).toBeVisible();
    await page.goBack();
    await page.getByTestId('settings-tab-profile').click();

    // The owner takes it off again.
    await page.getByTestId('gym-listed-off').click();
    const unsaved = page.waitForResponse(
      (r) => r.url().includes('/profile') && r.request().method() === 'PATCH',
    );
    await page.getByTestId('gym-profile-save-btn').click();
    expect((await unsaved).ok()).toBe(true);

    await fillStable(input, '');
    await fillStable(input, gym.name);
    await expect(
      person.getByText('No boxes found. Boxes only appear here when their owner lists them.'),
    ).toBeVisible({ timeout: 20_000 });
    await expect(person.getByTestId('find-box-result')).toHaveCount(0);
  } finally {
    await actor.close();
  }
});
