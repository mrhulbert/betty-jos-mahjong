/** Every line here comes from MESSAGES.md. The About text must stay exactly as written. */
export const ABOUT = [
  "Betty Jo's Mahjong",
  'Made to honor Betty Jo.',
  'One pair at a time.',
  'Road Signs Sue -- Road Signs!',
] as const;

export const CLEARED_LINES = [
  'One pair at a time, you made it!',
  'You stayed with it and cleared the board.',
  'Another board cleared! Every game is a chance to try a new strategy.',
  'Take a moment to enjoy that last match. You earned it.',
  'Patience paid off. You found your way through the stack.',
  'Board cleared! Each round gives you practice spotting new patterns.',
] as const;

export const BEST_LINES = [
  'A new personal best! Your practice is paying off.',
  "You beat your previous best. That's progress worth celebrating!",
] as const;

/** Names undoing and shuffling, so it is only shown when both are possible. */
export const STUCK_WITH_OPTIONS = 'Time for a fresh perspective. Try undoing a move or shuffling the tiles.';
export const STUCK = "Every game teaches us something. Let's try another approach.";

/** Picks any line except the one shown last time. */
export function nextLine(lines: readonly string[], last: string | null, pick: (limit: number) => number): string {
  const choices = lines.filter((line) => line !== last);
  return choices[pick(choices.length)]!;
}
