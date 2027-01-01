# Test results and limits

Run on January 1, 2027 on Ubuntu 24.04 with Node 22.24.0. Full output is in `docs/results`.

| Check | Command | Result |
|---|---|---|
| Types | `npm run typecheck` | No errors |
| Rules, deals, saves, records, themes | `npm test` | 198 of 198 passed |
| Production builds in Chromium 153, at `/` and `/betty/` | `npm run test:e2e` | 37 of 37 passed (the other 10 entries only draw screenshots) |
| Production build in Firefox 162 | `npm run test:engines -- firefox <geckodriver> <firefox>` | 14 of 14 passed |
| Production build in WebKitGTK 2.52 | `npm run test:engines -- webkit <WebKitWebDriver>` | 14 of 14 passed |
| Known problems in packages | `npm audit` | None found |

## What they cover

- **Rules:** tile inventory, every Turtle slot, 35 opening free tiles, the shape, symmetry and support of the three other regular layouts, the two full sets and support of both Big Game layouts, all blocking cases, flower and season families, hint order.
- **Deals:** 1,000 solvable seeds on each of the six layouts and all 366 dates of 2028 replayed to an empty board, the fallback paths, a stuck random deal, and six frozen dates. Firefox and WebKit dealt two of those dates, one a leap day, exactly as frozen.
- **Levels:** all 1,000 patterns on each layout behind Relaxed and Challenging replayed to an empty board. In fresh deals of each level on every layout, pretend players do worse from Relaxed to Classic to Challenging, and so does one who only follows hints, except that this player hardly ever clears a Classic or Challenging Big Game, so those two are not compared. Each level is chosen in Settings, dealt next and counted on its own, and a save or backup from before levels opens with its Solvable games under Classic.
- **Layouts:** each one is chosen in Settings, dealt next, kept through a reload, and counted on its own. Every tile is in view and every free tile can be tapped at six sizes from 320 by 568 to 1440 by 900.
- **Big Game:** its button, saved place, dialogs and records, switching to the regular game and back with both boards kept through a reload, a win, and a backup. It fits at the same eight sizes.
- **Play:** selecting, rapid taps during the fade, hints, highlight, unlimited undo through a shuffle and a reload, restart, both kinds of dead end, every confirmation and its cancel.
- **Time and records:** every pause reason, sleep, reloads, streaks across leap day, new year and daylight saving, late finishes, practice rounds, ties, personal bests, message rotation.
- **Tile sets:** all 42 faces named and pictured in all three sets, with and without corner labels, the two family labels, and a change of set mid-game that keeps the board, selection, count and undo history and survives a reload.
- **Bird names:** the switch appears with the bird tiles only. It puts a name on every single bird in ivory, oak and walnut, leaves the two families and the other tile sets as they were, and survives a reload. The chosen bird's full name shows in text of at least 16 pixels inside the window at four sizes, upright and sideways phones included.
- **Materials and tables:** all 42 faces of every set pictured in ivory, oak and walnut. Changing wood and table mid-game keeps the board and undo history, survives a reload, moves the phone's address bar color, and passes axe on all three new tables. Every picture was also looked over by eye, on boards at computer and phone size, the two Big Game layouts included.
- **Saves:** switching boards, backup to a fresh profile, 28 kinds of damaged backup, backup failures shown inside Settings, failed writes and recovery, an older save that still opens when its new copy cannot be stored, a second window. Hundreds of random actions with writes failing now and then always leave the stored save equal to the one being played.
- **Access:** automated axe checks on the board and five dialogs, keyboard play, shortcuts, focus return, reduced motion, mute, and the tap, match, undo and shuffle sounds triggering.
- **Fit:** the whole board and every control inside the window at eight sizes from 320 by 568 to 1920 by 1080, with targets of at least 44 pixels.
- **Offline:** cold start with the server off at both addresses, the next day's board offline, and an update that waits, asks first if moves are not saved, and keeps the game. Every picture in all three sets, and the birds in both woods, loads with the server off. The board's pictures arrive before any offline saving starts. A visit cut short after the game and its starting tiles are saved still opens offline, and a later visit saves the rest. An update downloads no unchanged picture again and ends with every picture saved.
- **Privacy:** every browser test fails on a console error or any request to another site. The one exception is the private scoreboard, tested with the production build answered as if at its published address: one visit, one start and nothing else is sent, a reload does not count twice, a device the owner marks counts as theirs from then on, and play goes on when the scoreboard is down. Reports to the real scoreboard are not part of these tests.

## First visit

Timed in Chromium as an iPhone 13 with a processor four times slower, over a connection held to the speed shown. The server was a local copy that sends files the way GitHub Pages does. One run each.

| Connection | | Controls | Board drawn | Opens offline | All tile sets saved |
|---|---|---|---|---|---|
| 10 Mbps | 1.8.0 | 2 s | 2 s | 18 s | 18 s |
| 10 Mbps | 1.8.1 | 2 s | 2 s | 4 s | 16 s |
| 1.6 Mbps | 1.8.0 | 2 s | 6 s | 74 s | 74 s |
| 1.6 Mbps | 1.8.1 | 2 s | 6 s | 13 s | Not timed |

## Not tested

- **Real devices:** iPhone or iPad Safari, Mac Safari, Windows Edge. WebKitGTK shares Safari's engine but is not Safari.
- **Levels by feel:** the grading comes from pretend players. People have not yet compared the levels, on any layout.
- **The carved tiles, road signs, birds, levels, new layouts, Big Game, woods and tables in Firefox and WebKit:** the 14-point runs above were made before them.
- **Installing** the app on any device, and safe areas around a real notch.
- **Screen readers:** names, states and announcements were checked in the page, but nobody has listened to them in VoiceOver or NVDA.
- **Sound by ear:** tests confirm the sounds start, and their length and loudness were measured from rendered audio. They have not been judged by ear.
- **Full screen:** the button was not exercised.
- **The full browser suite in Firefox and WebKit:** Playwright's own builds of those could not be downloaded here, so a shorter check ran in them. `npm run test:e2e:all` runs everything on a machine that has them.
- **Hosting:** the Pages workflow has run and published the game on GitHub Pages. Cloudflare Pages has not been used.

## Known limits

- Saves live in one browser at one address. Only a backup moves them.
- On an upright phone the tiles are small. Turning the phone or pinching helps.
- Full screen does not exist in iPhone Safari, so the button is hidden there.
