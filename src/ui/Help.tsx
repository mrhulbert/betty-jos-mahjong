import { Fragment, type CSSProperties } from 'react';
import type { FaceId } from '../engine/tiles';
import type { Material } from '../storage/schema';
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
function Example({ theme, material, labels, names, pieces, label }: { theme: Theme; material: Material; labels: boolean; names: boolean; pieces: readonly Piece[]; label: string }) {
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
                return <div key={`${piece.x} ${piece.y}`} className="tile-shadow" style={{ left: left + DEPTH * unit, top: top + DEPTH * unit, width: CELL_W * unit, height: CELL_H * unit }} />;
              })}
            </div>
            {layer.map((piece) => (
              <div
                key={`${piece.x} ${piece.y}`}
                className={`tile${piece.dim ? ' dim' : ''}`}
                style={{ ...spot(piece), width: TILE_BOX.w * unit, height: TILE_BOX.h * unit }}
              >
                <TileArt theme={theme} material={material} face={piece.face} labels={labels} names={names} mark={piece.mark ?? null} layer={z + 2} />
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

export function Help({ theme, material, labels, names, onClose }: { theme: Theme; material: Material; labels: boolean; names: boolean; onClose: () => void }) {
  return (
    <Dialog title="How to Play" onClose={onClose} className="wide" reading>
      <p className="lead">Match the tiles two at a time until the board is empty. Both tiles must be free.</p>
      <div className="lessons">
        <figure>
          <Example theme={theme} material={material} labels={labels} names={names} label="Three tiles in a row. The tile on the left is outlined." pieces={[
            { x: 0, y: 0, face: 'dots-5', mark: 'selected' }, { x: 1, y: 0, face: 'bamboo-3' }, { x: 2, y: 0, face: 'characters-7' },
          ]} />
          <figcaption><strong>Free: one side is open</strong>A tile is free when its left or right side is open and nothing sits on top of it.</figcaption>
        </figure>
        <figure>
          <Example theme={theme} material={material} labels={labels} names={names} label="Three tiles in a row. The middle tile is dimmed." pieces={[
            { x: 0, y: 0, face: 'dots-5' }, { x: 1, y: 0, face: 'bamboo-3', dim: true }, { x: 2, y: 0, face: 'characters-7' },
          ]} />
          <figcaption><strong>Blocked: both sides are closed</strong>The middle tile has to wait until a neighbor leaves.</figcaption>
        </figure>
        <figure>
          <Example theme={theme} material={material} labels={labels} names={names} label="Two dimmed tiles with a third tile resting across both of them." pieces={[
            { x: 0, y: 0, face: 'wind-east', dim: true }, { x: 1, y: 0, face: 'dots-2', dim: true }, { x: 0.5, y: 0, z: 1, face: 'dragon-red' },
          ]} />
          <figcaption><strong>Blocked: covered from above</strong>Covering even part of a tile blocks it. Here, both lower tiles are waiting.</figcaption>
        </figure>
        <figure>
          <Example theme={theme} material={material} labels={labels} names={names} label={`Two identical tiles, ${theme.faces['bamboo-8']}, both outlined.`} pieces={[
            { x: 0, y: 0, face: 'bamboo-8', mark: 'selected' }, { x: 1.3, y: 0, face: 'bamboo-8', mark: 'selected' },
          ]} />
          <figcaption><strong>A match: two of the same</strong>Most tiles match only an exact twin.</figcaption>
        </figure>
        {theme.families.map(({ title, text, label, show }) => (
          <figure key={title}>
            <Example theme={theme} material={material} labels={labels} names={names} label={label} pieces={show.map((face, i) => ({
              x: (i % 2) * 1.3, y: Math.floor(i / 2) * 1.12, face, mark: i === 0 || i === show.length - 1 ? 'selected' : null,
            }))} />
            <figcaption><strong>{title}</strong>{text}</figcaption>
          </figure>
        ))}
      </div>

      <p>You can change the tile set in Settings at any time, even in the middle of a game. Only the pictures change.</p>

      <h3>When you want a hand</h3>
      <dl className="helpers">
        {HELPERS.map(([icon, name, text]) => (
          <div key={name}><dt><Icon name={icon} />{name}</dt><dd>{text}</dd></div>
        ))}
      </dl>
      <p>Use them as often as you like. A game that used a hint, undo or shuffle still counts as a win. Only the best unassisted time leaves it out.</p>

      <h3>Kinds of games</h3>
      <p>Choose the kind of board you get next in Settings. <strong>Relaxed</strong>, <strong>Classic</strong> and <strong>Challenging</strong> boards always have at least one way to clear them.</p>
      <ul className="levels">
        <li><strong>Relaxed</strong> shows plenty of matches, and it is hard to get stuck.</li>
        <li><strong>Classic</strong> is the usual game. Some choices can lead to a dead end.</li>
        <li><strong>Challenging</strong> shows fewer matches, and the order you take them matters more.</li>
        <li><strong>Random</strong> is dealt by pure chance, so some boards cannot be cleared without a shuffle.</li>
      </ul>
      <p>For regular games, Settings also offers four layouts, the Turtle, Pyramid, Fortress and Butterfly. Each one keeps its own statistics.</p>
      <p><strong>Big Game</strong>, at the top of the board, has two full sets, 288 tiles, so there are eight of every tile. Settings offers two boards for it, the gentler Great Turtle and the harder Great Pyramid. It has its own saved place, so you can go back and forth between it and your regular game.</p>
      <p><strong>Daily Game</strong> gives each date its own solvable Turtle board. You can play any earlier day too. Your first win on a date is its record, and later wins are practice. Finishing a board on its own day adds to your streak.</p>
      <p>The clock starts with your first tile and stops whenever you pause, open a window or leave the game. Starting over or choosing New Game before you finish ends your winning streak for that kind of game and layout.</p>

      <h3>Keyboard</h3>
      <dl className="keys">
        {KEYS.map(([key, text]) => <div key={key}><dt><kbd>{key}</kbd></dt><dd>{text}</dd></div>)}
      </dl>
      <h3>On a phone or tablet</h3>
      <p>Pinch the board to zoom, drag to look around, and choose Fit Board to see it all again.</p>
    </Dialog>
  );
}
