/**
 * Journey 22 — nearby boxes: a listed box is found by position, an unlisted one is not.
 *
 * The e2e backend geocodes with the fixed driver, so a listed box is pinned in
 * Lisbon. A person with no gym, standing in Lisbon, taps "Use my location" and
 * sees the box with a distance; once the owner unlists it the same tap finds
 * nothing (the pin goes with the listing). A person who refuses location sharing
 * gets the short message and can still search by name. The map itself is not
 * driven here: it needs the real Mapbox tiles.
 */
import { expect, newActorPage, test } from '../fixtures';
import { loginAs } from '../helpers/auth';
import { openOwnerSection } from '../helpers/actions';
import { seedGym, seedUser } from '../helpers/seed';

async function setListed(
  page: import('@playwright/test').Page,
  on: boolean,
  { open }: { open: boolean },
) {
  // Opening Settings twice would stack two copies of the screen.
  if (open) {
    await openOwnerSection(page, 'settings');
    await page.getByTestId('settings-tab-profile').click();
  }
  await page.getByTestId(on ? 'gym-listed-on' : 'gym-listed-off').click();
  const saved = page.waitForResponse(
    (r) => r.url().includes('/profile') && r.request().method() === 'PATCH',
  );
  await page.getByTestId('gym-profile-save-btn').click();
  expect((await saved).ok()).toBe(true);
}

test('a listed box shows up nearby, an unlisted one does not', async ({ page, browser }) => {
  const gym = await seedGym('j22-nearby');
  const seeker = await seedUser('j22-seeker', 'Nia');

  const standingInLisbon = await newActorPage(browser, {
    geolocation: { latitude: 38.73, longitude: -9.14 },
    permissions: ['geolocation'],
  });
  const refusing = await newActorPage(browser, { permissions: [] });
  try {
    await loginAs(page, gym.owner);
    await setListed(page, true, { open: true });

    const person = standingInLisbon.page;
    await loginAs(person, seeker);
    await person.getByTestId('no-gym-find-box-btn').click();
    await person.getByTestId('find-box-locate-btn').click();
    const row = person.getByTestId('find-box-result').filter({ hasText: gym.name });
    await expect(row).toBeVisible({ timeout: 20_000 });
    await expect(row.getByTestId('find-box-distance')).toContainText(/\d+(\.\d)? km/);

    // The owner unlists it: the pin goes with the listing.
    await setListed(page, false, { open: false });
    await person.getByTestId('find-box-locate-btn').click();
    await expect(person.getByText(/No listed boxes within 50 km/)).toBeVisible({
      timeout: 20_000,
    });
    await expect(person.getByTestId('find-box-result')).toHaveCount(0);

    // Someone who refuses to share their location is told so, and can still search.
    const refuser = refusing.page;
    await loginAs(refuser, seeker);
    await refuser.getByTestId('no-gym-find-box-btn').click();
    await refuser.getByTestId('find-box-locate-btn').click();
    await expect(refuser.getByTestId('find-box-location-problem')).toBeVisible({
      timeout: 20_000,
    });
    await expect(refuser.getByTestId('find-box-input')).toBeVisible();
  } finally {
    await standingInLisbon.close();
    await refusing.close();
  }
});
