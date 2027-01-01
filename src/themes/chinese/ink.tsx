import { Blend } from './paint';

export const RED = '#B5232B';
export const GREEN = '#14704B';
export const BLUE = '#193E78';

/** Paint lying in a carved groove: darker under the near edge, lighter where the light lands. */
export const INK = { [RED]: 'url(#ink-red)', [GREEN]: 'url(#ink-green)', [BLUE]: 'url(#ink-blue)' } as const;
export type Ink = keyof typeof INK;

/** The same colors wrapped around a round stalk. */
export const CANE = { [RED]: 'url(#cane-red)', [GREEN]: 'url(#cane-green)', [BLUE]: 'url(#cane-blue)' } as const;
export const DEEP = { [RED]: '#7d1219', [GREEN]: '#0a4a30', [BLUE]: '#0d2650' } as const;

export const INK_DEFS = (
  <>
    <Blend id="ink-red" list={[[0, '#8f151d'], [0.45, RED], [1, '#cb3a3c']]} />
    <Blend id="ink-green" list={[[0, '#0b5236'], [0.45, GREEN], [1, '#238a60']]} />
    <Blend id="ink-blue" list={[[0, '#0f2a57'], [0.45, BLUE], [1, '#2d5a9e']]} />
    <Blend id="cane-red" to={[1, 0]} list={[[0, '#8f151d'], [0.3, '#dd5a55'], [0.55, RED], [1, '#7d1219']]} />
    <Blend id="cane-green" to={[1, 0]} list={[[0, '#0d5b3c'], [0.3, '#4fae7f'], [0.55, GREEN], [1, '#0a4a30']]} />
    <Blend id="cane-blue" to={[1, 0]} list={[[0, '#12315f'], [0.3, '#5c87c6'], [0.55, BLUE], [1, '#0d2650']]} />
  </>
);
