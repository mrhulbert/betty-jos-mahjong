import { expect, test } from '@playwright/test';
import { SCOREBOARD } from '../src/counting';
import { button, findPair, open, tap } from './fixtures';

const HOME = 'https://mrhulbert.github.io';
const LOCAL = 'http://localhost:4174';

test.skip(SCOREBOARD === '', 'no scoreboard address is set');
test.use({ serviceWorkers: 'block' });

// The real build, answered as if it were the published address. Nothing leaves this computer.
for (const up of [true, false]) {
  test(`at the published address, play is counted and goes on with the scoreboard ${up ? 'up' : 'down'}`, async ({ page }) => {
    const sent: string[] = [];
    const others: string[] = [];
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => void (up && message.type() === 'error' && problems.push(message.text())));
    await page.route('**/*', async (route) => {
      const url = route.request().url();
      if (url.startsWith(`${HOME}/`)) return route.fulfill({ response: await route.fetch({ url: url.replace(HOME, LOCAL) }) });
      if (url !== `${SCOREBOARD}/count`) {
        if (!url.startsWith('data:')) others.push(url);
        return route.abort();
      }
      sent.push(route.request().postData()!);
      return up ? route.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': HOME } }) : route.abort();
    });

    await open(page, `${HOME}/betty/`);
    await expect.poll(() => sent).toEqual(['{"event":"visit","away":"new","mine":false}']);
    const [a, b] = await findPair(page);
    await tap(page, a);
    await tap(page, b);
    await expect.poll(() => sent.slice(1)).toEqual(['{"event":"start","mode":"solvable","mine":false}']);
    await expect(page.locator('.tile[data-tile]')).toHaveCount(142);

    await page.reload();
    await expect(page.locator('.tile[data-tile]')).toHaveCount(142);
    await button(page, 'Settings').click();
    await expect(page.getByRole('group', { name: 'Privacy' })).toBeVisible();
    await expect(page.getByText('This device is marked as yours.')).toBeHidden();
    expect(sent).toHaveLength(2);

    // The owner opens the scoreboard's link to this device, in a tab of its own.
    await page.evaluate(() => sessionStorage.clear());
    await page.goto('about:blank');
    await open(page, `${HOME}/betty/#mine`);
    const away = up ? '0' : '"new"';
    await expect.poll(() => sent.slice(2)).toEqual([...(up ? ['{"event":"claim","mine":true}'] : []), `{"event":"visit","away":${away},"mine":true}`]);
    await expect(page).toHaveURL(`${HOME}/betty/`);
    await button(page, 'Settings').click();
    await expect(page.getByText('This device is marked as yours.')).toBeVisible();
    expect(others).toEqual([]);
    expect(problems).toEqual([]);
  });
}
