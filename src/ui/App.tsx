import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { LAYOUTS } from '../engine/layouts';
import { tilesLeft } from '../engine/rules';
import { formatDate, formatDuration, localDate, longDate, type DateKey } from '../game/dates';
import { hasProgress, sizeOf } from '../game/game';
import { dailyResults } from '../game/records';
import type { Session } from '../game/session';
import { applyUpdate, offline } from '../pwa';
import { deliver } from '../deliver';
import { InvalidSave } from '../storage/schema';
import { THEMES } from '../themes';
import { tileName } from '../themes/theme';
import { About } from './About';
import { Board, type BoardHandle } from './Board';
import { BoardView } from './boardView';
import { Calendar, DayMark } from './Calendar';
import { Confirm, Dialog, type ConfirmRequest } from './Dialog';
import { Help } from './Help';
import { Icon, Lotus, type IconName } from './icons';
import { StuckDialog, WinDialog } from './Outcomes';
import { Settings } from './Settings';
import { Sound } from './sound';
import { Statistics } from './Statistics';
import { LAYOUT_NAMES, matchCount, MODE_NAMES, SIZE_NAMES, tileCount } from './words';

type Panel = 'calendar' | 'statistics' | 'settings' | 'help' | 'about' | 'menu';

const LARGEST_BACKUP = 50_000_000;

export function App({ session, onTakeOver }: { session: Session; onTakeOver: () => void }) {
  const state = useSyncExternalStore(session.subscribe, session.getState);
  const offlineState = useSyncExternalStore(offline.subscribe, offline.getState);
  const { ready, save, game, pairs, today } = state;
  const { settings } = save;
  const theme = THEMES[settings.tileSet];

  const [panel, setPanel] = useState<Panel | null>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [updateLater, setUpdateLater] = useState(false);
  const layout = LAYOUTS[game.layout];
  const view = useMemo(() => new BoardView(layout), [layout]);
  const { zoomed, canZoomIn } = useSyncExternalStore(view.subscribe, view.getState);
  const board = useRef<BoardHandle>(null);
  const sound = useMemo(() => new Sound(), []);
  const { toast, spoken, say, announce } = useMessages();
  const fullscreen = useFullscreen();

  const select = useCallback((slot: number) => session.select(slot), [session]);
  const closePanel = useCallback(() => setPanel(null), []);
  const left = tilesLeft(game.current);
  const stuck = state.stuck && !game.paused && !panel;
  const dialogOpen = panel !== null || confirm !== null || state.win !== null || stuck;

  // The button that brought the board back went away with the keyboard's place. Return to the tile it was on.
  const boardShown = ready && !game.won && !game.paused;
  const boardWasAway = useRef(false);
  useEffect(() => {
    if (ready && !boardShown) boardWasAway.current = true;
    if (!boardShown || !boardWasAway.current) return;
    boardWasAway.current = false;
    if (document.activeElement === document.body) board.current?.focus();
  }, [ready, boardShown]);

  useLayoutEffect(() => {
    document.documentElement.dataset.table = settings.table;
    const edge = getComputedStyle(document.documentElement).getPropertyValue('--felt-edge').trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', edge);
  }, [settings.table]);

  // Time

  useEffect(() => {
    const visibility = () => {
      session.setPauseReason('hidden', document.hidden);
      if (document.hidden) void session.flush();
    };
    const leaving = () => void session.flush();
    const tick = () => session.tick();
    visibility();
    const timer = setInterval(tick, 1000);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', leaving);
    window.addEventListener('focus', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', leaving);
      window.removeEventListener('focus', tick);
    };
  }, [session]);

  useEffect(() => session.setPauseReason('dialog', dialogOpen), [session, dialogOpen]);

  // Sound and spoken status

  useEffect(() => sound.setLevel(settings.muted ? 0 : settings.volume), [sound, settings.muted, settings.volume]);

  useEffect(() => {
    const unlock = () => sound.unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [sound]);

  useEffect(() => {
    session.onEvent = (event) => {
      const now = session.getState();
      const count = () => `${tileCount(tilesLeft(now.game.current))} left, ${matchCount(now.pairs.length)} available.`;
      switch (event.type) {
        case 'select':
          sound.play('tap');
          return announce(`${tileName(theme, event.tile)} selected.`);
        case 'deselect':
          sound.play('putDown');
          return announce('Selection cleared.');
        case 'match':
          sound.play('match');
          return announce(`Matched. ${count()}`);
        case 'shuffle':
          sound.play('shuffle');
          return announce(`Shuffled. ${count()}`);
        case 'win':
          sound.play('match');
          sound.play('win');
          return announce('Board cleared.');
        case 'hint': {
          view.moveTo(event.pair[0]);
          view.show(event.pair);
          const names = event.pair.map((slot) => tileName(theme, now.game.current[slot]!));
          return announce(`Hint: ${names[0]} and ${names[1]}.`);
        }
        case 'undo':
          sound.play('undo');
          return announce(`Undone. ${count()}`);
        case 'stuck':
          return announce('No matches left.');
        case 'pause':
          return announce('Paused.');
        case 'resume':
          return announce('Resumed.');
        case 'deal':
          view.fit();
          return announce(`${now.game.date ? `Daily Game for ${longDate(now.game.date)}` : `${MODE_NAMES[now.game.mode]} game, ${LAYOUT_NAMES[now.game.layout]} layout`}. ${count()}`);
      }
    };
    return () => {
      session.onEvent = () => {};
    };
  }, [session, sound, theme, announce, view]);

  // Actions

  const attempt = (action: 'undo' | 'hint' | 'shuffle' | 'pause') => {
    const reason = session.blocked(action);
    if (reason) say(reason);
    else if (action === 'pause') session.togglePause();
    else session[action]();
  };

  const noBoard = boardShown ? null : 'There is no board in view right now.';
  const noZoomIn = noBoard ?? (canZoomIn ? null : 'This is as close as the board goes.');
  const noFit = noBoard ?? (zoomed ? null : 'The whole board is already in view.');

  const askRestart = () => {
    const reason = session.blocked('restart');
    if (reason) return say(reason);
    setConfirm({
      title: 'Restart this board?',
      body: 'The tiles go back to where they started, and the clock and move history are cleared.',
      cancel: 'Keep Playing',
      choices: [{ label: 'Restart', run: () => session.restart() }],
    });
  };

  /** A new board of the size in play. A daily board leads to the regular one. */
  const size = game.date === null ? sizeOf(game) : 'regular';
  const otherSize = size === 'regular' ? 'large' : 'regular';

  const askNewGame = () => {
    const open = save.games[size];
    if (!open || !hasProgress(open)) return session.newGame(size);
    if (game.date !== null) {
      return setConfirm({
        title: 'You have a regular game in progress',
        body: 'You can pick it up where you left off, or start a new one in its place. Your daily board is saved either way.',
        cancel: 'Stay Here',
        choices: [
          { label: 'Start a New Game', run: () => session.newGame('regular') },
          { label: 'Continue It', run: () => session.openGame('regular') },
        ],
      });
    }
    const other = save.games[otherSize];
    setConfirm({
      title: 'Start a new game?',
      body: `The board you are playing now will be replaced.${other && hasProgress(other) ? ` Your ${SIZE_NAMES[otherSize]} stays as you left it.` : ''}`,
      cancel: 'Keep Playing',
      choices: [{ label: 'New Game', run: () => session.newGame(size) }],
    });
  };

  const playAgain = () => (game.date === null ? session.newGame(size) : session.restart());

  const openDaily = (date: DateKey, again: boolean) => {
    setPanel(null);
    session.openDaily(date);
    if (again && session.getState().game.won) session.restart();
  };

  // Settings covers the page, so a problem that comes up while it is open is shown inside it.
  const [backupProblem, setBackupProblem] = useState<string | null>(null);
  const settingsOpen = useRef(false);
  useEffect(() => {
    settingsOpen.current = panel === 'settings';
    setBackupProblem(null);
  }, [panel]);
  const backupFailed = (problem: string) => (settingsOpen.current ? setBackupProblem(problem) : say(problem));

  const saveBackup = async () => {
    setBackupProblem(null);
    try {
      await deliver(await session.exportBackup(), `betty-jos-mahjong-${localDate()}.json`);
    } catch {
      backupFailed('The backup could not be saved. Please try again.');
    }
  };

  const readBackup = async (file: File) => {
    setBackupProblem(null);
    if (file.size > LARGEST_BACKUP) return backupFailed('This file is too large to be a backup.');
    const text = await file.text().catch(() => null);
    if (text === null) return backupFailed('This file could not be read.');
    try {
      session.checkBackup(text);
    } catch (error) {
      return backupFailed(`${error instanceof InvalidSave ? error.message : 'This file could not be read.'} Nothing was changed.`);
    }
    setConfirm({
      title: 'Replace everything with this backup?',
      body: 'Your current games, statistics and settings on this device will be replaced by the ones in the backup.',
      cancel: 'Keep What I Have',
      choices: [{
        label: 'Replace',
        run: () => {
          session.importBackup(text).then(
            () => {
              setPanel(null);
              say('Your backup has been restored.');
            },
            () => backupFailed('The backup could not be stored, so nothing was changed.'),
          );
        },
      }],
    });
  };

  const update = async () => {
    if (await session.flush()) return applyUpdate();
    setConfirm({
      title: 'Update without saving?',
      body: 'Your latest progress is not saved on this device, so updating now would lose it. Save a backup first, and you can restore it in Settings afterward.',
      cancel: 'Not Now',
      choices: [
        { label: 'Update Anyway', run: applyUpdate },
        { label: 'Save a Backup', run: () => void saveBackup() },
      ],
    });
  };

  const toggleSound = () => session.updateSettings({ muted: !settings.muted });
  const toggleHighlight = () => session.updateSettings({ highlight: !settings.highlight });

  // Keys. Anything typed into a control, any dialog and any browser shortcut is left alone.

  const shortcuts: Record<string, () => void> = {
    u: () => attempt('undo'),
    h: () => attempt('hint'),
    s: () => attempt('shuffle'),
    p: () => attempt('pause'),
    m: toggleSound,
    escape: () => session.deselect(),
  };
  const latest = useRef(shortcuts);
  latest.current = shortcuts;
  const keysOff = dialogOpen || !ready;
  useEffect(() => {
    if (keysOff) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.defaultPrevented) return;
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]')) return;
      const run = latest.current[event.key.toLowerCase()];
      if (!run) return;
      event.preventDefault();
      run();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [keysOff]);

  if (!ready) return <Elsewhere onTakeOver={onTakeOver} />;

  // Large enough to read on a phone, where the names on the tiles are tiny. It is already spoken when a tile is chosen.
  const chosenTile = boardShown && settings.birdNames && theme.named && state.selected !== null ? game.current[state.selected] : null;
  const chosenName = chosenTile != null && tileName(theme, chosenTile);

  const todayDone = dailyResults(save.ledger).has(today);
  const control = (icon: IconName, label: string, reason: string | null, run: () => void, key?: string) => (
    <button type="button" className="button" aria-disabled={reason !== null} title={reason ?? undefined} aria-keyshortcuts={key} onClick={run}>
      <Icon name={icon} />{label}
    </button>
  );
  const nav = (icon: IconName, label: string, to: Panel) => (
    <button type="button" className="nav-button" aria-haspopup="dialog" onClick={() => setPanel(to)}><Icon name={icon} />{label}</button>
  );
  const soundButton = (
    <button type="button" className="nav-button" aria-keyshortcuts="M" onClick={toggleSound}>
      <Icon name={settings.muted ? 'soundOff' : 'soundOn'} />{settings.muted ? 'Sound Off' : 'Sound On'}
    </button>
  );

  return (
    <div className="app">

      <header className="top">
        <h1><Lotus />Betty Jo's Mahjong</h1>
        <nav aria-label="Game">
          <button type="button" className="nav-button daily" aria-haspopup="dialog" onClick={() => setPanel('calendar')}>
            <Icon name="calendar" />Daily Game
            {todayDone && <><DayMark state="completed" /><span className="sr">, today completed</span></>}
          </button>
          <div className="nav-wide">
            {nav('chart', 'Statistics', 'statistics')}
            {soundButton}
            {nav('settings', 'Settings', 'settings')}
            {nav('help', 'How to Play', 'help')}
            {nav('about', 'About', 'about')}
          </div>
          <div className="nav-narrow">{nav('menu', 'Menu', 'menu')}</div>
        </nav>
      </header>

      <section className="status" aria-label="Game status">
        <div className="mode">
          {game.date === null ? (
            <>
              <span className="kind"><span>{MODE_NAMES[game.mode]}</span><span className="layout-name">{LAYOUT_NAMES[game.layout]}</span></span>
              <button type="button" className="text-button" onClick={() => session.openGame(otherSize)}>{SIZE_NAMES[otherSize]}</button>
            </>
          ) : (
            <>
              <span>Daily, {formatDate(game.date, { month: 'short', day: 'numeric', ...(game.date.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }) })}</span>
              <button type="button" className="text-button" onClick={() => session.openGame('regular')}>{SIZE_NAMES.regular}</button>
            </>
          )}
        </div>
        <dl className="counts">
          {settings.showTimer && <div><dt>Time</dt><dd><Clock session={session} /></dd></div>}
          <div><dt>Tiles</dt><dd>{left}</dd></div>
          <div><dt>Matches</dt><dd>{pairs.length}</dd></div>
        </dl>
        <div className="tools">
          <button type="button" className="nav-button" aria-disabled={session.blocked('pause') !== null} aria-keyshortcuts="P" onClick={() => attempt('pause')}>
            <Icon name={game.paused ? 'play' : 'pause'} /><span>{game.paused ? 'Resume' : 'Pause'}</span>
          </button>
          <button type="button" className="nav-button zoom" aria-disabled={noZoomIn !== null} onClick={() => (noZoomIn ? say(noZoomIn) : view.zoomIn())}><Icon name="zoomIn" /><span>Zoom In</span></button>
          <button type="button" className="nav-button" aria-disabled={noFit !== null} onClick={() => (noFit ? say(noFit) : view.fit())}>
            <Icon name="fit" /><span>Fit Board</span>
          </button>
          {fullscreen && (
            <button type="button" className="nav-button" onClick={fullscreen.toggle}>
              <Icon name={fullscreen.on ? 'exitFullscreen' : 'fullscreen'} /><span>{fullscreen.on ? 'Exit Full Screen' : 'Full Screen'}</span>
            </button>
          )}
        </div>
      </section>

      <div className="notices">
        {state.saveProblem && (
          <div className="notice" role="alert">
            <p>{SAVE_PROBLEM[state.saveProblem]}</p>
            {state.saveProblem === 'unreadable' ? (
              <>
                <button type="button" className="button" onClick={() => setPanel('settings')}>Restore a Backup</button>
                <button type="button" className="button" onClick={() => setConfirm({
                  title: 'Start fresh on this device?',
                  body: 'The save that could not be read will be erased for good.',
                  cancel: 'Leave It Alone',
                  choices: [{ label: 'Erase and Start Fresh', run: () => void session.eraseUnreadable().catch(() => say('The old save could not be erased.')) }],
                })}>Start Fresh</button>
              </>
            ) : (
              <button type="button" className="button" onClick={saveBackup}><Icon name="download" />Save a Backup</button>
            )}
          </div>
        )}
        {offlineState === 'update' && !updateLater && (
          <div className="notice" role="status">
            <p>A newer version is ready.{!state.saveProblem && ' Your game will be right where you left it.'}</p>
            <button type="button" className="button" onClick={() => setUpdateLater(true)}>Later</button>
            <button type="button" className="button gold" onClick={update}>Update Now</button>
          </div>
        )}
      </div>

      <main className="table">
        {game.won ? (
          <section className="finished">
            <Lotus />
            <h2>Board cleared in {formatDuration(game.elapsedMs)}</h2>
            <div className="button-row">
              <button type="button" className="button" onClick={() => setPanel('statistics')}><Icon name="chart" />View Statistics</button>
              <button type="button" className="button gold" onClick={playAgain}><Icon name="play" />Play Again</button>
            </div>
          </section>
        ) : game.paused ? (
          <section className="finished">
            <h2>Paused</h2>
            <p>The board and the clock are waiting for you.</p>
            <button type="button" className="button gold" autoFocus onClick={() => attempt('pause')}><Icon name="play" />Resume</button>
          </section>
        ) : (
          <Board
            ref={board}
            layout={layout}
            view={view}
            theme={theme}
            material={settings.material}
            labels={settings.cornerLabels}
            names={settings.birdNames}
            tiles={game.current}
            selected={state.selected}
            hint={state.hint}
            departure={state.departure}
            highlight={settings.highlight}
            onSelect={select}
          />
        )}
        {chosenName && !toast && <p className="chosen-name" aria-hidden="true">{chosenName}</p>}
        {!settings.landscapeTipDismissed && !game.won && !game.paused && (
          <div className="tip">
            <p>Turn your phone sideways for larger tiles, or pinch to zoom.</p>
            <button type="button" className="text-button" onClick={() => session.updateSettings({ landscapeTipDismissed: true })}>Got It</button>
          </div>
        )}
      </main>

      {toast && <p className="toast" aria-hidden="true">{toast}</p>}

      <section className="controls" aria-label="Game controls">
        <button type="button" className="button gold" onClick={askNewGame}><Icon name="plus" />New Game</button>
        {control('restart', 'Restart', session.blocked('restart'), askRestart)}
        {control('undo', 'Undo', session.blocked('undo'), () => attempt('undo'), 'U')}
        {control('hint', 'Hint', session.blocked('hint'), () => attempt('hint'), 'H')}
        {control('shuffle', 'Shuffle', session.blocked('shuffle'), () => attempt('shuffle'), 'S')}
        <button type="button" className="button" aria-pressed={settings.highlight} onClick={toggleHighlight}><Icon name="highlight" />Highlight</button>
      </section>

      <p className="sr" role="status">{spoken}</p>

      {panel === 'menu' && (
        <Dialog title="Menu" onClose={closePanel} className="small menu">
          <div className="options">
            {nav('chart', 'Statistics', 'statistics')}
            {soundButton}
            {nav('settings', 'Settings', 'settings')}
            {nav('help', 'How to Play', 'help')}
            {nav('about', 'About', 'about')}
          </div>
        </Dialog>
      )}
      {panel === 'calendar' && <Calendar save={save} today={today} initial={game.date ?? today} onPlay={openDaily} onClose={closePanel} />}
      {panel === 'statistics' && <Statistics ledger={save.ledger} initial={game.layout} today={today} onClose={closePanel} />}
      {panel === 'help' && <Help theme={theme} material={settings.material} labels={settings.cornerLabels} names={settings.birdNames} onClose={closePanel} />}
      {panel === 'about' && <About onClose={closePanel} />}
      {panel === 'settings' && (
        <Settings
          values={settings}
          offline={offlineState}
          onChange={(patch) => session.updateSettings(patch)}
          onVolumePreview={() => sound.play('match')}
          onExport={saveBackup}
          onImport={readBackup}
          backupProblem={backupProblem}
          onUpdate={update}
          onClose={closePanel}
        />
      )}
      {state.win && !panel && (
        <WinDialog
          win={state.win}
          onPlayAgain={playAgain}
          onStatistics={() => {
            session.dismissWin();
            setPanel('statistics');
          }}
          onClose={session.dismissWin}
        />
      )}
      {stuck && (
        <StuckDialog
          canUndo={session.blocked('undo') === null}
          canShuffle={session.blocked('shuffle') === null}
          canRestart={session.blocked('restart') === null}
          onUndo={() => session.undo()}
          onShuffle={() => session.shuffle()}
          onRestart={askRestart}
          onNewGame={askNewGame}
          onClose={session.dismissStuck}
        />
      )}
      {confirm && <Confirm request={confirm} onClose={() => setConfirm(null)} />}
    </div>
  );
}

const SAVE_PROBLEM = {
  failed: 'Your progress is not being saved on this device right now. Save a backup so you do not lose it.',
  unavailable: 'This browser is not letting the game save here. You can still play, and save a backup of this visit.',
  unreadable: 'The save on this device could not be read, so it has been left alone. This visit will not be saved until you restore a backup or start fresh.',
} as const;

function Clock({ session }: { session: Session }) {
  const read = () => formatDuration(session.elapsed());
  const [text, setText] = useState(read);
  useEffect(() => {
    const update = () => setText(read());
    update();
    const timer = setInterval(update, 250);
    return () => clearInterval(timer);
  }, [session]);
  return <span role="timer" aria-live="off">{text}</span>;
}

/** Another tab or window holds the game, so two copies can never overwrite each other. */
function Elsewhere({ onTakeOver }: { onTakeOver: () => void }) {
  return (
    <div className="app">
      <section className="finished elsewhere">
        <Lotus />
        <h1>Betty Jo's Mahjong</h1>
        <p>The game is open in another tab or window.</p>
        <button type="button" className="button gold" onClick={onTakeOver}>Play Here Instead</button>
      </section>
    </div>
  );
}

/** say shows a short message and speaks it. announce only speaks. */
function useMessages() {
  const [toast, setToast] = useState<string | null>(null);
  const [spoken, setSpoken] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const announce = useCallback((text: string) => {
    // A trailing space makes a repeated message count as new.
    setSpoken((last) => (last === text ? `${text} ` : text));
    setToast(null);
  }, []);
  const say = useCallback((text: string) => {
    announce(text);
    setToast(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 5000);
  }, [announce]);
  useEffect(() => () => clearTimeout(timer.current), []);
  return { toast, spoken, say, announce };
}

/** null where the browser has no full screen, such as Safari on iPhone. */
function useFullscreen() {
  const [on, setOn] = useState(() => document.fullscreenElement !== null);
  useEffect(() => {
    const update = () => setOn(document.fullscreenElement !== null);
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);
  if (!document.fullscreenEnabled) return null;
  const toggle = () => void (on ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
  return { on, toggle };
}
