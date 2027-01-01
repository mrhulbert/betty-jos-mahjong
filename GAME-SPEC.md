# Play and progress

## Regular play

Open directly on the last active unfinished game or a fresh solvable board. Offer Turtle (default), Pyramid, Fortress and Butterfly layouts in Settings for future regular deals, drawn as small plans. Offer Relaxed, Classic (default), Challenging and Random in Settings for future regular deals. The levels change only how forgiving the deal is. They never add timers, limits or penalties, and every level can always be solved. Classic is the original Solvable deal under a new name. A setting change leaves the current board intact. Show mode, layout, elapsed time, tiles left and available pairs. Recompute after every board change.

Select a free tile to outline it in gold. Select it again to clear. A different free nonmatch takes selection silently. Ignore blocked taps. Remove a legal pair exactly once. Hint outlines a pair until selection, cycling distinct legal pairs on repeat. Never play a move automatically. Highlight optionally dims blocked tiles, off initially.

Unlimited Undo restores exact previous positions and faces, including across shuffles and reloads. Shuffle is always available during play when a legal pair can be made. Restart restores the original deal. Confirm before Restart or New Game would discard progress. Cancel preserves state. At zero matches with tiles left, offer Shuffle, Undo, Restart and New Game. Explain unavailable actions. Never force a loss or shuffle. From daily play New Game opens regular play with any existing regular progress protected.

Start timing on first successful tile selection. Pause manually, while hidden, closed or in menus and dialogs. Resume only when all pause reasons clear. Hide timer independently. Stop on the last pair. Show the win dialog once, then offer Play Again and View Statistics.

## Big Game

Offer a second undated game of 288 tiles, two full sets, so every ordinary tile comes eight times and each family has eight members. A button beside the name of the game goes to it and back. It keeps its own saved board, so neither size ever replaces the other. Settings offers its two layouts, the Great Turtle (default, gentler) and the Great Pyramid (harder). The kind of game applies to both sizes. New Game deals the size in play, and from a daily board a regular one. Everything else follows regular play. The Daily Game stays at 144 tiles.

## Daily Game

Use a calendar button with today's gold completion check. Give today a dated solvable Turtle regardless of regular mode or layout. Allow switching among regular, today and any earlier date without losing any board. Keep one regular save, one Big Game save and independent dated saves. Allow finishing yesterday after midnight. Refresh today at local midnight and on focus without replacing the open board. Never offer future dates.

Show a monthly calendar with distinct accessible states for completed, in progress, available and future dates. Track unique daily completions, current and longest streak, best daily time and assistance per result. Allow unlimited hints, undo, shuffle and restart. Late completions fill the calendar but cannot repair streaks. No countdowns, rewards, notifications or pressure.

## Records and implementation defaults

Keep Relaxed, Classic, Challenging, Random and Daily separate. Records made as Solvable belong to Classic. Keep each layout's regular records separate too, since one can be quicker to clear than another. Records from before layouts belong to the Turtle. For each layout and regular mode show starts, wins, win percentage, best time, best unassisted time, mean winning time, total active play time, current and longest winning streak and total pairs matched. Show a dash for unavailable records.

Use these proposed conventions for edge cases:

- First selection starts an attempt. Replacing or restarting a started unfinished regular attempt breaks the streak for its mode and layout. Resume and switching modes preserve it. Restart resets clock, history and attempt counters. Wins divided by starts includes active attempts. Count successful removals as activity even if undone.
- Successful hints, undos and shuffles mark an attempt assisted permanently. Highlight and corner labels are accessibility preferences. Undo never rewinds time or usage counts.
- First win per daily date sets that date's record. Replays are practice. Only a win on the puzzle's own local date qualifies for streaks. Count consecutive qualifying dates through today, or yesterday while today remains open. Use calendar arithmetic across daylight saving changes.
- Persist completed results idempotently with unique attempt IDs. A reload cannot duplicate a win.

## Device storage and privacy

Use versioned local storage such as IndexedDB. Save after each action, periodically while timing and on visibility changes. Persist original and current deals, undo history, elapsed active time, assistance, settings, records, active slot and dated results. Avoid counting offline time. Warn if saving fails and offer export.

Settings provides JSON export and import for all progress, preferences and statistics. Validate versions, shapes, tile counts and history before replacement. Confirm replacement, apply atomically and preserve old data on failure. Explain that clearing site data can erase saves. No third-party runtime requests, telemetry or sign-in, except the private scoreboard.

The published game reports each visit, start and win to the scoreboard in `counter`, with only the kind of game, whether it was a Big Game, winning time, whether help was used and whether the device is one Jon has marked as their own. To count players, a visit also says how many whole days ago this browser last opened the game, or that it is new. Send no names, identifiers or anything linking one game to another. Play never waits for it, works the same without it, and shows players no counts. Settings says plainly what is counted. Games played offline or on any other address are not counted.

Installable PWA with a custom Mahjong tile icon, 192 and 512 px icons, maskable variant and Apple touch icon. Precache the full local app including artwork, audio, help and fonts. On a first visit the board draws first, then the game and its starting tiles are saved for offline play, then the other tile sets. An update saves everything before it is offered and reuses pictures that have not changed. Update without interrupting play or deleting saves. A new daily must work offline after initial caching.
