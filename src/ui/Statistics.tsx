import { useState } from 'react';
import { isLarge, LAYOUT_IDS, type LayoutId } from '../engine/layouts';
import { formatDuration, type DateKey } from '../game/dates';
import { REGULAR_MODES } from '../game/game';
import { dailyStats, regularStats, type Ledger, type RegularStats } from '../game/records';
import { Dialog } from './Dialog';
import { LAYOUT_NAMES, MODE_NAMES } from './words';

const time = (ms: number | null) => (ms === null ? '–' : formatDuration(ms));
const ROWS: [string, (s: RegularStats) => string][] = [
  ['Games started', (s) => String(s.starts)],
  ['Games won', (s) => String(s.wins)],
  ['Win percentage', (s) => (s.winRate === null ? '–' : `${Math.round(s.winRate * 100)}%`)],
  ['Best time', (s) => time(s.bestMs)],
  ['Best unassisted time', (s) => time(s.bestUnassistedMs)],
  ['Average winning time', (s) => time(s.meanWinMs)],
  ['Total time played', (s) => formatDuration(s.totalMs)],
  ['Current winning streak', (s) => String(s.currentStreak)],
  ['Longest winning streak', (s) => String(s.longestStreak)],
  ['Pairs matched', (s) => s.pairsMatched.toLocaleString('en-US')],
];

export function Statistics({ ledger, initial, today, onClose }: { ledger: Ledger; initial: LayoutId; today: DateKey; onClose: () => void }) {
  const [layout, setLayout] = useState(initial);
  const regular = REGULAR_MODES.map((mode) => ({ mode, stats: regularStats(ledger, layout, mode) }));
  const daily = dailyStats(ledger, today);
  return (
    <Dialog title="Statistics" onClose={onClose} reading>
      <div className="layout-tabs" role="group" aria-label="Layout">
        {LAYOUT_IDS.map((id) => (
          <button key={id} type="button" className="button" aria-pressed={id === layout} onClick={() => setLayout(id)}>{LAYOUT_NAMES[id]}</button>
        ))}
      </div>
      {/* On phones each label gets its own line, so the roles are spelled out for browsers that drop them with the layout. */}
      <table className="stats kinds" role="table">
        <caption>{isLarge(layout) ? 'Big Games' : 'Regular games'}, {LAYOUT_NAMES[layout]}</caption>
        <thead role="rowgroup">
          <tr role="row"><td role="cell" />{regular.map(({ mode }) => <th key={mode} role="columnheader" scope="col">{MODE_NAMES[mode]}</th>)}</tr>
        </thead>
        <tbody role="rowgroup">
          {ROWS.map(([label, read]) => (
            <tr key={label} role="row">
              <th role="rowheader" scope="row">{label}</th>
              {regular.map(({ mode, stats }) => <td key={mode} role="cell">{read(stats)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <table className="stats">
        <caption>Daily Game</caption>
        <tbody>
          <tr><th scope="row">Days completed</th><td>{daily.completed}</td></tr>
          <tr><th scope="row">Current streak</th><td>{daily.currentStreak}</td></tr>
          <tr><th scope="row">Longest streak</th><td>{daily.longestStreak}</td></tr>
          <tr><th scope="row">Best time</th><td>{time(daily.bestMs)}</td></tr>
          <tr><th scope="row">Best unassisted time</th><td>{time(daily.bestUnassistedMs)}</td></tr>
        </tbody>
      </table>
      <p className="note">An unassisted time used no hints, undos or shuffles. A dash means there is no record yet.</p>
    </Dialog>
  );
}
