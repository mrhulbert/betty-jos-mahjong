import { TURTLE } from '../src/engine/layout';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { dealDaily } from '../src/engine/deal';
import { FACES, matchGroupOfFace } from '../src/engine/tiles';
import { CHINESE as CHINESE_ART } from '../art/chinese';
import { SIGN_FACES } from '../art/signs';
import { MATERIALS, type Material } from '../src/storage/schema';
import { THEMES } from '../src/themes';
import { tilePicture, type Theme } from '../src/themes/theme';
import { Board } from '../src/ui/Board';
import { BoardView } from '../src/ui/boardView';

const draw = (theme: Theme, labels = true, material: Material = 'ivory', names = false) =>
  renderToStaticMarkup(
    <Board layout={TURTLE} view={new BoardView(TURTLE)}
      theme={theme} material={material} labels={labels} names={names} tiles={dealDaily('2027-01-01').board} selected={143} hint={null} departure={null} highlight
      onSelect={() => {}}
    />,
  );

const { chinese: CHINESE, signs: ROAD_SIGNS, birds: BIRDS } = THEMES;

describe('themes', () => {
  it.each(Object.values(THEMES))('$name names and pictures all 42 faces differently', (theme) => {
    expect(new Set(FACES.map((face) => theme.faces[face])).size).toBe(42);
    for (const [labels, names] of [[true, false], [false, false], [true, true]] as const) {
      const pictures = MATERIALS.flatMap((material) => FACES.map((face) => tilePicture(theme, material, face, labels, names)));
      expect(pictures.every(Boolean)).toBe(true);
      expect(new Set(pictures).size).toBe(42 * MATERIALS.length);
    }
  });

  it.each([
    ['chinese', (face: (typeof FACES)[number]) => CHINESE_ART.faces[face].family],
    ['signs', (face: (typeof FACES)[number]) => SIGN_FACES[face].family],
    ['birds', (face: (typeof FACES)[number]) => BIRDS.faces[face].match(/Hummingbird|Owl/)?.[0]],
  ] as const)('%s labels exactly the two families whose designs differ', (id, word) => {
    const inFamily = FACES.filter(word);
    expect(inFamily).toEqual(FACES.filter((face) => matchGroupOfFace(face) !== face));
    for (const a of inFamily) for (const b of inFamily) {
      expect(word(a) === word(b)).toBe(matchGroupOfFace(a) === matchGroupOfFace(b));
    }
    for (const { show } of THEMES[id].families) expect(new Set(show.map(matchGroupOfFace)).size).toBe(1);
  });

  it('changes only pictures and words on the board', () => {
    const plain = (html: string) =>
      html.replace(/aria-label="[^",]*,/g, 'aria-label="*,').replace(/pictures\/(chinese|signs|birds)-/g, 'pictures/*-');
    const chinese = draw(CHINESE);
    const signs = draw(ROAD_SIGNS);
    expect(signs).toContain('Stop,');
    expect(signs).not.toBe(chinese);
    expect(plain(signs)).toBe(plain(chinese));
    const birds = draw(BIRDS);
    expect(birds).toContain('Northern Cardinal,');
    expect(plain(birds)).toBe(plain(chinese));
    expect(signs.match(/aria-pressed="true"/g)).toHaveLength(1);
  });

  it('uses the pictures without corner labels when they are switched off', () => {
    expect(draw(CHINESE)).not.toContain('-plain');
    for (const material of MATERIALS) for (const face of FACES) {
      expect(tilePicture(CHINESE, material, face, false, false)).toContain(`${face}-plain`);
      expect(tilePicture(ROAD_SIGNS, material, face, false, false).includes('-plain')).toBe(!!SIGN_FACES[face].family);
      expect(tilePicture(BIRDS, material, face, false, false).includes('-plain')).toBe(matchGroupOfFace(face) !== face);
    }
  });

  it('shows every bird a name when names are on, and leaves the other sets alone', () => {
    for (const material of MATERIALS) for (const labels of [true, false]) for (const face of FACES) {
      const single = matchGroupOfFace(face) === face;
      expect(tilePicture(BIRDS, material, face, labels, true)).toContain(`birds-${face}${single ? '-named' : ''}.webp`);
      for (const theme of [CHINESE, ROAD_SIGNS]) {
        expect(tilePicture(theme, material, face, labels, true)).toBe(tilePicture(theme, material, face, labels, false));
      }
    }
    expect(draw(BIRDS)).not.toContain('-named');
    expect(draw(BIRDS, true, 'oak', true)).toContain('pictures/oak/birds-dots-1-named');
  });

  it('changes only the pictures when the tiles are wood', () => {
    const ivory = draw(CHINESE);
    for (const [material, blank] of [['oak', '#b9793a'], ['walnut', '#5e341b']] as const) {
      const wood = draw(CHINESE, true, material);
      expect(wood).toContain(`pictures/${material}/chinese-`);
      expect(wood.replaceAll(`pictures/${material}/`, 'pictures/').replaceAll(blank, '#d9c39b')).toBe(ivory);
    }
  });
});
