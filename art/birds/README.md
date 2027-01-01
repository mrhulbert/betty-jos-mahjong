# Backyard birds

All 42 birds: 34 singles and two families of four. The hummingbirds are ruby-throated, buff-bellied, black-chinned and broad-tailed. The owls are great horned, barn, barred and burrowing.

Each bird is carved by code. `sculpt.py` builds a smooth body, then lays every feather over it from tail to head, each with its own shaft, barbs and color. `birds.py` holds the first ten birds. `flock.py` holds the songbirds, woodpeckers, kingfisher and kestrel, which share one set of poses. `large.py` holds the hunters, runners, waders and swimmers, each with its own outline. `photograph.py` sets them in ivory and lights them with the same renderer as the other tiles.

```sh
pip install bpy==4.5.18 numpy scipy pillow                   # Python 3.11
python art/birds/look.py <folder> [name ...]                # quick flat previews, about 10 seconds each
python art/birds/photograph.py <folder> [name ...]           # pictures at the game's size, about 20 seconds each
PLAIN=1 python art/birds/photograph.py <folder>               # the two families without their words
NAMED=1 python art/birds/photograph.py <folder>               # the other 34 with their own names underneath
python art/birds/pack.py <folder>                            # shrink into the game
STUDIO=1 PX=900 python art/birds/photograph.py <folder>      # close-ups on felt, a few minutes each
```

## Where the poses and colors came from

The birds are original. No photograph or print is in them. These were looked at for pose, proportion and markings, and each is marked public domain or CC0, on Wikimedia Commons unless the table says iNaturalist:

| Bird | Looked at |
|---|---|
| Painted bunting | Audubon, *Painted Finch*, plate 53; Beverly Moseley, USDA NRCS Texas, 24483071424 |
| Crested caracara | Helio Bastos Salmon, *GaviaoCarcara 8096* (CC0), for the pose; US Fish and Wildlife Service 6852443968 and Bureau of Land Management Arizona 54580228661, for the northern bird's markings |
| Ruby-throated hummingbird | Debbie Koenigs, US Fish and Wildlife Service, *Minnesota Valley NWR ruby-throated hummingbird common milkweed flower* |
| Great horned owl | Great Sand Dunes National Park, 30706490070 |
| Barred owl | Public domain photographs in the Commons category *Strix varia* |
| Burrowing owl | Public domain and CC0 photographs in the Commons category *Athene cunicularia* |
| Black-chinned and broad-tailed hummingbirds | Public domain and CC0 photographs in the Commons categories *Archilochus alexandri* and *Selasphorus platycercus* |
| Barn owl, buff-bellied hummingbird | Drawn from written field marks, including the USGS Patuxent bird identification pages |
| American goldfinch | *American Goldfinch-27527* |
| Belted kingfisher, blue jay, prothonotary warbler, cedar waxwing | Audubon, plates 77, 102 and 3, and his painting *Bombycilla cedrorum* |
| Black-bellied whistling duck | US Army Corps of Engineers, *Dendrocygna autumnalis USACE* |
| Great kiskadee | *Great Kiskadee E.S* |
| Scissor-tailed flycatcher | *Tyrannus forficatus on branch* |
| Northern flicker | *Northern flicker, Roslyn (cropped)* |
| American kestrel | *Male American Kestrel* |
| Great blue heron | *Ardea herodias 2 - Hilton Head* |
| Bald eagle | *Bald Eagle on Seedskadee NWR (24062616030)* |
| Wild turkey | *Meleagris gallopavo osceola 465757120* |
| Northern cardinal | iNaturalist 225630, 70255 |
| Eastern bluebird | iNaturalist 6988365 |
| American robin | iNaturalist 3358911 |
| Indigo bunting | iNaturalist 8210319 |
| Carolina chickadee | iNaturalist 2055703, 6097806 |
| Northern mockingbird | iNaturalist 3193366, 2091376 |
| Green jay | iNaturalist 14013185 |
| Altamira oriole | iNaturalist 10711202, 22100925 |
| Vermilion flycatcher | iNaturalist 10711306, 2984915 |
| Red-winged blackbird | iNaturalist 134817, 397154 |
| Red-headed woodpecker | iNaturalist 18183172, 21614052 |
| Swallow-tailed kite | iNaturalist 9331805 |
| Greater roadrunner | iNaturalist 2342220 |
| Gambel's quail | iNaturalist 2993356 |
| Roseate spoonbill | iNaturalist 4931254, 7670818 |
| Wood duck | iNaturalist 5930114 |
| Black skimmer | iNaturalist 15754918, 18196858 |
| Purple gallinule | iNaturalist 28180835 |
| Brown pelican | iNaturalist 2854979, 2688607 |

The iNaturalist numbers are photographs in the iNaturalist Open Dataset, all marked CC0 there.

The newest 32 birds were first modeled from general knowledge, then checked against written field marks, mostly the USGS Patuxent bird identification pages, and then compared with the pictures in this table. Nine were corrected from the field marks. Ten more were corrected from the photographs: the cardinal's mask, the black bibs of the green jay, oriole and chickadee, the bluebird's breast, the kite's wings, the spoonbill's bill, the wood duck's chest, the quail's cap and sides, and the skimmer's bill. Birds of the World settled the green jay's eye, which is brown in Texas.

## Names

`NAMES` in `birds.py` holds the short name carved under each of the 34 single birds when Bird names is on. The bird is made smaller to leave room. A name longer than one line fits is split in two.

## Flowers and perches

Ruby-throated: trumpet creeper. Buff-bellied: Turk's cap. Black-chinned: yellow bells. Broad-tailed: Rocky Mountain penstemon. Great horned: pine. Barn: a barn beam. Barred: a mossy limb with fern. Burrowing: its burrow.
