import { Fragment, type CSSProperties } from 'react';
import type { FaceId } from '../engine/tiles';
import type { Theme } from '../themes/theme';
import { Dialog } from './Dialog';
import { Icon, type IconName } from './icons';
import { CELL_H, CELL_W, DEPTH, SHADOW, TILE_BOX, TileArt, type TileMark } from './Tile';

interface Piece {
  x: number;
  y: number;
  z?: number;
  face: FaceId;
  mark?: TileMark;
  dim?: boolean;
}

/** A few real tiles, placed by hand. */
function Example({ theme, pieces, label }: { theme: Theme; pieces: readonly Piece[]; label: string }) {
  const unit = 0.95;
  const columns = Math.max(...pieces.map((p) => p.x)) + 1;
  const rows = Math.max(...pieces.map((p) => p.y)) + 1;
  const spot = (piece: Piece) => ({
    left: (piece.x * CELL_W - (piece.z ?? 0) * DEPTH) * unit,
    top: (piece.y * CELL_H - (piece.z ?? 0) * DEPTH) * unit,
  });
  return (
    <div
      className="example"
      role="img"
      aria-label={label}
      style={{ width: (columns * CELL_W + DEPTH + SHADOW) * unit, height: (rows * CELL_H + DEPTH + SHADOW) * unit, '--u': unit } as CSSProperties}
    >
      {[0, 1].map((z) => {
        const layer = pieces.filter((piece) => (piece.z ?? 0) === z);
        return (
          <Fragment key={z}>
            <div className={`shadows shadows-${z}`}>
              {layer.map((piece) => {
                const { left, top } = spot(piece);
                return <div key={piece.x} className="tile-shadow" style={{ left: left + DEPTH * unit, top: top + DEPTH * unit, width: CELL_W * unit, height: CELL_H * unit }} />;
              })}
            </div>
            {layer.map((piece) => (
              <div
                key={piece.x}
                className={`tile${piece.dim ? ' dim' : ''}`}
                style={{ ...spot(piece), width: TILE_BOX.w * unit, height: TILE_BOX.h * unit }}
              >
                <TileArt theme={theme} face={piece.face} mark={piece.mark ?? null} layer={z + 2} piece={Math.round(piece.x * 3) + z} />
              </div>
            ))}
          </Fragment>
        );
      })}
    </div>
  );
}

const KEYS: [string, string][] = [
  ['Arrow keys', 'Move between free tiles'],
  ['Enter or Space', 'Choose a tile'],
  ['U', 'Undo'],
  ['H', 'Hint'],
  ['S', 'Shuffle'],
  ['P', 'Pause or resume'],
  ['M', 'Sound on or off'],
  ['Escape', 'Close a window, or clear your choice'],
];

const HELPERS: [IconName, string, string][] = [
  ['hint', 'Hint', 'Outlines a pair you can match. Press it again to see another.'],
  ['undo', 'Undo', 'Takes back one step at a time, as far back as you like, even past a shuffle.'],
  ['shuffle', 'Shuffle', 'Mixes the tiles that are left and always gives you at least one match.'],
  ['highlight', 'Highlight', 'Dims the blocked tiles so the free ones stand out. It never counts as help.'],
];

export function Help({ theme, onClose }: { theme: Theme; onClose: () => void }) {
  return (
    <Dialog title="How to Play" onClose={onClose} className="wide" reading>
      <p className="lead">Match the tiles two at a time until the board is empty. Both tiles must be free.</p>
      <div className="lessons">
        <figure>
          <Example theme={theme} label="Three tiles in a row. The tile on the left is outlined." pieces={[
            { x: 0, y: 0, face: 'dots-5', mark: 'selected' }, { x: 1, y: 0, face: 'bamboo-3' }, { x: 2, y: 0, face: 'characters-7' },
          ]} />
          <figcaption><strong>Free: one side is open</strong>A tile is free when its left or right side is open and nothing sits on top of it.</figcaption>
        </figure>
        <figure>
          <Example theme={theme} label="Three tiles in a row. The middle tile is dimmed." pieces={[
            { x: 0, y: 0, face: 'dots-5' }, { x: 1, y: 0, face: 'bamboo-3', dim: true }, { x: 2, y: 0, face: 'characters-7' },
          ]} />
          <figcaption><strong>Blocked: both sides are closed</strong>The middle tile has to wait until a neighbor leaves.</figcaption>
        </figure>
        <figure>
          <Example theme={theme} label="Two dimmed tiles with a third tile resting across both of them." pieces={[
            { x: 0, y: 0, face: 'wind-east', dim: true }, { x: 1, y: 0, face: 'dots-2', dim: true }, { x: 0.5, y: 0, z: 1, face: 'dragon-red' },
          ]} />
          <figcaption><strong>Blocked: covered from above</strong>Covering even part of a tile blocks it. Here, both lower tiles are waiting.</figcaption>
        </figure>
        <figure>
          <Example theme={theme} label="Two identical 8 of Bamboo tiles, both outlined." pieces={[
            { x: 0, y: 0, face: 'bamboo-8', mark: 'selected' }, { x: 1.3, y: 0, face: 'bamboo-8', mark: 'selected' },
          ]} />
          <figcaption><strong>A match: two of the same</strong>Most tiles match only an exact twin.</figcaption>
        </figure>
        <figure>
          <Example theme={theme} label="Plum flower and orchid flower, both outlined." pieces={[
            { x: 0, y: 0, face: 'flower-plum', mark: 'selected' }, { x: 1.3, y: 0, face: 'flower-orchid', mark: 'selected' },
          ]} />
          <figcaption><strong>Any two flowers match</strong>The four flowers all look different, and any two make a pair.</figcaption>
        </figure>
        <figure>
          <Example theme={theme} label="Spring and winter, both outlined." pieces={[
            { x: 0, y: 0, face: 'season-spring', mark: 'selected' }, { x: 1.3, y: 0, face: 'season-winter', mark: 'selected' },
          ]} />
          <figcaption><strong>Any two seasons match</strong>The four seasons work the same way. A flower never matches a season.</figcaption>
        </figure>
      </div>

      <h3>When you want a hand</h3>
      <dl className="helpers">
        {HELPERS.map(([icon, name, text]) => (
          <div key={name}><dt><Icon name={icon} />{name}</dt><dd>{text}</dd></div>
        ))}
      </dl>
      <p>Use them as often as you like. A game that used a hint, undo or shuffle still counts as a win. Only the best unassisted time leaves it out.</p>

      <h3>Kinds of games</h3>
      <p><strong>Solvable</strong> boards always have at least one way to clear them, though some choices can still lead to a dead end. <strong>Random</strong> boards are dealt by pure chance, so some cannot be cleared without a shuffle. Choose which one you get next in Settings.</p>
      <p><strong>Daily Game</strong> gives each date its own solvable board. You can play any earlier day too. Your first win on a date is its record, and later wins are practice. Finishing a board on its own day adds to your streak.</p>
      <p>The clock starts with your first tile and stops whenever you pause, open a window or leave the game. Starting over or choosing New Game before you finish ends your winning streak for that kind of game.</p>

      <h3>Keyboard</h3>
      <dl className="keys">
        {KEYS.map(([key, text]) => <div key={key}><dt><kbd>{key}</kbd></dt><dd>{text}</dd></div>)}
      </dl>
      <h3>On a phone or tablet</h3>
      <p>Pinch the board to zoom, drag to look around, and choose Fit Board to see it all again.</p>
    </Dialog>
  );
}
