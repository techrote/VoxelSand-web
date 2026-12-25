# VoxelSand Web · Cascade Quarry

A live **192 × 112 × 192** sandbox (4,128,768 cells). Uncork a high reservoir above erodible ironstone terraces, divert it through the southern ravine, or open the lower sluice. Explore the north cavern, the braided valley, and a separate deep basin with shallow shelves and its own drain.

```sh
npm start
```

Open **http://127.0.0.1:41877** on that computer. Node 20+; no dependencies to install. Use `npm start -- 41911` for another port.

- **Play/Pause** (Space while not piloting) controls time without editing anything. **Breach the dam** (B) and the three other cuts work while paused or running without changing that state. **Step** advances one tick; **Reset** (R) restores the original terrain.
- Drag to orbit, middle-/Shift-drag to pan, and scroll to zoom towards the pointer. WASD or arrows slide the camera; Q/E lower or raise it; Home frames the world. On touch, drag to orbit and use two fingers to pan and pinch to zoom, or enable **Drag to pan** for one finger. Tap/click to edit, with keys 1–4 selecting tools. A drag or pinch does not edit terrain.
- **Quick cutaway**, **Survey north cave**, and **Basin section** change the view only. **Deep basin** is the water close-up. The bed is not editable.
- The regional counters show equivalent full-cell volumes, rounded, not flow rates. The lower basin is a subset of the east region.

## Survey pod

Click **Pilot survey pod** or press **P**. **WASD** and the arrows thrust along the view, including its pitch. **Space** rises, **Ctrl** or **C** dives, **Shift** engages the rechargeable jet, and **X** brakes. Click the viewport or **Lock mouse-look**; **Esc** releases the mouse. If pointer lock is unavailable, cursor-look follows mouse movement inside the viewport. Scroll adjusts chase distance and touch screens have hold-to-fly buttons. The pod collides with live terrain, can fly through newly excavated openings, and gains drag in water. Recover returns the pod to the local spawn without editing terrain or resetting the simulation.

**L** toggles the pod's optional searchlight, off by default. Fixed warm and cool projectors above the basins cast directional light down through the room mist. **Volume density** adjusts both low-lying quarry mist and water extinction. The pod is a separate player object, so steering it does not advance or perturb the liquid solver.

## Gatecrash · timed pod trial
From Atlas Quarry choose **Play Gatecrash**. **WASD** thrust relative to the view, **Space** rise, **Ctrl** or **C** dive, **Shift** jet, and **X** airbrake. The pod carries speed, banks under lateral input and rebounds off rock. Jet charge refills after release; braking recharges it faster. **L** still toggles the optional lamp.

Dive to the amber valve and press **F**. That opens the same editable quarry floodgate and starts the live water simulation. Take the submerged opening or climb directly over the rim, then skim the low gate, bank right, climb through the lift ring, and cut left into extraction. Wall impacts add 0.65 seconds each; Gold needs a clean under-gate run below 12 seconds. The displayed best saves to this browser. **R** resets the trial, and **Exit Gatecrash** restores the exact previous sandbox state without erasing your edits.

The core game direction is short flood-control stunt runs: change the terrain to open a line, commit to a fast approach, then decide whether to spend the remaining jet on the exit or on a recovery. Next candidates are the summit spill for vertical momentum and the ice gardens for timed drainage/route choice, not longer empty travel between beacons.

## Prism Reach
Open `?map=prism` or choose **Explore Prism Reach**. The new 768 x 448 x 768 map is separate from Atlas Quarry and the classic fixture. Spawn on the sunshaft rim, dive through the amber arches into the flooded cobalt vault, or bank through marble needles and climb to a high cistern. Eight camera presets grant a quick look; the player can fly continuously between the landmarks. Five existing sandbox actions now operate separate authored Prism gates, with Play still independent.

The large-world palette adds limestone, obsidian, amber glass, moss, silt, marble, ceramic and cobalt. Amber glass is translucent, but remains solid to the simulation and player. Silt settles slower than sand. Moss is decorative, not a growth simulation. The brick texture holds 16-bit draw values so new opaque and transparent materials cannot alias liquid fill.

## Atlas Quarry
Default Q-04 is a single 768 x 448 x 768 world (264,241,152 addressable voxels, 4x the previous length on each axis). Its landmarks include the original Split Basin, copper spires and elevated glass bridges, the quartz vault, ice gardens, and a summit cistern with an independently diggable spillgate. The view buttons jump the camera, not the world or its simulation.

Brush materials now include gravel (falls, with less sideways rolling than sand), clay (slowly erodes under sustained water contact), translucent glass (blocks water), copper, quartz, ice and basalt. Copper, quartz, ice and basalt are static building materials; there is no phase-change solver. The survey pod still collides with and can navigate the live terrain.

CPU storage uses sparse 16-cubed bricks, with water and wet-age arrays allocated only where needed. Neighboring bricks exchange water and falling grains on the same grid. The worker sends changed bricks to a paged WebGPU/WebGL 2 texture, and the renderer skips empty regions along the ray. The new large world uses the sparse JavaScript solver. The original dense Blood/Wasm comparison scene remains selectable with `?map=classic`; append `&sim=js` there for the original matched JS reference. The old fixed-size Wasm kernel does not run the expanded world.

## Water and optics

Water carries **0–255 units of fill per cell**, rather than moving an all-or-nothing block. Gravity, downhill transfer and local head differences drive conservative liquid exchanges through three substeps per tick. Sand takes one step per tick, exchanges with liquid while falling, and wet exposed shelf cells can loosen. This is an arcade cellular solver, not continuum fluid mechanics. Its default is Blood/Wasm with a deterministic JavaScript reference (`?sim=js`).

WebGPU raycasts the partial volumes. **Spectral surface** uses a deterministic directional wave spectrum evolved with deep-water dispersion and reconstructed using a 64×64 inverse FFT. The shader moves the actual water interface, including crests above the nominal top voxel, tapers waves near banks, and uses the same field for normals. Fresnel-weighted reflection rays sample nearby voxel geometry and a procedural sky. Refracted rays integrate wavelength-dependent absorption and scattering along their actual water path; shallow shelves retain detail and deeper cuts go blue-green. Subtle, footprint-filtered surface normals keep reflections readable without a repeating caustic grid.

This adapts the visual roles in [Mímir WebGPU's water shader](https://github.com/techrote/mimir-WebGPU/blob/25f53d31ec47d906e2aa07867b790221f9d1b6ae/engine/well-shaders.js#L21), with a new FFT and voxel optics rather than copying donor code or assets. The wave field affects rendering, not fluid forces. Atmospheric mist is integrated along the view ray and lit by shadowed overhead projectors. Water scatters and attenuates light without embedded light sources. The optional pod searchlight also scatters through water. The WebGPU water reflection can also catch the pod. Local reflections use a bounded trace with an analytic sky fallback, not a mirror pass over the entire map. WebGL 2 ('?gpu=off') keeps fractional fill, a simplified pod and volume effects, without the full reflection and FFT pass.

## Checks

- `npm test` exercises the reservoir, conservative fill and editable gates.
- `npm run test:wasm` compares seven 144-tick arms at matched checkpoints, including material, water fill, wet age, movement stamps and both wake masks.
- Renderer tests check deterministic wave synthesis and signed displacement; the replay reports solver timings only. See the [Blood build and replay notes](blood/README.md).
