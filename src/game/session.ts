import { below, type Rng } from '../engine/random';
import type { SlotId } from '../engine/layout';
import { LAYOUTS, type LayoutId } from '../engine/layouts';
import { isFree, type Pair } from '../engine/rules';
import { tilesMatch, type TileId } from '../engine/tiles';
import type { SaveStore } from '../storage/store';
import { emptySave, fromBackup, InvalidSave, toBackup, type Meta, type SaveData, type Settings } from '../storage/schema';
import type { PlayEvent } from '../counting';
import { localDate, type DateKey } from './dates';
import {
  availablePairs, dailyKey, hasProgress, isAssisted, matchPair, newDailyGame, newRegularGame, restart, saveKeyOf, shuffleCanHelp,
  shuffleTiles, undo, type Assistance, type Game, type SaveKey,
} from './game';
import { BEST_LINES, CLEARED_LINES, nextLine } from './messages';
import { isPersonalBest, recordFor, type AttemptRecord } from './records';

export type Action = 'undo' | 'hint' | 'shuffle' | 'restart' | 'pause';
export type PauseReason = 'hidden' | 'dialog';

export interface WinSummary extends Assistance {
  line: string;
  personalBest: boolean;
  elapsedMs: number;
  mode: Game['mode'];
  layout: LayoutId;
  date: DateKey | null;
  /** A repeat win on a date that already has its result. */
  practice: boolean;
}

/** Tiles just removed, kept only so the board can fade them out. */
export interface Departure {
  id: number;
  slots: Pair;
  tiles: readonly [TileId, TileId];
}

export type SessionEvent =
  | { type: 'select' | 'match'; tile: TileId }
  | { type: 'hint'; pair: Pair }
  | { type: 'deselect' | 'undo' | 'shuffle' | 'win' | 'stuck' | 'deal' | 'pause' | 'resume' };

export interface SessionState {
  ready: boolean;
  save: SaveData;
  game: Game;
  pairs: readonly Pair[];
  selected: SlotId | null;
  hint: Pair | null;
  departure: Departure | null;
  win: WinSummary | null;
  stuck: boolean;
  today: DateKey;
  /**
   * failed: the last write did not stick, and the next one will try again.
   * unreadable: the save here is damaged or newer, so it is left untouched.
   * unavailable: storage would not open, so nothing is written over what may be there.
   */
  saveProblem: 'failed' | 'unreadable' | 'unavailable' | null;
}

export interface SessionDeps {
  store: SaveStore;
  rng: Rng;
  newId: () => string;
  /** Milliseconds from any steady clock. */
  now: () => number;
  date: () => Date;
}

/** A gap longer than this between ticks means the device slept, so it is not play time. */
const LONGEST_TICK = 5_000;
const SAVE_EVERY = 5_000;

export class Session {
  private state: SessionState;
  private readonly listeners = new Set<() => void>();
  private readonly pauseReasons = new Set<PauseReason>();
  private lastTick: number | null = null;
  /** Play time not yet folded into the game. */
  private unsavedMs = 0;
  private hintStep = 0;
  private departures = 0;
  private writes: Promise<void> = Promise.resolve();
  private missedWrite = false;
  private stopped = false;
  onEvent: (event: SessionEvent) => void = () => {};
  /** Called once for each game started and each game won. */
  onPlay: (play: PlayEvent) => void = () => {};

  constructor(private readonly deps: SessionDeps) {
    const game = newRegularGame(deps.newId(), 'solvable', 'turtle', deps.rng);
    this.state = {
      ready: false,
      save: emptySave(),
      game,
      pairs: [],
      selected: null,
      hint: null,
      departure: null,
      win: null,
      stuck: false,
      today: localDate(deps.date()),
      saveProblem: null,
    };
  }

  readonly getState = () => this.state;
  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };
  private set(patch: Partial<SessionState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }

  // Opening, saving and backups

  async load(): Promise<void> {
    this.stopped = false;
    let save = emptySave();
    let saveProblem: SessionState['saveProblem'] = null;
    try {
      save = (await this.deps.store.load()) ?? save;
    } catch (error) {
      saveProblem = error instanceof InvalidSave ? 'unreadable' : 'unavailable';
    }
    this.adopt(save, saveProblem);
  }

  /** Opens the last unfinished board, or deals a fresh one. */
  private adopt(save: SaveData, saveProblem: SessionState['saveProblem']) {
    const open = (key: SaveKey) => {
      const game = save.games[key];
      return game && !game.won ? game : null;
    };
    const game = open(save.meta.activeKey) ?? open('regular') ?? this.freshRegular(save.settings);
    this.resetClock();
    this.set({ ready: true, save, saveProblem, win: null });
    this.show(game);
  }

  private freshRegular(settings: Settings) {
    return newRegularGame(this.deps.newId(), settings.futureDeals, settings.futureLayout, this.deps.rng);
  }

  /** Makes a game the active board and saves it. */
  private show(game: Game) {
    const { save } = this.state;
    this.hintStep = 0;
    this.set({ selected: null, hint: null, departure: null, stuck: false });
    this.store(game, { ...save.meta, activeKey: saveKeyOf(game) });
    this.tick();
    this.onEvent({ type: 'deal' });
    this.checkStuck();
  }

  /** Every change to the active game passes through here, with its record. */
  private store(game: Game, meta: Meta = this.state.save.meta) {
    const { save, today } = this.state;
    const records: AttemptRecord[] = [];
    if (game.started) {
      const previous = save.ledger[game.id];
      records.push(recordFor(game, previous?.seq ?? meta.nextSeq, today, previous));
      if (!previous) meta = { ...meta, nextSeq: meta.nextSeq + 1 };
    }
    const ledger = { ...save.ledger };
    for (const record of records) ledger[record.id] = record;
    const changed = game.current !== this.state.game.current || this.state.pairs.length === 0;
    this.set({
      game,
      pairs: changed ? availablePairs(game) : this.state.pairs,
      save: { ...save, meta, ledger, games: { ...save.games, [saveKeyOf(game)]: game } },
    });
    this.write({ meta, games: [game], records });
  }

  private write(patch: Parameters<SaveStore['save']>[0]) {
    const { saveProblem } = this.state;
    if (this.stopped || saveProblem === 'unreadable' || saveProblem === 'unavailable') return;
    // Start the write now, without waiting for the last one, so a page that closes
    // right after a move still keeps it. The store keeps writes in order.
    // After a failure, catch up with everything rather than trust the gaps.
    const everything = this.missedWrite;
    const write = everything ? this.deps.store.replaceAll(this.state.save) : this.deps.store.save(patch);
    const settled = write.then(
      () => {
        if (everything) this.missedWrite = false;
        if (!this.missedWrite && this.state.saveProblem === 'failed') this.set({ saveProblem: null });
      },
      () => {
        this.missedWrite = true;
        if (this.state.saveProblem !== 'failed') this.set({ saveProblem: 'failed' });
      },
    );
    this.writes = Promise.all([this.writes, settled]).then(() => {});
  }

  /** Folds the running clock into the save. Call before the page may go away. */
  flush(): Promise<void> {
    if (this.state.ready && !this.stopped) {
      this.tick();
      if (this.unsavedMs > 0) this.store(this.takeTime(this.state.game));
    }
    return this.writes;
  }

  /** Another window has taken over. Nothing more may be written from here. */
  stop() {
    this.stopped = true;
    this.set({ ready: false });
  }

  async exportBackup(): Promise<string> {
    await this.flush();
    return toBackup(this.state.save, this.deps.date());
  }

  /** Throws InvalidSave, in words for the player, if the backup cannot be used. */
  checkBackup(text: string) {
    fromBackup(text);
  }

  /** Throws without changing anything if the backup is invalid or cannot be stored. */
  async importBackup(text: string): Promise<void> {
    await this.replaceEverything(fromBackup(text));
  }

  async eraseUnreadable(): Promise<void> {
    await this.replaceEverything(emptySave());
  }

  private async replaceEverything(data: SaveData) {
    await this.flush();
    await this.deps.store.replaceAll(data);
    this.missedWrite = false;
    this.adopt(data, null);
  }

  updateSettings(patch: Partial<Settings>) {
    const settings = { ...this.state.save.settings, ...patch };
    this.set({ save: { ...this.state.save, settings } });
    this.write({ settings });
  }

  // Time

  private get running() {
    const { ready, game } = this.state;
    return ready && game.started && !game.won && !game.paused && this.pauseReasons.size === 0;
  }

  /** Call about once a second, and whenever the running state may have changed. */
  tick() {
    const now = this.deps.now();
    if (this.lastTick !== null) {
      const gap = now - this.lastTick;
      if (gap > 0 && gap <= LONGEST_TICK) this.unsavedMs += gap;
    }
    this.lastTick = this.running ? now : null;
    if (this.unsavedMs >= SAVE_EVERY) this.store(this.takeTime(this.state.game));
    const today = localDate(this.deps.date());
    if (today !== this.state.today) this.set({ today });
  }

  private resetClock() {
    this.lastTick = null;
    this.unsavedMs = 0;
  }

  private takeTime(game: Game): Game {
    const elapsedMs = Math.round(game.elapsedMs + this.unsavedMs);
    this.unsavedMs = 0;
    return { ...game, elapsedMs };
  }

  readonly elapsed = (): number => {
    const live = this.lastTick === null ? 0 : Math.min(LONGEST_TICK, Math.max(0, this.deps.now() - this.lastTick));
    return this.state.game.elapsedMs + this.unsavedMs + live;
  };

  setPauseReason(reason: PauseReason, active: boolean) {
    if (this.pauseReasons.has(reason) === active) return;
    this.tick();
    if (active) this.pauseReasons.add(reason);
    else this.pauseReasons.delete(reason);
    this.tick();
  }

  togglePause() {
    if (this.blocked('pause')) return;
    this.tick();
    const paused = !this.state.game.paused;
    this.store({ ...this.takeTime(this.state.game), paused });
    this.tick();
    this.onEvent({ type: paused ? 'pause' : 'resume' });
  }

  // Play

  /** Why an action cannot be used right now, in words for the player. null means it can. */
  blocked(action: Action): string | null {
    const { game, pairs } = this.state;
    if (game.won) return 'This board is already cleared. Choose New Game to play another.';
    if (action === 'pause') return game.started ? null : 'The clock starts when you pick your first tile.';
    if (game.paused) return 'The game is paused. Choose Resume first.';
    if (action === 'undo' && game.history.length === 0) return 'There is nothing to undo yet.';
    if (action === 'restart' && !hasProgress(game)) return 'This board is already at its beginning.';
    if (action === 'shuffle' && !shuffleCanHelp(game)) return 'Too few tiles are free for a shuffle to help. Try Undo or Restart.';
    if (action === 'hint' && pairs.length === 0) return 'There are no matches right now. Try Undo or Shuffle.';
    return null;
  }

  select(slot: SlotId) {
    const { ready, game, selected } = this.state;
    if (!ready || game.won || game.paused || !isFree(LAYOUTS[game.layout], game.current, slot)) return;
    if (selected === slot) return this.deselect();
    const tile = game.current[slot]!;
    if (selected !== null && tilesMatch(game.current[selected]!, tile)) return this.match(selected, slot);
    if (!game.started) {
      this.store({ ...game, started: true });
      this.tick();
      this.onPlay({ event: 'start', mode: game.mode });
    }
    this.set({ selected: slot, hint: null });
    this.onEvent({ type: 'select', tile });
  }

  deselect() {
    if (this.state.selected === null && this.state.hint === null) return;
    this.set({ selected: null, hint: null });
    this.onEvent({ type: 'deselect' });
  }

  private match(a: SlotId, b: SlotId) {
    this.tick();
    const before = this.state.game;
    const next = matchPair(before, a, b);
    if (!next) return;
    const tiles = [before.current[a]!, before.current[b]!] as const;
    this.changed({ id: ++this.departures, slots: [a, b], tiles });
    if (next.won) return this.finish(next);
    this.store(this.takeTime(next));
    this.onEvent({ type: 'match', tile: tiles[0] });
    this.checkStuck();
  }

  private changed(departure: Departure | null = null) {
    this.hintStep = 0;
    this.set({ selected: null, hint: null, departure });
  }

  private finish(won: Game) {
    const game = this.takeTime(won);
    this.store(game);
    this.lastTick = null;
    const { save } = this.state;
    const record = save.ledger[game.id]!;
    const personalBest = isPersonalBest(save.ledger, record);
    const practice =
      game.date !== null &&
      Object.values(save.ledger).some((r) => r.date === game.date && r.status === 'won' && r.seq < record.seq);
    const line = nextLine(personalBest ? BEST_LINES : CLEARED_LINES, save.meta.lastWinLine, (n) => below(this.deps.rng, n));
    const meta = { ...save.meta, lastWinLine: line };
    const { hints, undos, shuffles, elapsedMs, mode, layout, date } = game;
    this.set({
      save: { ...save, meta },
      win: { line, personalBest, practice, hints, undos, shuffles, elapsedMs, mode, layout, date },
    });
    this.write({ meta });
    this.onEvent({ type: 'win' });
    this.onPlay({ event: 'win', mode, ms: elapsedMs, helped: isAssisted(game) });
  }

  private checkStuck() {
    const { game, pairs } = this.state;
    const stuck = !game.won && pairs.length === 0;
    if (stuck !== this.state.stuck) this.set({ stuck });
    if (stuck) this.onEvent({ type: 'stuck' });
  }

  dismissWin = () => this.set({ win: null });
  dismissStuck = () => this.set({ stuck: false });

  undo() {
    if (this.blocked('undo')) return;
    const next = undo(this.state.game);
    if (!next) return;
    this.changed();
    this.store(next);
    this.onEvent({ type: 'undo' });
    this.checkStuck();
  }

  shuffle() {
    if (this.blocked('shuffle')) return;
    const next = shuffleTiles(this.state.game, this.deps.rng);
    if (!next) return;
    this.changed();
    this.store(next);
    this.onEvent({ type: 'shuffle' });
    this.checkStuck();
  }

  hint() {
    if (this.blocked('hint')) return;
    const { game, pairs } = this.state;
    const pair = pairs[this.hintStep % pairs.length]!;
    this.hintStep++;
    this.store({ ...game, hints: game.hints + 1 });
    this.set({ hint: pair, selected: null });
    this.onEvent({ type: 'hint', pair });
  }

  // Changing boards. Callers confirm first when progress would be lost.

  private leave() {
    void this.flush();
    this.resetClock();
  }

  /** Closes the books on an attempt that is about to be replaced. */
  private abandon(game: Game | undefined) {
    const record = game && this.state.save.ledger[game.id];
    if (!record || record.status !== 'active') return;
    const closed: AttemptRecord = { ...record, status: 'abandoned' };
    const { save } = this.state;
    this.set({ save: { ...save, ledger: { ...save.ledger, [closed.id]: closed } } });
    this.write({ records: [closed] });
  }

  restart() {
    this.leave();
    const { game } = this.state;
    this.abandon(game);
    this.set({ win: null });
    this.show(restart(game, this.deps.newId()));
  }

  newRegular() {
    this.leave();
    this.abandon(this.state.save.games.regular);
    this.set({ win: null });
    this.show(this.freshRegular(this.state.save.settings));
  }

  /** Returns to the regular board as it was left, or deals one if there is none to return to. */
  openRegular() {
    const regular = this.state.save.games.regular;
    if (!regular || regular.won) return this.newRegular();
    this.leave();
    this.set({ win: null });
    this.show(regular);
  }

  openDaily(date: DateKey) {
    if (date > this.state.today) return;
    this.leave();
    this.set({ win: null });
    this.show(this.state.save.games[dailyKey(date)] ?? newDailyGame(this.deps.newId(), date));
  }
}
