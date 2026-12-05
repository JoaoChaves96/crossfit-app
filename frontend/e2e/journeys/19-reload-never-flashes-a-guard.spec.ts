/**
 * Journey 19 — reloading a signed-in screen never flashes a guard message.
 *
 * On a reload the saved session is read back from storage asynchronously. Until
 * it arrives every screen used to render with no user and no gym, show its guard
 * copy ("Access denied", "select a gym"), and only then the real screen. The URL
 * ends up right either way, so only the DOM history can tell: a MutationObserver
 * installed before the app boots records whether any guard copy was ever on screen
 * (the session overlay covers whatever is rendered under it, so that does not count).
 */
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import { loginAs, visibleTestId } from '../helpers/auth';
import { seedGym } from '../helpers/seed';

const GUARDS = [
  'Access denied',
  'Please select a gym',
  'Please log in',
  'need to be logged in',
];

async function watchForGuards(page: Page): Promise<void> {
  await page.addInitScript((guards: string[]) => {
    (window as unknown as { __guardsSeen: string[] }).__guardsSeen = [];
    const scan = () => {
      // Guard copy underneath the session overlay is in the DOM but not seen.
      if (document.querySelector('[data-testid="session-gate"]')) return;
      const text = document.body?.innerText ?? '';
      for (const g of guards) {
        if (text.includes(g)) (window as unknown as { __guardsSeen: string[] }).__guardsSeen.push(g);
      }
    };
    new MutationObserver(scan).observe(document, { childList: true, subtree: true, characterData: true });
  }, GUARDS);
}

async function guardsSeen(page: Page): Promise<string[]> {
  return page.evaluate(() => (window as unknown as { __guardsSeen: string[] }).__guardsSeen);
}

test('reloading Members and Schedule never paints a guard message first', async ({ page }) => {
  const gym = await seedGym('j19-reload-no-guard-flash');
  await watchForGuards(page);

  await loginAs(page, gym.owner);

  await page.goto('/members');
  await expect(visibleTestId(page, 'members-invite-btn')).toBeVisible({ timeout: 20_000 });
  await page.reload();
  await expect(visibleTestId(page, 'members-invite-btn')).toBeVisible({ timeout: 20_000 });
  expect(await guardsSeen(page), 'Members painted a guard message while the session loaded').toEqual([]);

  await page.goto('/schedule');
  await expect(visibleTestId(page, 'create-class-btn')).toBeVisible({ timeout: 20_000 });
  await page.reload();
  await expect(visibleTestId(page, 'create-class-btn')).toBeVisible({ timeout: 20_000 });
  expect(await guardsSeen(page), 'Schedule painted a guard message while the session loaded').toEqual([]);
});
