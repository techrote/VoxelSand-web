# Blood/Wasm step

The default worker uses a **single Wasm call per tick**. The same memory views hold the material plane, wet-age array, movement stamps, and the two chunk-wake masks. The JavaScript editor writes into those views directly; resetting copies in a new seed. Rendering still consumes separate snapshots. `?sim=js` forces the original implementation. If the module cannot load, the worker falls back to JavaScript and labels the active backend.

The checked-in freestanding module was built with **Blood 0.0.23**, **Clang 21.1.8** and **LLD 21.1.8**. To rebuild, make those tools available, set `BLOOD` to the compiler path if necessary, and run `npm run build:blood` from the repo root. No native executable is shipped in this repository.

- `vox_step` updates the full deterministic grid and returns moved-cell, erosion and active-chunk counts. It does not raise a runtime capability or invoke any host import.
- `vox_cell_down` is the exported vertical decision witness. `vox_water_zones` packs the reservoir, east and south totals in three 20-bit fields. The independent JS water total is checked on replay.
- `npm run test:wasm` runs 240 matched ticks per arm and checks per-tick movement counts plus **material bytes, wet ages, stamps and both wake masks** at multiple checkpoints. It also exercises edits while chunks are awake. A late spillway at tick 48, after 31 grains were freed, leaves 436 east-region water cells at tick 240 versus 1,228 with no diversion. Both retain 14,894 total water cells. That is region occupancy, not an instantaneous flow rate.

The step-only timer deliberately excludes the full-plane copy, tally, GPU upload and draw. Do not infer browser frame-rate gains from a Node replay. Dirty chunks and larger volume tests are separate follow-ups.
