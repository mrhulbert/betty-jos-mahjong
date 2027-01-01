# Betty Jo's Mahjong

A quiet, single-player Mahjong Solitaire game, made to honor Betty Jo. It runs in the browser, works offline once loaded, and keeps every save on the player's own device.

![The board](docs/screenshots/desktop.png)

Settings offers three tile sets, Traditional Chinese, American Road Signs and Backyard Birds. They can be changed in the middle of a game.

![The same board with road signs](docs/screenshots/signs-desktop.png)

![The same board with backyard birds](docs/screenshots/birds-desktop.png)

With the birds, Settings also has Bird names. It adds a name to each tile, and shows the full name of the bird you choose.

![Backyard birds with their names](docs/screenshots/birds-named.png)

The tiles can be ivory, oak or walnut, and the table emerald, navy, burgundy or charcoal.

| Walnut on navy | Oak on burgundy |
|---|---|
| ![Walnut tiles on navy felt](docs/screenshots/walnut-navy.png) | ![Oak tiles on burgundy felt](docs/screenshots/oak-burgundy.png) |

Regular games come in three levels, Relaxed, Classic and Challenging, plus Random. The level changes how forgiving the deal is, and a board at any of the three can always be solved.

Regular games have four layouts, the Turtle, Pyramid, Fortress and Butterfly. Each keeps its own statistics, and the Daily Game is always the Turtle.

| Pyramid | Fortress | Butterfly |
|---|---|---|
| ![Pyramid](docs/screenshots/pyramid.png) | ![Fortress](docs/screenshots/fortress.png) | ![Butterfly](docs/screenshots/butterfly.png) |

The Big Game has 288 tiles, two full sets, and its own saved place beside the regular game. It has two layouts, the gentler Great Turtle and the harder Great Pyramid.

| Great Turtle | Great Pyramid |
|---|---|
| ![Great Turtle](docs/screenshots/great-turtle.png) | ![Great Pyramid](docs/screenshots/great-pyramid.png) |

## Run it

Use Node 22.12 or newer. It was built and tested with 22.24.0.

```sh
npm ci
npm test
npm run build
npm run preview
```

Open the address that `preview` prints. Opening `index.html` straight from disk will not work.

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm test` | Rules, deals, saves and records, once |
| `npm run typecheck` | Strict TypeScript check |
| `npm run test:e2e` | Browser tests in Chromium against production builds at `/` and `/betty/` |
| `npm run test:e2e:all` | The same in Playwright's Chromium, Firefox and WebKit |
| `npm run build` | Production files in `dist` |
| `npm run preview` | Serves `dist` |
| `npm run build:trial` | A copy in `dist-trial` for a claude.ai preview page, without offline play |
| `npm run screenshots` | Redraws `docs/screenshots` |
| `npm run levels` | Grades board patterns for Relaxed and Challenging again, in two to three minutes for the four regular layouts and over ten more for the two large ones. Add a layout's name to grade only that one |
| `npm run icons` | Redraws the PNG icons from `icon.svg` |

Before the browser tests, run `npx playwright install` once.

## Publish it

Play it at https://mrhulbert.github.io/betty-jos-mahjong/. To publish a new version there, run the workflow again (step 3 below). Pick one address and keep it: saves belong to one browser at one address. Save a backup in Settings before moving. Anyone who can open the site can read the dedication.

### GitHub Pages

1. Push this folder to a GitHub repository.
2. In Settings, Pages, set Source to GitHub Actions.
3. On the Actions tab, open Publish to GitHub Pages and choose Run workflow on the default branch.
4. Open the address shown when it finishes. The workflow finds the right base path for both project and root addresses.

### Cloudflare Pages

1. In Workers & Pages, create a Pages project and connect the repository.
2. Set the production branch, and set the root directory to the folder that holds `package.json`.
3. Build command `npm run build`, output directory `dist`.
4. Leave `BASE_PATH` unset. Cloudflare reads the Node version from `.nvmrc`.
5. Leave Web Analytics off. The page's content policy blocks outside scripts in any case.

### Install it

Wait until Settings says "Ready. You can play without an internet connection." The game itself is saved first, and the other tile sets follow. Then:

- Chrome or Edge: Install, in the address bar.
- Safari on a Mac: File, Add to Dock.
- Safari on iPhone: Share, Add to Home Screen.

Open it once from the new icon while online, then try it offline. On iPhone the installed copy keeps its own saves, so bring old ones over with a backup.

## How it is put together

| Folder | Contents |
|---|---|
| `src/engine` | Tiles, the six layouts, rules, seeded numbers and deals. No browser code. |
| `src/game` | One attempt, the session and its clock, records, dates and wording |
| `src/storage` | Save format, checks, migration, backups and IndexedDB. `saving.ts` decides what to write and makes up for failed writes |
| `src/themes` | The tile sets: names and finished pictures for the 42 faces |
| `art` | The drawings behind the tiles, and how they are carved and photographed. See [art/README.md](art/README.md). |
| `src/ui` | React screens, board, sound and styles. `boardView.ts` holds zoom, pan and arrow-key movement |
| `GLOSSARY.md` | What the game's own words mean |
| `src/counting.ts` | What the published game reports to the private scoreboard, and its address |
| `counter` | The [private scoreboard](counter/README.md), a separate Cloudflare Worker |
| `scripts/offline-plugin.ts` | Writes the service worker and content policy at build time |

Four things to leave alone:

- **Daily deals are frozen.** `random.ts`, the `turtle-v1` path in `deal.ts`, the tile order and the slot order decide every date's board. The graded patterns for Relaxed and Challenging depend on them too. To change dealing, add a new version beside the old one. Tests compare known dates.
- **Layouts are frozen once released.** Saved games refer to tiles' places by number, so moving one would spoil them.
- **Classic is stored as `solvable`.** That was its name before there were levels. Saves, backups and the scoreboard all rely on it.
- **Saves are versioned.** When a stored shape changes, raise `SCHEMA_VERSION` and add a step to `MIGRATIONS` in `src/storage/schema.ts`.

## Choices made where the brief was open

- New Game from a daily board offers to continue a regular game in progress or replace it.
- A win that used help competes only with other wins that used help, and the message says which.
- Play Again on a daily board replays that date as practice.
- Only one window plays at a time. A second one offers to take over, so two copies cannot overwrite each other.
- If a save cannot be read, it is left untouched until the player restores a backup or starts fresh.
- On a sideways phone the six buttons rest on the felt beside the board. That makes the tiles about a quarter larger than upright.

See [test results and limits](docs/TEST-RESULTS.md) and [artwork and licenses](docs/ATTRIBUTION.md).
