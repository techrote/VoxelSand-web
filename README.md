# VoxelSand Web · Quarry 01

A 3D geology toy for the browser. Breach a reservoir, watch it undercut a packed sand shelf, or dig a second outlet and see the flow choose a different route. The 96 × 64 × 72 volume really changes: water and loose grains move through the same grid that the cutaway shows.

## Play

```sh
npm start
```

Open **http://127.0.0.1:41877** on that computer. Node 20+; no dependencies to install. Run `npm start -- 41911` to use another port.

- **Breach the dam** opens the east side and starts the simulation.
- **Reset → Cut south spillway → Breach the dam** gives a comparison. The spillway is a lower second outlet, not a score modifier. You can also cut it while the simulation is running.
- **Quick cutaway** removes foreground voxels from view, not from the physics. Drag the section slider or switch axes.
- Drag to orbit, scroll to zoom, and click/tap to dig or place the selected material. Space pauses; **B** breaches; **R** resets; **1–4** pick tools. The foundation is not editable.

## Prototype architecture

WebGPU raycasts the volume into the browser canvas; browsers without an adapter use WebGL 2 (`?gpu=off` forces it). A Web Worker runs a deterministic Blood/Wasm step with 16-cell sleeping chunks. `?sim=js` selects the original JavaScript path if you want a comparison. The wet shelf releases grains instead of deleting them, and every unedited move preserves the number of water cells. This is a cellular approximation, not pressure-accurate water or structural analysis. The same seed and commands at the same ticks replay identically.

`npm test` covers sleeping chunks, closed and breached reservoir controls, cell-for-cell repeatability, conservation, diversion and manual edits. In the seeded comparison at tick 240, the east region held 1,228 water cells after the breach alone and 339 when the second outlet was opened first. The entire volume retained 14,894 water cells in both runs. These are fixture counts, not a performance benchmark.

**Build and compare:** [Blood/Wasm build and replay](blood/README.md). An additional control opens the spillway at tick 48 after erosion has begun and verifies exact JavaScript/Wasm state throughout the replay. No network services or saved accounts are needed to play.
