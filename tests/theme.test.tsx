import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { dealDaily } from '../src/engine/deal';
import { FACES, type FaceId } from '../src/engine/tiles';
import { CHINESE } from '../src/themes/chinese';
import type { FaceArt, Theme } from '../src/themes/theme';
import { Board } from '../src/ui/Board';
import { FaceSprites } from '../src/ui/Tile';

/** A second mapping, for tests only, to prove artwork can change without touching the game. */
const SIGNS: Theme = {
  id: 'signs',
  name: 'Test signs',
  faces: Object.fromEntries(
    FACES.map((face, i): [FaceId, FaceArt] => [face, { name: `Sign ${i + 1}`, art: <circle r={i + 1} /> }]),
  ) as Record<FaceId, FaceArt>,
};

const draw = (theme: Theme) =>
  renderToStaticMarkup(
    <Board
      theme={theme} tiles={dealDaily('2027-01-01').board} selected={143} hint={null} departure={null} highlight
      onSelect={() => {}} onZoomChange={() => {}}
    />,
  );

describe('themes', () => {
  it('names and draws all 42 faces differently', () => {
    const names = FACES.map((face) => CHINESE.faces[face].name);
    const art = FACES.map((face) => renderToStaticMarkup(<svg>{CHINESE.faces[face].art}</svg>));
    expect(new Set(names).size).toBe(42);
    expect(new Set(art).size).toBe(42);
  });

  it('changes only pictures and words on the board', () => {
    const plain = (html: string) =>
      html.replace(/aria-label="[^",]*,/g, 'aria-label="*,').replace(/href="#(chinese|signs)-/g, 'href="#*-');
    const chinese = draw(CHINESE);
    const signs = draw(SIGNS);
    expect(signs).toContain('Sign 1,');
    expect(signs).not.toBe(chinese);
    expect(plain(signs)).toBe(plain(chinese));
    expect(signs.match(/aria-pressed="true"/g)).toHaveLength(1);
  });

  it('drops corner labels when they are switched off', () => {
    expect(renderToStaticMarkup(<FaceSprites theme={CHINESE} labels />)).toContain('<text');
    expect(renderToStaticMarkup(<FaceSprites theme={CHINESE} labels={false} />)).not.toContain('<text');
  });
});
