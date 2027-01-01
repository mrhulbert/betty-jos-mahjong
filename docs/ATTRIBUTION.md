# Artwork, fonts and sound

Everything is bundled. The game loads nothing from other sites.

| Item | Source | License |
|---|---|---|
| Tile faces, icons, lotus, app icon | Drawn for this game as SVG code. The tiles and felt are then carved, lit and photographed in Blender 4.5 with the scripts in `art/render` | Part of this project |
| Road sign designs | FHWA Standard Highway Signs, through `@road-signs/us` 0.2.0 (40 signs) and `mutcd-ts` 0.2.5 (Yield and US Route), with `art/signs/build-signs.py` | Public domain designs. Both packages are MIT. |
| Backyard birds | Modeled for this game as code in `art/birds`. Public domain and CC0 pictures and written field marks were looked at for pose and markings, listed in [art/birds/README.md](../art/birds/README.md). None is copied into the game. | Part of this project |
| Chinese characters on the tiles | Outlines taken from Yuji Boku (`@fontsource/yuji-boku` 6.0.1) with `scripts/extract-glyphs.py` | SIL Open Font License 1.1 |
| Libre Caslon Text | `@fontsource/libre-caslon-text` 6.0.1, Latin subset | SIL Open Font License 1.1 |
| Atkinson Hyperlegible | `@fontsource/atkinson-hyperlegible` 6.0.1, Latin subset | SIL Open Font License 1.1 |
| Sounds | Made by `src/ui/sound.ts` while the game runs | Part of this project |
| React and React DOM | npm | MIT |

The font license texts are in `licenses/`. The OFL lets these fonts be bundled and the outlines be used in artwork, and it does not let the fonts be sold by themselves.

## Road signs

The introduction to the federal sign manual, the [MUTCD](https://mutcd.fhwa.dot.gov/HTM/2003/intro/intro.htm), puts its traffic sign designs in the public domain and says they are not protected by patent, trademark or copyright. It makes an exception for the Interstate Shield, so this set does not use it.

Small changes were made to suit the tiles: the speed limit reads 55, Road Work Ahead uses the word from the Ahead plaque, Stop has a red edge outside its white stripe, the county marker drops its county's name, and a few pictures are slightly larger or smaller. These are game pieces, not exact sign drawings.

The `mutcd-ts` license text is in `licenses/`.
