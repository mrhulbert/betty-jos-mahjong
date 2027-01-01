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

test('layouts', async ({ page }) => {
  await open(page);
  for (const layout of ['Pyramid', 'Fortress', 'Butterfly', 'Great Turtle', 'Great Pyramid']) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.locator('nav').getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('radio', { name: new RegExp(`^${layout}`) }).check();
    await page.keyboard.press('Escape');
    if (layout === 'Great Turtle') await button(page, 'Big Game').click();
    await button(page, 'New Game').click();
    await page.mouse.move(2, 2);
    for (const [suffix, width, height] of [['', 1440, 900], ['-phone-upright', 390, 844], ['-phone-sideways', 844, 390]] as const) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(300);
      await shoot(page, `${layout.toLowerCase().replace(' ', '-')}${suffix}`);
    }
  }
});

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

test('backyard birds', async ({ page }) => {
  await open(page);
  await openToday(page);
  await page.locator('nav').getByRole('button', { name: 'Settings' }).click();
  await page.getByLabel('Backyard Birds').check();
  await page.getByLabel('Bird names').scrollIntoViewIfNeeded();
  await shoot(page, 'birds-settings');
  await page.keyboard.press('Escape');
  await playWitness(page, '2027-01-10', 0, 6);
  for (const [name, width, height] of [['birds-desktop', 1440, 900], ['birds-phone-upright', 390, 844], ['birds-phone-sideways', 844, 390]] as const) {
    await page.setViewportSize({ width, height });
    await page.mouse.move(2, 2);
    await page.waitForTimeout(300);
    await shoot(page, name);
  }
  await page.locator('nav').getByRole('button', { name: 'Settings' }).or(page.getByRole('button', { name: 'Menu' })).first().click();
  const inMenu = page.getByRole('dialog').getByRole('button', { name: 'Settings' });
  if (await inMenu.count()) await inMenu.click();
  await page.getByLabel('Bird names').click();
  await page.keyboard.press('Escape');
  await page.locator('.tile.free').first().click();
  for (const [name, width, height] of [['birds-named', 1440, 900], ['birds-named-phone-upright', 390, 844], ['birds-named-phone-sideways', 844, 390]] as const) {
    await page.setViewportSize({ width, height });
    await page.mouse.move(2, 2);
    await page.waitForTimeout(300);
    await shoot(page, name);
  }
});

test('road signs', async ({ page }) => {
  await open(page);
  await openToday(page);
  await page.locator('nav').getByRole('button', { name: 'Settings' }).click();
  await page.getByLabel('American Road Signs').check();
  await shoot(page, 'signs-settings');
  await page.keyboard.press('Escape');
  await page.locator('nav').getByRole('button', { name: 'How to Play' }).click();
  await page.getByText('Any two park signs match').scrollIntoViewIfNeeded();
  await shoot(page, 'signs-help');
  await page.keyboard.press('Escape');
  await playWitness(page, '2027-01-10', 0, 6);
  for (const [name, width, height] of [['signs-desktop', 1440, 900], ['signs-phone-upright', 390, 844], ['signs-phone-sideways', 844, 390]] as const) {
    await page.setViewportSize({ width, height });
    await page.mouse.move(2, 2);
    await page.waitForTimeout(300);
    await shoot(page, name);
  }
});

test('woods and tables', async ({ page }) => {
  await open(page);
  await openToday(page);
  await playWitness(page, '2027-01-10', 0, 6);
  for (const [wood, color] of [['Walnut', 'Navy'], ['Oak', 'Burgundy']] as const) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.locator('nav').getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('radio', { name: wood }).check();
    await page.getByRole('radio', { name: color }).check();
    await page.keyboard.press('Escape');
    const name = `${wood}-${color}`.toLowerCase();
    for (const [suffix, width, height] of [['', 1440, 900], ['-phone-upright', 390, 844]] as const) {
      await page.setViewportSize({ width, height });
      await page.mouse.move(2, 2);
      await page.waitForTimeout(300);
      await shoot(page, `${name}${suffix}`);
    }
  }
});
