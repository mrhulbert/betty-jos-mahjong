import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { dealDaily } from '../src/engine/deal';
import { FACES, matchGroupOfFace } from '../src/engine/tiles';
import { THEMES } from '../src/themes';
import type { Theme } from '../src/themes/theme';
import { Board } from '../src/ui/Board';
import { FaceSprites } from '../src/ui/Tile';

const draw = (theme: Theme) =>
  renderToStaticMarkup(
    <Board
      theme={theme} tiles={dealDaily('2027-01-01').board} selected={143} hint={null} departure={null} highlight
      onSelect={() => {}} onZoomChange={() => {}}
    />,
  );

const { chinese: CHINESE, signs: ROAD_SIGNS } = THEMES;

describe('themes', () => {
  it.each(Object.values(THEMES))('$name names and draws all 42 faces differently', (theme) => {
    const names = FACES.map((face) => theme.faces[face].name);
    const art = FACES.map((face) => renderToStaticMarkup(<svg>{theme.faces[face].art}</svg>));
    expect(new Set(names).size).toBe(42);
    expect(new Set(art).size).toBe(42);
  });

  it.each(Object.values(THEMES))('$name labels exactly the two families whose designs differ', (theme) => {
    const words = new Map(FACES.map((face) => [face, theme.faces[face].family]));
    const inFamily = FACES.filter((face) => words.get(face));
    expect(inFamily).toEqual(FACES.filter((face) => matchGroupOfFace(face) !== face));
    for (const a of inFamily) for (const b of inFamily) {
      expect(words.get(a) === words.get(b)).toBe(matchGroupOfFace(a) === matchGroupOfFace(b));
    }
    for (const { show } of theme.families) expect(new Set(show.map(matchGroupOfFace)).size).toBe(1);
  });

  it('changes only pictures and words on the board', () => {
    const plain = (html: string) =>
      html.replace(/aria-label="[^",]*,/g, 'aria-label="*,').replace(/#(chinese|signs)-/g, '#*-');
    const chinese = draw(CHINESE);
    const signs = draw(ROAD_SIGNS);
    expect(signs).toContain('Stop,');
    expect(signs).not.toBe(chinese);
    expect(plain(signs)).toBe(plain(chinese));
    expect(signs.match(/aria-pressed="true"/g)).toHaveLength(1);
  });

  it('drops corner labels when they are switched off', () => {
    expect(renderToStaticMarkup(<FaceSprites theme={CHINESE} labels />)).toContain('<text');
    expect(renderToStaticMarkup(<FaceSprites theme={CHINESE} labels={false} />)).not.toContain('<text');
  });
});
