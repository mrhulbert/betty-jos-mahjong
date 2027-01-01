import type { Page } from '@playwright/test';
import { button, expect, findPair, open, openToday, playWitness, tap, test } from './fixtures';

// Pictures for docs/screenshots. Run with: npm run screenshots
test.skip(!process.env.SCREENSHOTS, 'Only when asked for.');
test.beforeEach(({ page }) => page.clock.setFixedTime(new Date(2027, 0, 10, 12)));

const shoot = (page: Page, name: string) => page.screenshot({ path: `docs/screenshots/${name}.png` });

for (const [name, width, height] of [['desktop', 1440, 900], ['narrow-laptop', 1024, 700], ['phone-upright', 390, 844], ['phone-sideways', 844, 390]] as const) {
  test(name, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    await openToday(page);
    await playWitness(page, '2027-01-10', 0, 6);
    await page.mouse.move(2, 2);
    await page.waitForTimeout(300);
    await shoot(page, name);
  });
}

test('selection, hint and highlight', async ({ page }) => {
  await open(page);
  await openToday(page);
  await button(page, 'Highlight').click();
  await button(page, 'Hint').click();
  await shoot(page, 'hint-and-highlight');
  await tap(page, (await findPair(page))[0]);
  await page.mouse.move(2, 2);
  await button(page, 'Highlight').click();
  await shoot(page, 'selected');
});

test('dialogs', async ({ page }) => {
  await open(page);
  await openToday(page);
  await playWitness(page, '2027-01-10');
  await expect(page.getByRole('dialog', { name: 'Board Cleared' })).toBeVisible();
  await shoot(page, 'board-cleared');
  await page.keyboard.press('Escape');
  for (const [name, file] of [['Daily Game', 'calendar'], ['Statistics', 'statistics'], ['Settings', 'settings'], ['How to Play', 'how-to-play'], ['About', 'about']] as const) {
    await page.locator('nav').getByRole('button', { name }).click();
    await shoot(page, file);
    await page.keyboard.press('Escape');
  }
});
