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
      return up ? route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': HOME } }) : route.abort();
    });

    await open(page, `${HOME}/betty/`);
    await expect.poll(() => sent).toEqual(['{"event":"visit"}']);
    const [a, b] = await findPair(page);
    await tap(page, a);
    await tap(page, b);
    await expect.poll(() => sent.slice(1)).toEqual(['{"event":"start","mode":"solvable"}']);
    await expect(page.locator('.tile[data-tile]')).toHaveCount(142);

    await page.reload();
    await expect(page.locator('.tile[data-tile]')).toHaveCount(142);
    await button(page, 'Settings').click();
    await expect(page.getByRole('group', { name: 'Privacy' })).toBeVisible();
    expect(sent).toHaveLength(2);
    expect(others).toEqual([]);
    expect(problems).toEqual([]);
  });
}
