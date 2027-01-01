import { formatDuration } from '../game/dates';
import { STUCK, STUCK_WITH_OPTIONS } from '../game/messages';
import type { WinSummary } from '../game/session';
import { Dialog } from './Dialog';
import { Icon, Lotus } from './icons';
import { LAYOUT_NAMES, MODE_NAMES } from './words';

export function WinDialog({ win, onPlayAgain, onStatistics, onClose }: {
  win: WinSummary; onPlayAgain: () => void; onStatistics: () => void; onClose: () => void;
}) {
  const unassisted = win.hints + win.undos + win.shuffles === 0;
  return (
    <Dialog
      title="Board Cleared"
      onClose={onClose}
      className="small win"
      footer={
        <>
          <button type="button" className="button" onClick={onStatistics}><Icon name="chart" />View Statistics</button>
          <button type="button" className="button gold" onClick={onPlayAgain}><Icon name="play" />Play Again</button>
        </>
      }
    >
      <Lotus />
      <p className="win-line">{win.line}</p>
      {win.personalBest && (
        <p className="best">Best {MODE_NAMES[win.mode]}{win.date === null && ` ${LAYOUT_NAMES[win.layout]}`} time {unassisted ? 'without assistance' : 'with assistance'}</p>
      )}
      <dl className="figures">
        <div><dt>Time</dt><dd>{formatDuration(win.elapsedMs)}</dd></div>
        <div><dt>Hints</dt><dd>{win.hints}</dd></div>
        <div><dt>Undos</dt><dd>{win.undos}</dd></div>
        <div><dt>Shuffles</dt><dd>{win.shuffles}</dd></div>
      </dl>
      {win.practice && <p className="note">This was a practice round. Your first result for this day stays on the calendar.</p>}
    </Dialog>
  );
}

export function StuckDialog({ canUndo, canShuffle, canRestart, onUndo, onShuffle, onRestart, onNewGame, onClose }: {
  canUndo: boolean; canShuffle: boolean; canRestart: boolean;
  onUndo: () => void; onShuffle: () => void; onRestart: () => void; onNewGame: () => void; onClose: () => void;
}) {
  const option = (enabled: boolean, icon: 'undo' | 'shuffle' | 'restart', label: string, run: () => void) => (
    <button type="button" className="button" disabled={!enabled} onClick={run}><Icon name={icon} />{label}</button>
  );
  return (
    <Dialog title="No Matches Left" onClose={onClose} className="small">
      <p>{canUndo && canShuffle ? STUCK_WITH_OPTIONS : STUCK}</p>
      {!canShuffle && <p>Too few tiles are free for a shuffle to help here.{canUndo ? ' Undo a few moves first.' : ''}</p>}
      {!canUndo && <p>There are no moves to undo yet.</p>}
      <div className="options">
        {option(canShuffle, 'shuffle', 'Shuffle', onShuffle)}
        {option(canUndo, 'undo', 'Undo', onUndo)}
        {option(canRestart, 'restart', 'Restart', onRestart)}
        <button type="button" className="button" onClick={onNewGame}><Icon name="plus" />New Game</button>
      </div>
    </Dialog>
  );
}
