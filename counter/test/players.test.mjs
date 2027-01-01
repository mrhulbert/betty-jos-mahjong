import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scoreboardPage } from '../src/page.ts';

const DAY = 86_400_000;
const NOW = Date.parse('2027-03-20T18:00:00Z');

test('each player counts once in every period, however often they come back', () => {
  let seed = 7;
  const chance = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const visits = [];
  const arrivals = [];
  for (let player = 0; player < 60; player++) {
    let last = null;
    for (let ago = 50; ago >= 0; ago--) {
      if (chance() > player / 120) continue;
      const hour = Math.floor((NOW - ago * DAY) / 3_600_000);
      arrivals.push({ hour, who: 'other', n: 1, away: last === null ? 99 : Math.min(31, last - ago) });
      visits.push({ player, ago });
      last = ago;
    }
  }
  const within = (days) => String(new Set(visits.filter((v) => v.ago < days).map((v) => v.player)).size);
  const recent = arrivals.filter((a) => a.hour >= NOW / 3_600_000 - 31 * 24);
  const html = scoreboardPage({ all: [], recent: [], best: [], arrivals: recent, players: [{ who: 'other', n: 60 }] }, 'https://example.com/', 'America/Chicago', NOW);
  const others = html.split('<h2>').find((part) => part.startsWith('Other players'));
  const shown = (name) => new RegExp(`${name}</th><td>(\\d+)`).exec(others)[1];
  assert.equal(shown('Today'), within(1));
  assert.equal(shown('Last 7 days'), within(7));
  assert.equal(shown('Last 30 days'), within(30));
  assert.notEqual(within(7), within(30));
});
