# Engine reference

Use immutable slot IDs and distinct physical tile IDs. Separate face ID from match group and visual theme. Rules operate on logical coordinates before decorative offsets.

## Inventory

Four copies of each rank 1–9 in dots, bamboo and characters give 108. Four each of East, South, West, North give 16. Four each of red, green and white dragons give 12. Add one each of plum, orchid, chrysanthemum and bamboo flowers and spring, summer, autumn and winter. Total 144 physical tiles and 42 faces. The Big Game uses two sets: pieces 144 to 287 repeat 0 to 143 in the same order. Ordinary faces match identically. Flowers share one group and seasons another. Bamboo flower is distinct from the bamboo suit.

## Classic Turtle fixture

Each slot is a unit square with upper left (x,y) at height z. Ranges include both endpoints. Double all coordinates for integer arithmetic if preferred.

| z | Positions | Count |
|---|---|---:|
| 0 | Rows y=0…7 with first x values 1,3,2,1,1,2,3,1 and lengths 12,8,10,12,12,10,8,12 | 84 |
| 0 | At y=3.5 add x=0,13,14 | 3 |
| 1 | x=4…9 and y=1…6 | 36 |
| 2 | x=5…8 and y=2…5 | 16 |
| 3 | x=6…7 and y=3…4 | 4 |
| 4 | x=6.5 and y=3.5 | 1 |

Draw low to high. The cap overlaps four tiles. Each inner side extension touches two rows. The extra rightmost tile sits beyond the right extension.

## Other layouts

Each has 144 slots, is the same on the left and the right, and lives in its own file in `src/engine/layouts`. Once released, a layout's slots never move, because saved games refer to them by number. Ranges include both endpoints.

| Layout | z | Positions | Count |
|---|---|---|---:|
| Pyramid | 0 | x=0…9 and y=0…6 | 70 |
| | 1 | x=1…8 and y=1…5 | 40 |
| | 2 | x=2…7 and y=1.5…4.5 | 24 |
| | 3 | x=3…6 and y=2.5…3.5 | 8 |
| | 4 | x=4…5 and y=3 | 2 |
| Fortress | 0–2 | Four corner towers, x=0…1 or 12…13 and y=0…1 or 6…7 | 48 |
| | 0–1 | Top wall x=2…11, y=0.5. Bottom wall the same at y=6.5 without the gate at x=6…7. Side walls x=0.5 and 12.5, y=2…5 | 52 |
| | 0 | Keep x=4…9 and y=2…5 | 24 |
| | 1 | Keep x=5…8 and y=2…5 | 16 |
| | 2 | Keep x=6…7 and y=3…4 | 4 |
| Butterfly | 0–2 | Two mirrored wings of 42, 20 and 3 tiles, listed row by row in `butterfly.ts` | 130 |
| | 0 | Antennae x=6 and 8, y=0 | 2 |
| | 0–2 | Body x=7, y=1…6, then 2…5, then 3…4 | 12 |

At the start 38, 46 and 58 tiles are free.

## Big Game layouts

Each has 288 slots in the same 15 by 8 tiles as the Turtle, and is frozen once released.

| Layout | z | Positions | Count |
|---|---|---|---:|
| Great Turtle | 0–2 | Four mirrored flippers: x=1…2 at y=0 and x=0…1 at y=1 | 48 |
| | 0–3 | Head x=0…1, y=3.5 | 8 |
| | 0–1 | Tail x=13…14, y=3.5 | 4 |
| | 0–2 | Shell plates x=2.5…4.5, 6…8 and 9.5…11.5, y=1…6 | 162 |
| | 0–1 | Middle plate x=6…8 at y=0 and y=7 | 12 |
| | 3 | Outer plates y=2…5, middle plate y=1…6 | 42 |
| | 4 | Middle plate y=2…5 | 12 |
| Great Pyramid | 0 | Rows y=0…7 centered, lengths 14,12,14,14,14,14,12,14, and x=0, y=3.5 | 109 |
| | 1–4 | x=2…13 and y=1…6, x=3…12 and y=1.5…5.5, x=4…11 and y=2…5, x=5…10 and y=2.5…4.5 | 172 |
| | 5–6 | x=5…10, y=3.5, and a cap at x=7.5, y=3.5 | 7 |

At the start 60 and 48 tiles are free. The gaps between the Great Turtle's plates keep its rows short, which is what makes it gentle.

## Legal moves

A tile is free if no occupied higher footprint overlaps it in positive area and at least one horizontal side is completely open. A same-layer neighbor blocks a side when edges meet there with positive vertical overlap. Corner contact alone never blocks. Both tiles must be distinct and free before either leaves. Group free tiles by match key. Each group of n contributes n(n−1)/2 unordered pairs. Sort pairs by stable slot IDs for hint cycling.

## Deals

- Random uses a uniform Fisher–Yates permutation of all physical tiles. Allow dead ends, even on opening.
- Solvable starts with all slots occupied. Find a sequence of 72 pairs of simultaneously free slots by simulated removal, backtracking from dead ends. Precompute verified paths for each layout for bounded fallback. Shuffle the physical copies inside each matching group, partition into pairs, shuffle the pair list and assign along the path. Replay the entire witness using the actual rules before accepting. Other choices may still get stuck.
- Classic is the solvable deal above, unchanged, and is stored as `solvable`.
- Relaxed and Challenging use the same solution paths, so they can always be solved. Relaxed lays the two pairs of each group close together along the solution, and Challenging lays them far apart. `npm run levels` has pretend players, half hasty and half careful, who never look ahead or undo, play each numbered pattern hundreds of times. Each layout has its own graded patterns. It keeps 500 patterns for Relaxed that they clear at least 85% of the time, and 500 for Challenging that they clear 3% to 15% of the time. A middling Classic board is cleared a little under half the time on the Turtle, and from about a third (Pyramid) to half (Butterfly) on the others. Grading takes too long to do while someone waits, so the numbers ship in `levelPatterns.ts`. A deal picks one pattern and lays random tiles on it. Run the script again after any change to `levels.ts`, or for a new layout by name.
- On the large layouts Relaxed clears the board from the outside in, round by round, and lays the four pairs of a group close together along that path. Tiles that come free together can hardly trap one another. Challenging uses an ordinary path and lays each of a group's pairs at least 30 steps past the last. The pretend players clear about 90%, 62% and 10% of Great Turtle boards at the three levels, and 87%, 16% and 5% on the Great Pyramid, whose Challenging patterns are those they clear 1% to 6% of the time.
- Daily uses the solvable method with a frozen versioned seed such as `turtle-v1|YYYY-MM-DD` from local date components. Specify a fixed integer PRNG, seed mixing, canonical order and deterministic search budget in code. Avoid wall-time cutoffs, locale sorting, UTC date slicing and ambient randomness. Preserve old generator versions or stored deals. Freeze known date fixtures in tests.
- Shuffle permutes remaining physical tiles over occupied slots only. When two free slots and a matching pair exist, reserve two free slots for that pair, then shuffle the rest. If impossible, preserve state and explain how to undo or restart. A shuffle promises an immediate move only.
