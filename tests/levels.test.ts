import { describe, expect, it } from 'vitest';
import { dealSolvable, pathClears } from '../src/engine/deal';
import { TURTLE } from '../src/engine/layout';
import { isLarge, LAYOUT_IDS, LAYOUTS, tilesOn, type LayoutId } from '../src/engine/layouts';
import { LEVEL_PATTERNS } from '../src/engine/levelPatterns';
import { dealLevel, dealPattern } from '../src/engine/levels';
import { below, seededRng } from '../src/engine/random';
import { legalPairs, removePair, tilesLeft, type Board } from '../src/engine/rules';
import { matchGroup } from '../src/engine/tiles';
import { newRegularGame, REGULAR_MODES } from '../src/game/game';
import { forgiveness, makeTable } from '../scripts/grading';

const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
const DEALS = 60;

/** Always takes the first hint. Shares nothing with the players that grade the boards. */
function followsHints(id: LayoutId, deal: Board): boolean {
  let board = deal;
  for (;;) {
    const pair = legalPairs(LAYOUTS[id], board)[0];
    if (!pair) return tilesLeft(board) === 0;
    board = removePair(board, pair[0], pair[1]);
  }
}

describe.each(LAYOUT_IDS)('difficulty levels on the %s', (id) => {
  const layout = LAYOUTS[id];
  const LEVELS = ['relaxed', 'classic', 'challenging'] as const;
  const deals = (seed: string, count: number) => LEVELS.map((level) => {
    const rng = seededRng(`${seed}-${level}`);
    return Array.from({ length: count }, () => (level === 'classic' ? dealSolvable(id, rng) : dealLevel(id, level, rng)));
  });
  const dealt = deals('levels', DEALS);
  const [relaxed, classic, challenging] = dealt as [typeof dealt[0], typeof dealt[0], typeof dealt[0]];

  it('can solve every pattern it may ever deal, with every tile on the board', () => {
    const rng = seededRng('every-pattern');
    const all = Array.from({ length: tilesOn(id) }, (_, i) => i).join();
    for (const level of ['relaxed', 'challenging'] as const) {
      const patterns = LEVEL_PATTERNS[id][level];
      expect(new Set(patterns).size).toBe(500);
      for (const pattern of patterns) {
        const { board, witness } = dealPattern(id, level, pattern, rng);
        expect([...board].sort((a, b) => a! - b!).join()).toBe(all);
        expect(witness).toHaveLength(tilesOn(id) / 2);
        expect(pathClears(layout, board, witness)).toBe(true);
      }
    }
  }, 60_000);

  it('puts different tiles on a pattern each time, and keeps the matches in place', () => {
    const rng = seededRng('faces');
    const pattern = LEVEL_PATTERNS[id].relaxed[0]!;
    const boards = [1, 2].map(() => dealPattern(id, 'relaxed', pattern, rng).board.map((tile) => matchGroup(tile!)));
    const shape = (groups: string[]) => groups.map((group) => groups.indexOf(group)).join();
    expect(boards[0]!.filter((group, slot) => group === boards[1]![slot]).length).toBeLessThan(tilesOn(id) / 3);
    expect(shape(boards[0]!)).toBe(shape(boards[1]!));
  });

  it('gets harder from each level to the next, by fresh games the dealer never saw', () => {
    const rng = seededRng('judge');
    const ease = dealt.map((deals) => mean(deals.map(({ board }) => forgiveness(layout, board, rng, 40))));
    expect(ease[0]).toBeGreaterThan(0.85);
    // The Great Turtle's Classic is a gentle one, and the Great Pyramid's is hard.
    const [least, most, hardest] = id === 'great-turtle' ? [0.5, 0.72, 0.15] : id === 'great-pyramid' ? [0.08, 0.25, 0.07] : [0.3, 0.62, 0.15];
    expect(ease[1]).toBeGreaterThan(least);
    expect(ease[1]).toBeLessThan(most);
    expect(ease[2]).toBeLessThan(hardest);
  });

  it('gets harder for a player who only follows hints', () => {
    // One game says little about a board, so this takes more of them.
    const [easy, middle, hard] = deals('hints', isLarge(id) ? 150 : 400).map((boards) => mean(boards.map(({ board }) => Number(followsHints(id, board)))));
    expect(easy! - middle!).toBeGreaterThan(0.2);
    // On the large boards this player hardly ever clears even a Classic, which leaves nothing to compare.
    if (!isLarge(id)) expect(middle! - hard!).toBeGreaterThan(0.05);
  });

  it('opens with fewer matches from each level to the next', () => {
    const [easy, middle, hard] = [relaxed, classic, challenging].map((deals) => mean(deals.map(({ board }) => legalPairs(layout, board).length)));
    expect(easy! - middle!).toBeGreaterThan(5);
    expect(middle! - hard!).toBeGreaterThan(3);
    for (const { board } of challenging) expect(legalPairs(layout, board).length).toBeGreaterThan(0);
  });

  it('deals the same board from the same numbers, under the right name', () => {
    for (const mode of REGULAR_MODES) {
      const deal = () => newRegularGame('a', mode, id, seededRng(`same-${mode}`));
      expect(deal()).toEqual(deal());
      expect(deal()).toMatchObject({ mode, layout: id, generator: `${id}-v1` });
    }
  });
});

it('grades by the real rules', () => {
  const play = makeTable(TURTLE);
  const rng = seededRng('parity');
  const games = 400;
  for (const seed of ['one', 'two']) {
    const { board: deal } = dealSolvable('turtle', seededRng(`parity-${seed}`));
    let quick = 0;
    let real = 0;
    for (let i = 0; i < games; i++) {
      quick += Number(play(deal, 'hasty', rng));
      let board: Board = deal;
      for (let pairs = legalPairs(TURTLE, board); pairs.length; pairs = legalPairs(TURTLE, board)) {
        const [a, b] = pairs[below(rng, pairs.length)]!;
        board = removePair(board, a, b);
      }
      real += Number(tilesLeft(board) === 0);
    }
    expect(Math.abs(quick - real) / games).toBeLessThan(0.1);
  }
});
