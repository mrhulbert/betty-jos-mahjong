import { formatDuration, type DateKey } from '../game/dates';
import { dailyStats, regularStats, type Ledger, type RegularStats } from '../game/records';
import { Dialog } from './Dialog';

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

export function Statistics({ ledger, today, onClose }: { ledger: Ledger; today: DateKey; onClose: () => void }) {
  const solvable = regularStats(ledger, 'solvable');
  const random = regularStats(ledger, 'random');
  const daily = dailyStats(ledger, today);
  return (
    <Dialog title="Statistics" onClose={onClose} reading>
      <table className="stats">
        <caption>Regular games</caption>
        <thead>
          <tr><td /><th scope="col">Solvable</th><th scope="col">Random</th></tr>
        </thead>
        <tbody>
          {ROWS.map(([label, read]) => (
            <tr key={label}><th scope="row">{label}</th><td>{read(solvable)}</td><td>{read(random)}</td></tr>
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
