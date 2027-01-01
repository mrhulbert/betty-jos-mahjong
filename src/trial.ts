/**
 * True only in "npm run build:trial-288", the private page for judging the 288-tile layout.
 * It opens on that layout and keeps its saves apart from every other copy of the game.
 * Playwright reads this file without Vite, where there is no env.
 */
export const LARGE_TRIAL = import.meta.env?.MODE === 'trial-288';
