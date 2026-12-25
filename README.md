# VoxelSand Web · Cascade Quarry

A live **128 × 96 × 128** 3D geology toy. Uncork a high reservoir above erodible ironstone terraces. Water can follow the eastern cascade, be diverted through the southern ravine, or build up behind a lower sluice. A dry cavern channels into the north ridge; use **Survey north cave** to see the cut.

```sh
npm start
```

Open **http://127.0.0.1:41877** on that computer. Node 20+; no dependencies to install. Use `npm start -- 41911` for another port.

- **Breach the dam** opens the east face and starts the simulation. **Cut south spillway** redirects water, even after the shelf has begun eroding. **Open lower sluice** opens the downstream sill into the catch basin.
- **Quick cutaway** and **Survey north cave** move the camera and section plane without cutting the simulation. **Whole volume** restores the main view. Drag to orbit, scroll to zoom, and click/tap to dig or place a material. Space pauses; B breaches; R resets; 1–4 pick tools. The bed is not editable.
- The regional counters show equivalent full-cell volumes, rounded, not flow rates. The lower basin is a subset of the east region.

## Water and optics

Water carries **0–255 units of fill per cell**, rather than moving an all-or-nothing block. Gravity, downhill transfer and local head differences drive conservative liquid exchanges through three substeps per tick. Sand takes one step per tick, exchanges with liquid while falling, and wet exposed shelf cells can loosen. This is an arcade cellular solver, not continuum fluid mechanics. Its default is Blood/Wasm with a deterministic JavaScript reference (`?sim=js`).

WebGPU raycasts the partial volumes. **Spectral surface** toggles a bank-damped finite wave spectrum, derived wave normals, a refracted ray into the actual terrain, grazing reflections, warm glints, crest light and warped underwater caustics. These adapt the visual roles in [Mímir WebGPU’s water shader](https://github.com/techrote/mimir-WebGPU/blob/25f53d31ec47d906e2aa07867b790221f9d1b6ae/engine/well-shaders.js#L21), independently for the voxel renderer. No donor shader source, FFT, mesh, textures or external engine dependency is included. The toggle never moves water or alters the view slice. The WebGL 2 fallback (`?gpu=off`) retains actual fractional water height and light ripples.

## Checks

- `npm test` exercises the reservoir, conservative fill and editable gates.
- `npm run test:wasm` compares six 144-tick arms at matched checkpoints, including material, water fill, wet age, movement stamps and both wake masks.
- In the same geometry at tick 24, one fluid pass moved about **105** full-cell equivalents east; three passes moved about **925**. With the spillway opened during the run, the south ravine held about **7,598** full-cell equivalents at tick 144 versus **1,836** without the spillway. Opening the lower sluice also fills the downstream basin. All no-brush arms conserved the starting fill exactly. See the [Blood build and replay notes](blood/README.md) for the toolchain and scope.
