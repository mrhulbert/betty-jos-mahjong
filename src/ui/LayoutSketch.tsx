import type { Layout } from '../engine/layout';
import { extent, layersOf, spot } from './boardView';
import { CELL_H, CELL_W } from './Tile';

/** A small plan of a layout in plain ivory, paler as it rises. */
export function LayoutSketch({ layout }: { layout: Layout }) {
  const { x, y, w, h } = extent(layout);
  return (
    <svg className="layout-sketch" viewBox={`${x} ${y} ${w} ${h}`} aria-hidden="true" focusable="false">
      {layersOf(layout).flatMap((layer, z) => layer.map((slot) => {
        const at = spot(slot);
        return <rect key={slot.id} className={`sketch-${z}`} x={at.x + 3} y={at.y + 3} width={CELL_W - 2} height={CELL_H - 2} rx={9} />;
      }))}
    </svg>
  );
}
