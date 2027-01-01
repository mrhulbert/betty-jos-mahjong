# Engine reference

Use immutable slot IDs and distinct physical tile IDs. Separate face ID from match group and visual theme. Rules operate on logical coordinates before decorative offsets.

## Inventory

Four copies of each rank 1–9 in dots, bamboo and characters give 108. Four each of East, South, West, North give 16. Four each of red, green and white dragons give 12. Add one each of plum, orchid, chrysanthemum and bamboo flowers and spring, summer, autumn and winter. Total 144 physical tiles and 42 faces. Ordinary faces match identically. Flowers share one group and seasons another. Bamboo flower is distinct from the bamboo suit.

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

## Legal moves

A tile is free if no occupied higher footprint overlaps it in positive area and at least one horizontal side is completely open. A same-layer neighbor blocks a side when edges meet there with positive vertical overlap. Corner contact alone never blocks. Both tiles must be distinct and free before either leaves. Group free tiles by match key. Each group of n contributes n(n−1)/2 unordered pairs. Sort pairs by stable slot IDs for hint cycling.

## Deals

- Random uses a uniform Fisher–Yates permutation of all physical tiles. Allow dead ends, even on opening.
- Solvable starts with all slots occupied. Find a sequence of 72 pairs of simultaneously free slots by simulated removal, backtracking from dead ends. Precompute verified paths for bounded fallback. Shuffle the physical copies inside each matching group, partition into pairs, shuffle the pair list and assign along the path. Replay the entire witness using the actual rules before accepting. Other choices may still get stuck.
- Classic is the solvable deal above, unchanged, and is stored as `solvable`.
- Relaxed and Challenging use the same solution paths, so they can always be solved. Relaxed lays the two pairs of each group close together along the solution, and Challenging lays them far apart. `npm run levels` has pretend players, half hasty and half careful, who never look ahead or undo, play each numbered pattern hundreds of times. It keeps 500 patterns for Relaxed that they clear at least 85% of the time, and 500 for Challenging that they clear 3% to 15% of the time. A middling Classic board is cleared a little under half the time. Grading takes too long to do while someone waits, so the numbers ship in `levelPatterns.ts`. A deal picks one pattern and lays random tiles on it. Run the script again after any change to `levels.ts`.
- Daily uses the solvable method with a frozen versioned seed such as `turtle-v1|YYYY-MM-DD` from local date components. Specify a fixed integer PRNG, seed mixing, canonical order and deterministic search budget in code. Avoid wall-time cutoffs, locale sorting, UTC date slicing and ambient randomness. Preserve old generator versions or stored deals. Freeze known date fixtures in tests.
- Shuffle permutes remaining physical tiles over occupied slots only. When two free slots and a matching pair exist, reserve two free slots for that pair, then shuffle the rest. If impossible, preserve state and explain how to undo or restart. A shuffle promises an immediate move only.
