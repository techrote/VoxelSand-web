# VoxelSand Web · Cascade Quarry

A live **192 × 112 × 192** sandbox (4,128,768 cells). Uncork a high reservoir above erodible ironstone terraces, divert it through the southern ravine, or open the lower sluice. Explore the north cavern, the braided valley, and a separate deep basin with shallow shelves and its own drain.

```sh
npm start
```

Open **http://127.0.0.1:41877** on that computer. Node 20+; no dependencies to install. Use `npm start -- 41911` for another port.

- **Play/Pause** (Space) controls time without editing anything. **Breach the dam** (B) and the three other cuts work while paused or running without changing that state. **Step** advances one tick; **Reset** (R) restores the original terrain.
- Drag to orbit, middle-/Shift-drag to pan, and scroll to zoom towards the pointer. WASD or arrows slide the camera; Q/E lower or raise it; Home frames the world. On touch, drag to orbit and use two fingers to pan and pinch to zoom, or enable **Drag to pan** for one finger. Tap/click to edit, with keys 1–4 selecting tools. A drag or pinch does not edit terrain.
- **Quick cutaway**, **Survey north cave**, and **Basin section** change the view only. **Deep basin** is the water close-up. The bed is not editable.
- The regional counters show equivalent full-cell volumes, rounded, not flow rates. The lower basin is a subset of the east region.

## Survey pod

Click **Pilot survey pod** or press **P** to fly above the deep basin. Use **WASD** or the arrows to steer relative to the camera, **Q/E** to dive/rise, and **Shift** for more thrust. Drag to orbit the pod and scroll to change chase distance. Touch screens have hold-to-fly buttons. The pod collides with the live voxel terrain, can fly through newly excavated openings, and gains drag in water. Its camera retracts against solid banks. **Recover at deep basin** returns the pod to the buoy without editing terrain or resetting the simulation.

**L** toggles the pod's optional searchlight, off by default. Fixed warm and cool projectors above the basins cast directional light down through the room mist. **Volume density** adjusts both low-lying quarry mist and water extinction. The pod is a separate player object, so steering it does not advance or perturb the liquid solver.

## Water and optics

Water carries **0–255 units of fill per cell**, rather than moving an all-or-nothing block. Gravity, downhill transfer and local head differences drive conservative liquid exchanges through three substeps per tick. Sand takes one step per tick, exchanges with liquid while falling, and wet exposed shelf cells can loosen. This is an arcade cellular solver, not continuum fluid mechanics. Its default is Blood/Wasm with a deterministic JavaScript reference (`?sim=js`).

WebGPU raycasts the partial volumes. **Spectral surface** uses a deterministic directional wave spectrum evolved with deep-water dispersion and reconstructed using a 64×64 inverse FFT. The shader moves the actual water interface, including crests above the nominal top voxel, tapers waves near banks, and uses the same field for normals. Fresnel-weighted reflection rays sample nearby voxel geometry and a procedural sky. Refracted rays integrate wavelength-dependent absorption and scattering along their actual water path; shallow shelves retain detail and deeper cuts go blue-green. Subtle, footprint-filtered surface normals keep reflections readable without a repeating caustic grid.

This adapts the visual roles in [Mímir WebGPU's water shader](https://github.com/techrote/mimir-WebGPU/blob/25f53d31ec47d906e2aa07867b790221f9d1b6ae/engine/well-shaders.js#L21), with a new FFT and voxel optics rather than copying donor code or assets. The wave field affects rendering, not fluid forces. Atmospheric mist is integrated along the view ray and lit by shadowed overhead projectors. Water scatters and attenuates light without embedded light sources. The optional pod searchlight also scatters through water. The WebGPU water reflection can also catch the pod. Local reflections use a bounded trace with an analytic sky fallback, not a mirror pass over the entire map. WebGL 2 ('?gpu=off') keeps fractional fill, a simplified pod and volume effects, without the full reflection and FFT pass.

## Checks

- `npm test` exercises the reservoir, conservative fill and editable gates.
- `npm run test:wasm` compares seven 144-tick arms at matched checkpoints, including material, water fill, wet age, movement stamps and both wake masks.
- Renderer tests check deterministic wave synthesis and signed displacement; the replay reports solver timings only. See the [Blood build and replay notes](blood/README.md).
