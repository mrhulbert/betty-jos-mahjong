import { DurableObject } from 'cloudflare:workers';
import type { Mode, PlayEvent } from './events.ts';

const HOUR = 3_600_000;
const KEPT_TIMES = 10;

/** One hour's count of one kind of event. Visits have an empty mode. */
export type Count = { hour: number; event: PlayEvent['event']; mode: Mode | ''; n: number; ms: number };
export type BestTime = { mode: Mode; helped: number; ms: number; hour: number };
export interface Report {
  /** Every count since the beginning, with hour set to the first one. */
  all: Count[];
  /** Hour by hour, for the last few weeks. */
  recent: Count[];
  best: BestTime[];
}

/** Holds the totals. There is only ever one of these. */
export class Totals extends DurableObject {
  private readonly sql: SqlStorage;

  constructor(state: DurableObjectState, env: unknown) {
    super(state, env as Cloudflare.Env);
    this.sql = state.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS counts (
        hour INTEGER, event TEXT, mode TEXT, n INTEGER NOT NULL, ms INTEGER NOT NULL,
        PRIMARY KEY (hour, event, mode)
      ) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS best (mode TEXT, helped INTEGER, ms INTEGER, hour INTEGER);
    `);
  }

  add(play: PlayEvent) {
    const hour = Math.floor(Date.now() / HOUR);
    const mode = play.event === 'visit' ? '' : play.mode;
    const ms = play.event === 'win' ? play.ms : 0;
    this.sql.exec(
      `INSERT INTO counts VALUES (?, ?, ?, 1, ?)
       ON CONFLICT DO UPDATE SET n = n + 1, ms = ms + excluded.ms`,
      hour, play.event, mode, ms,
    );
    if (play.event !== 'win') return;
    const helped = Number(play.helped);
    this.sql.exec('INSERT INTO best VALUES (?, ?, ?, ?)', mode, helped, ms, hour);
    this.sql.exec(
      `DELETE FROM best WHERE mode = ?1 AND helped = ?2 AND rowid NOT IN
       (SELECT rowid FROM best WHERE mode = ?1 AND helped = ?2 ORDER BY ms, rowid LIMIT ${KEPT_TIMES})`,
      mode, helped,
    );
  }

  report(days: number): Report {
    const since = Math.floor(Date.now() / HOUR) - days * 24;
    return {
      all: this.sql.exec<Count>('SELECT MIN(hour) AS hour, event, mode, SUM(n) AS n, SUM(ms) AS ms FROM counts GROUP BY event, mode').toArray(),
      recent: this.sql.exec<Count>('SELECT * FROM counts WHERE hour >= ? ORDER BY hour', since).toArray(),
      best: this.sql.exec<BestTime>('SELECT * FROM best ORDER BY ms, rowid').toArray(),
    };
  }
}
