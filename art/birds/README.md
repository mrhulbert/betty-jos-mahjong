# Backyard birds (trial)

Four trial tiles: painted bunting, crested caracara, ruby-throated hummingbird and great horned owl. They are not in the game yet.

Each bird is carved by code. `sculpt.py` builds a smooth body, then lays every feather over it from tail to head, each with its own shaft, barbs and color. `birds.py` holds the birds. `photograph.py` sets them in ivory and lights them with the same renderer as the other tiles.

```sh
pip install bpy==4.5.18 numpy scipy pillow                   # Python 3.11
python art/birds/birds.py <folder> [name ...]                # quick flat previews, about 10 seconds each
python art/birds/photograph.py <folder> [name ...]           # pictures at the game's size, about 20 seconds each
STUDIO=1 PX=900 python art/birds/photograph.py <folder>      # close-ups on felt, a few minutes each
```

## Where the poses and colors came from

The birds are original. No photograph or print is in them. These were looked at for pose, proportion and markings, and each is marked public domain or CC0 on Wikimedia Commons:

| Bird | Looked at |
|---|---|
| Painted bunting | Audubon, *Painted Finch*, plate 53; Beverly Moseley, USDA NRCS Texas, 24483071424 |
| Crested caracara | Helio Bastos Salmon, *GaviaoCarcara 8096* (CC0), for the pose; US Fish and Wildlife Service 6852443968 and Bureau of Land Management Arizona 54580228661, for the northern bird's markings |
| Ruby-throated hummingbird | Debbie Koenigs, US Fish and Wildlife Service, *Minnesota Valley NWR ruby-throated hummingbird common milkweed flower* |
| Great horned owl | Great Sand Dunes National Park, 30706490070 |
