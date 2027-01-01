import { DurableObject } from 'cloudflare:workers';
import type { BigMode, Mode, PlayEvent } from './events.ts';

const HOUR = 3_600_000;
const KEPT_TIMES = 10;
/** How a browser's first visit ever is stored in "away", which otherwise holds days. */
export const NEW = 99;

/** Early means before the scoreboard could tell, so it may be anyone. */
export type Who = 'me' | 'other' | 'early';
/** A Big Game is stored as its own kind. Before that was sent, it counted as a regular game. */
export type Kind = Mode | `big ${BigMode}`;
/** One hour's count of one kind of event. Visits have an empty mode. */
export type Count = { hour: number; event: 'visit' | 'start' | 'win'; mode: Kind | ''; who: Who; n: number; ms: number };
export type BestTime = { mode: Kind; helped: number; who: Who; ms: number; hour: number };
/** Browsers that opened the game in one hour, by how many days they had been away. */
export type Arrival = { hour: number; away: number; who: Who; n: number };
export interface Report {
  /** Every count since the beginning, with hour set to the first one. */
  all: Count[];
  /** Hour by hour, for the last few weeks. */
  recent: Count[];
  best: BestTime[];
  arrivals: Arrival[];
  /** Every browser ever counted. */
  players: { who: Who; n: number }[];
}

/** Holds the totals. There is only ever one of these. */
export class Totals extends DurableObject {
  private readonly sql: SqlStorage;

  constructor(state: DurableObjectState, env: unknown) {
    super(state, env as Cloudflare.Env);
    this.sql = state.storage.sql;
    state.storage.transactionSync(() => {
      this.sql.exec(`
        CREATE TABLE IF NOT EXISTS plays (
          hour INTEGER, event TEXT, mode TEXT, who TEXT, n INTEGER NOT NULL, ms INTEGER NOT NULL,
          PRIMARY KEY (hour, event, mode, who)
        ) WITHOUT ROWID;
        CREATE TABLE IF NOT EXISTS wins (mode TEXT, helped INTEGER, who TEXT, ms INTEGER, hour INTEGER);
        CREATE TABLE IF NOT EXISTS arrivals (
          hour INTEGER, away INTEGER, who TEXT, n INTEGER NOT NULL, PRIMARY KEY (hour, away, who)
        ) WITHOUT ROWID;
      `);
      // The first version kept its totals in these two, without saying whose they were.
      if (this.sql.exec("SELECT 1 FROM sqlite_master WHERE name = 'counts'").toArray().length) {
        this.sql.exec(`
          INSERT INTO plays SELECT hour, event, mode, 'early', n, ms FROM counts;
          INSERT INTO wins SELECT mode, helped, 'early', ms, hour FROM best ORDER BY rowid;
          DROP TABLE counts;
          DROP TABLE best;
        `);
      }
    });
  }

  add(play: PlayEvent) {
    if (play.event === 'claim') return this.claim();
    const hour = Math.floor(Date.now() / HOUR);
    const who: Who = play.mine === undefined ? 'early' : play.mine ? 'me' : 'other';
    const mode = play.event === 'visit' ? '' : play.big ? (`big ${play.mode}` as Kind) : play.mode;
    const ms = play.event === 'win' ? play.ms : 0;
    this.sql.exec(
      `INSERT INTO plays VALUES (?, ?, ?, ?, 1, ?)
       ON CONFLICT DO UPDATE SET n = n + 1, ms = ms + excluded.ms`,
      hour, play.event, mode, who, ms,
    );
    if (play.event === 'visit' && play.away) this.arrive(hour, play.away === 'new' ? NEW : play.away, who);
    if (play.event !== 'win') return;
    const helped = Number(play.helped);
    this.sql.exec('INSERT INTO wins VALUES (?, ?, ?, ?, ?)', mode, helped, who, ms, hour);
    this.sql.exec(
      `DELETE FROM wins WHERE mode = ?1 AND helped = ?2 AND who = ?3 AND rowid NOT IN
       (SELECT rowid FROM wins WHERE mode = ?1 AND helped = ?2 AND who = ?3 ORDER BY ms, rowid LIMIT ${KEPT_TIMES})`,
      mode, helped, who,
    );
  }

  private arrive(hour: number, away: number, who: Who) {
    this.sql.exec('INSERT INTO arrivals VALUES (?, ?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1', hour, away, who);
  }

  /** Moves the newest new player from the others to the owner. */
  private claim() {
    const [last] = this.sql.exec<Arrival>("SELECT * FROM arrivals WHERE away = ? AND who = 'other' ORDER BY hour DESC LIMIT 1", NEW).toArray();
    if (!last) return;
    this.sql.exec("UPDATE arrivals SET n = n - 1 WHERE hour = ? AND away = ? AND who = 'other'", last.hour, NEW);
    this.sql.exec('DELETE FROM arrivals WHERE n = 0');
    this.arrive(last.hour, NEW, 'me');
  }

  report(days: number): Report {
    const since = Math.floor(Date.now() / HOUR) - days * 24;
    return {
      all: this.sql.exec<Count>('SELECT MIN(hour) AS hour, event, mode, who, SUM(n) AS n, SUM(ms) AS ms FROM plays GROUP BY event, mode, who').toArray(),
      recent: this.sql.exec<Count>('SELECT * FROM plays WHERE hour >= ? ORDER BY hour', since).toArray(),
      best: this.sql.exec<BestTime>('SELECT * FROM wins ORDER BY ms, rowid').toArray(),
      arrivals: this.sql.exec<Arrival>('SELECT * FROM arrivals WHERE hour >= ?', since).toArray(),
      players: this.sql.exec<{ who: Who; n: number }>('SELECT who, SUM(n) AS n FROM arrivals WHERE away = ? GROUP BY who', NEW).toArray(),
    };
  }
}
