# Betty Jo's Mahjong

The words this game's code and documents use for playing one board.

## Language

**Big Game**:
The undated game with 288 tiles. The one with 144 is the **Regular Game**. Each has its own saved place.
_Avoid_: extended game, large mode, double set

**Board View**:
Where the player is looking: how far the board is zoomed in, which part of it shows, and where the **Cursor** is. It never changes the game itself.
_Avoid_: viewport, camera, pan and zoom

**Cursor**:
The one free tile the keyboard is on. Moving it chooses nothing.
_Avoid_: focus, current tile, selection

**Selected** tile:
The free tile the player has chosen and is waiting to match, outlined in gold. It can be a different tile from the **Cursor**.
_Avoid_: active tile, picked tile

**Material**:
What the tiles look cut from: ivory, oak or walnut. It is separate from the tile set, which is what the faces show.
_Avoid_: skin, finish

**Table**:
The color of the felt: emerald, navy, burgundy or charcoal.
_Avoid_: theme, background

**Save**:
Everything the game keeps on one device: games in progress, results and settings.
_Avoid_: state, profile, database

**Backup**:
A copy of the **Save** in a file the player keeps.
_Avoid_: export

**Hint**:
A legal pair the game points out without playing it. The **Board View** moves to show both tiles.
_Avoid_: suggestion, move
