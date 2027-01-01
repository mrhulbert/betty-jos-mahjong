import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { addDays, daysInMonth, formatDate, formatDuration, longDate, makeDate, splitDate, weekday, type DateKey } from '../game/dates';
import { dailyKey, hasProgress, isAssisted } from '../game/game';
import { dailyResults, dailyStats, type AttemptRecord } from '../game/records';
import type { SaveData } from '../storage/schema';
import { Dialog } from './Dialog';
import { Icon } from './icons';
import { helpUsed } from './words';

type DayState = 'completed' | 'progress' | 'available' | 'future';
const SAID: Record<DayState, string> = {
  completed: 'completed',
  progress: 'in progress',
  available: 'ready to play',
  future: 'not available yet',
};
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

interface CalendarProps {
  save: SaveData;
  today: DateKey;
  initial: DateKey;
  onPlay: (date: DateKey, again: boolean) => void;
  onClose: () => void;
}

export function Calendar({ save, today, initial, onPlay, onClose }: CalendarProps) {
  const [selected, setSelected] = useState(initial);
  const [month, setMonth] = useState(() => initial.slice(0, 7));
  const grid = useRef<HTMLDivElement>(null);
  const results = useMemo(() => dailyResults(save.ledger), [save.ledger]);
  const stats = useMemo(() => dailyStats(save.ledger, today), [save.ledger, today]);

  const { year, month: monthNumber } = splitDate(`${month}-01`);
  const first = makeDate(year, monthNumber, 1);
  const days = Array.from({ length: daysInMonth(year, monthNumber) }, (_, i) => makeDate(year, monthNumber, i + 1));

  const inProgress = (date: DateKey) => {
    const game = save.games[dailyKey(date)];
    return game ? hasProgress(game) : false;
  };
  const stateOf = (date: DateKey): DayState => {
    if (date > today) return 'future';
    if (results.has(date)) return 'completed';
    return inProgress(date) ? 'progress' : 'available';
  };

  const show = (date: DateKey, focus: boolean) => {
    const next = date > today ? today : date;
    setSelected(next);
    setMonth(next.slice(0, 7));
    if (focus) requestAnimationFrame(() => grid.current?.querySelector<HTMLElement>(`[data-date="${next}"]`)?.focus());
  };
  const turn = (by: number, focus = false) => {
    const total = year * 12 + (monthNumber - 1) + by;
    const y = Math.floor(total / 12);
    const m = (total % 12) + 1;
    if (y < 1) return;
    show(makeDate(y, m, Math.min(splitDate(selected).day, daysInMonth(y, m))), focus);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const step = STEPS[event.key];
    if (step) show(addDays(selected, step), true);
    else if (event.key === 'PageUp') turn(-1, true);
    else if (event.key === 'PageDown' && month < today.slice(0, 7)) turn(1, true);
    else return;
    event.preventDefault();
  };

  const state = stateOf(selected);
  const result = results.get(selected);
  const playing = inProgress(selected);
  const label =
    state === 'completed' ? (playing ? 'Continue Practice' : 'Play Again for Practice')
    : state === 'progress' ? 'Continue'
    : selected === today ? "Play Today's Game" : 'Play This Day';

  return (
    <Dialog
      title="Daily Game"
      onClose={onClose}
      className="calendar"
      footer={
        <button type="button" className="button gold" onClick={() => onPlay(selected, state === 'completed' && !playing)}>
          <Icon name="play" />
          {label}
        </button>
      }
    >
      <div className="month-bar">
        <button type="button" className="icon-button" onClick={() => turn(-1)} aria-label="Previous month"><Icon name="left" /></button>
        <h3 aria-live="polite">{formatDate(first, { month: 'long', year: 'numeric' })}</h3>
        <button type="button" className="icon-button" onClick={() => turn(1)} disabled={month >= today.slice(0, 7)} aria-label="Next month"><Icon name="right" /></button>
      </div>
      <div className="month" ref={grid} role="group" aria-label="Days. Arrow keys move by day and week." onKeyDown={onKeyDown}>
        {WEEKDAYS.map((name) => <span key={name} className="weekday" aria-hidden="true">{name.slice(0, 3)}</span>)}
        {days.map((date, i) => {
          const dayState = stateOf(date);
          return (
            <button
              key={date}
              type="button"
              data-date={date}
              className={`day ${dayState}${date === today ? ' today' : ''}`}
              style={i === 0 ? { gridColumnStart: weekday(first) + 1 } : undefined}
              disabled={dayState === 'future'}
              tabIndex={date === selected ? 0 : -1}
              aria-pressed={date === selected}
              aria-label={`${longDate(date)}${date === today ? ', today' : ''}, ${SAID[dayState]}`}
              onClick={() => setSelected(date)}
            >
              <span>{i + 1}</span>
              <DayMark state={dayState} />
            </button>
          );
        })}
      </div>
      <ul className="legend">
        <li><DayMark state="completed" /> Completed</li>
        <li><DayMark state="progress" /> In progress</li>
        <li><DayMark state="available" /> Ready to play</li>
      </ul>
      <section className="day-detail" aria-live="polite">
        <h3>{longDate(selected)}</h3>
        <p>{result ? describe(result) : playing ? 'You have a board in progress for this day.' : 'This board is ready whenever you are.'}</p>
      </section>
      <dl className="figures">
        <div><dt>Days completed</dt><dd>{stats.completed}</dd></div>
        <div><dt>Current streak</dt><dd>{stats.currentStreak}</dd></div>
        <div><dt>Longest streak</dt><dd>{stats.longestStreak}</dd></div>
      </dl>
    </Dialog>
  );
}

function describe(result: AttemptRecord): string {
  const late = result.finishedOn !== result.date ? ` Finished on ${formatDate(result.finishedOn!, { month: 'long', day: 'numeric', year: 'numeric' })}.` : '';
  return `Completed in ${formatDuration(result.elapsedMs)}, ${isAssisted(result) ? `with ${helpUsed(result)}` : 'unassisted'}.${late}`;
}

export function DayMark({ state }: { state: DayState }) {
  return (
    <svg className={`day-mark ${state}`} viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      {state === 'completed' && <><circle cx="10" cy="10" r="9" /><path d="M5.5 10.500l3.2 3.2 6-6.7" /></>}
      {state === 'progress' && <><circle cx="10" cy="10" r="7.5" /><path d="M10 2.500a7.5 7.5 0 0 1 0 15z" /></>}
      {state === 'available' && <circle cx="10" cy="10" r="3" />}
    </svg>
  );
}
