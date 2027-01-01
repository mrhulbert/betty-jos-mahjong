# Release checks

Automate engine and state tests. Run browser flows against production builds. Record command, environment, result and evidence. Mark untested hardware explicitly.

## Engine

- [ ] Count 144 unique IDs, 42 faces, 36 groups and layers 87/36/16/4/1. Check every slot against the fixture. Initially 35 tiles are free, including the cap and outermost extensions.
- [ ] Exercise partial cover, corner-only contact, one open side, both blocked, half-row extensions and cap removal. Reject self-matches and a pair where removing one would free the other.
- [ ] Accept two distinct flowers or seasons within family. Reject cross-family and similar unmatched suits. Four free identical tiles yield six matches.
- [ ] Replay 72 legal removals to empty for each of at least 1,000 solvable seeds and a leap year's daily dates. Include deterministic fallback coverage. Verify random mode accepts a stuck fixture.
- [ ] Check every layout for 144 supported, non-overlapping, symmetrical slots in frozen order, with its own fallback paths and 1,000 solved seeds.
- [ ] Check both 288-tile layouts for two full sets, support and no overlap within the Turtle's width and height. Keep a Big Game and a regular game side by side through reloads and backups.
- [ ] On every layout, check that Relaxed, Classic and Challenging deals are always solvable and stay clearly apart when graded by fresh pretend games and by a player who only follows hints.
- [ ] Compare full daily face arrays across browser engines for the same local date, including leap day. Test midnight, DST, timezone differences and offline date changes.

## Play and saves

- [ ] Select, deselect, transfer and ignore blocked taps. Verify hint cycling, count changes, optional highlighting and rapid double input during fade.
- [ ] Shuffle preserves holes and inventory and offers a move if possible. Test impossible shuffle and all four dead-end choices. Undo through a shuffle after reload. Restart the original deal. Cancel destructive actions.
- [ ] Check first-selection timing, hidden timer, overlapping pause reasons, closed browser and restored clock. Verify a final pair records exactly one win across reloads.
- [ ] Test starts, win percentages, means, totals, streaks, best times, assisted flags and first/tied records separately by mode, level and layout. Open a save made before levels and find its Solvable records under Classic on the Turtle. Verify rotating messages and exact About copy.
- [ ] Switch regular → daily → prior date → regular. Restore each independently after reload. Finish yesterday late without repairing a streak. Replay without duplicating records. Check calendar, gold check and disabled future dates.
- [ ] Export and import in a fresh profile. Compare settings, records and undo history. Reject malformed or incompatible files without data loss. Simulate storage failure.

## Browser and deployment

- [ ] Run Chromium, Firefox and WebKit flows. Inspect Mac Safari and Windows Edge when available. Capture desktop, narrow laptop and phone screenshots in both orientations. Check zoom, Fit Board, safe areas, fullscreen fallback and actual iPhone Safari where possible.
- [ ] Test keyboard-only play, every shortcut, focus return, screen-reader labels, contrast, reduced motion, mute, volume and all four audio cues. Check help examples and alternate theme fixture.
- [ ] Serve builds at / and a repository subpath. Check for missing assets, console errors and external requests other than the private scoreboard's. Verify icon, manifest, worker scope, offline cold launch, next daily offline and update with an unfinished game. Document installation checks on supported devices.
- [ ] Deliver reproducible commands, screenshots, test summary, known limitations and both hosting guides. Do not claim a live deployment without authorization and verification.
