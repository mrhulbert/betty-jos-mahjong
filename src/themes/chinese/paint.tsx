import { Children, cloneElement, isValidElement, type FC, type ReactElement, type ReactNode } from 'react';

/** Drawing tools shared by the painted faces. Everything is fixed geometry, so a face never changes between visits. */

export type Point = readonly [x: number, y: number, width: number];

const r1 = (n: number) => Math.round(n * 10) / 10;

/** A brush stroke through points, swelling and thinning to the width given at each. */
export function brush(points: readonly Point[], steps = 5): string {
  const at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))]!;
  const spline = (a: number, b: number, c: number, d: number, t: number) =>
    0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  const line: Point[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    for (let s = 0; s < steps; s++) {
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      const t = s / steps;
      line.push([spline(a[0], b[0], c[0], d[0], t), spline(a[1], b[1], c[1], d[1], t), b[2] + (c[2] - b[2]) * t]);
    }
  }
  line.push(at(points.length - 1));
  const side = (sign: number) =>
    line.map(([x, y, w], i) => {
      const [px, py] = line[Math.max(0, i - 1)]!;
      const [nx, ny] = line[Math.min(line.length - 1, i + 1)]!;
      const length = Math.hypot(nx - px, ny - py) || 1;
      return `${r1(x - ((ny - py) / length) * (w / 2) * sign)} ${r1(y + ((nx - px) / length) * (w / 2) * sign)}`;
    });
  return `M${side(1).join('L')}L${side(-1).reverse().join('L')}Z`;
}

/** A pointed leaf or petal from 0,0 straight up. belly moves the widest part, 0 at the base and 1 at the tip. */
export function leaf(length: number, width: number, belly = 0.45, bend = 0): string {
  const y = -length * belly;
  const w = width / 2;
  return `M0 0C${r1(-w * 1.25)} ${r1(y * 0.55)} ${r1(-w * 1.15 + bend * 0.5)} ${r1(y - length * 0.28)} ${r1(bend)} ${r1(-length)}C${r1(w * 1.15 + bend * 0.5)} ${r1(y - length * 0.28)} ${r1(w * 1.25)} ${r1(y * 0.55)} 0 0Z`;
}

/** A full, rounded petal from 0,0 straight up, with a faint dip at the tip. */
export function roundPetal(length: number, width: number): string {
  const w = width / 2;
  const l = length;
  return `M0 0C${r1(-w * 0.7)} ${r1(-l * 0.18)} ${r1(-w * 1.25)} ${r1(-l * 0.6)} ${r1(-w * 0.72)} ${r1(-l * 0.9)}C${r1(-w * 0.45)} ${r1(-l * 1.06)} ${r1(-w * 0.12)} ${r1(-l * 1.02)} 0 ${r1(-l * 0.95)}C${r1(w * 0.12)} ${r1(-l * 1.02)} ${r1(w * 0.45)} ${r1(-l * 1.06)} ${r1(w * 0.72)} ${r1(-l * 0.9)}C${r1(w * 1.25)} ${r1(-l * 0.6)} ${r1(w * 0.7)} ${r1(-l * 0.18)} 0 0Z`;
}

/** A small steady wobble, so repeated shapes do not look stamped. From -1 to 1. */
export const wobble = (n: number) => Math.sin(n * 12.9898 + 4.1) * 0.6 + Math.sin(n * 7.233) * 0.4;

export const around = (count: number) => Array.from({ length: count }, (_, i) => (360 / count) * i);

type Stop = readonly [offset: number, color: string, opacity?: number];
const stops = (list: readonly Stop[]) =>
  list.map(([offset, color, opacity], i) => <stop key={i} offset={offset} stopColor={color} stopOpacity={opacity} />);

/** Straight blend. The default runs with the light, from the upper left. */
export function Blend({ id, list, to = [1, 1] }: { id: string; list: readonly Stop[]; to?: readonly [number, number] }) {
  return <linearGradient id={id} x1="0" y1="0" x2={to[0]} y2={to[1]}>{stops(list)}</linearGradient>;
}
export function Glow({ id, list }: { id: string; list: readonly Stop[] }) {
  return <radialGradient id={id}>{stops(list)}</radialGradient>;
}

/** Soft color behind a scene. It is paint only, so nothing is carved for it. */
export const WASH = 'wash';

type Props = { children?: ReactNode; className?: string; fill?: string; stroke?: string; opacity?: number | string };

/**
 * The same drawing in one flat color, for the carved edges around it.
 * Small drawing components here hold no state, so they can simply be called.
 */
export function silhouette(node: ReactNode): ReactNode {
  return Children.map(node, (child) => {
    if (!isValidElement(child)) return null;
    const element = child as ReactElement<Props>;
    if (typeof element.type === 'function') return silhouette((element.type as FC<Props>)(element.props) as ReactNode);
    const { fill, stroke, children, className } = element.props;
    if (className === WASH) return null;
    const flat: Props = { opacity: 1 };
    if (fill && fill !== 'none') flat.fill = 'currentColor';
    if (stroke && stroke !== 'none') flat.stroke = 'currentColor';
    return cloneElement(element, flat, ...(children ? [silhouette(children)] : []));
  });
}
