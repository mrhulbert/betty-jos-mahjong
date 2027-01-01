# How the tiles are made

Each tile in the game is a picture of a carved solid. The flat drawings are in `chinese/` and `signs/`. The birds have no flat drawing: [birds/README.md](birds/README.md) tells how they are made. Blender cuts them into a block of ivory, lights it from the upper left like the board, and takes the picture from straight above with the board's slight lean. The game ships only the finished WebP pictures in `src/themes/pictures`. None of this runs in the game or its tests.

Every face has a picture with its corner mark or family name. Where that changes the tile, a second one ends in `-plain`.

## Remaking them

Needs the project's npm packages, Python 3.11 and about 30 minutes on four cores.

```sh
pip install bpy==4.5.18 numpy scipy pillow
ln -sfn "$PWD/node_modules" /tmp/node_modules
npx vite build --ssr art/render/drawings.tsx --mode trial --outDir /tmp/tiles-js
node /tmp/tiles-js/drawings.js /tmp/tiles      # the flat drawings
node art/render/raster.mjs /tmp/tiles          # what is painted where
python art/render/render.py /tmp/tiles         # carve and photograph; add names to do only some
python art/render/felt.py /tmp/tiles/felt.png  # the table
python art/render/pack.py /tmp/tiles           # shrink into the game
```

- `MATERIAL=oak` or `MATERIAL=walnut` in front of `render.py`, `birds/photograph.py` and the two `pack.py` scripts makes a wooden set instead, in a work folder of its own. It needs the same drawings first. Each goes to its own folder in `src/themes/pictures`. `SAMPLES=32` was used for the woods, which halves the time.
- `python art/render/tables.py` dyes the emerald felt navy, burgundy and charcoal.
- `STUDIO=1 python art/render/render.py /tmp/tiles signs/dots-1` makes a large close-up on felt.
- `render/maps.py` holds the carving: how deep, how worn, and the color and grain of the ivory and the woods. On walnut, dark paint is lifted to a lighter shade, the cream lines in the dots and bamboo are inlaid, and the corner marks and words are cream, so every face stays easy to read. The birds and signs keep their own colors.
- `signs/build-signs.py` writes `signs/artwork.ts` from the federal sign drawings. Only needed to change a sign.
