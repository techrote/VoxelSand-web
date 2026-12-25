# Blood/Wasm cascade solver

The default worker uses one batched **Blood/Wasm call per simulation tick**. The module reads and writes shared-in-worker views of the 128 × 96 × 128 material and fractional-fill planes, wet-age cells, movement stamps, and both 16³-chunk wake masks. The JavaScript editor writes those same views so a gate edit does not reset the ongoing simulation. The kernel's three fluid passes are independent of the presentation; sand remains on the main tick.

Pinned build: Blood 0.0.23, Clang and LLD 21.1.8. Set `BLOOD` if the compiler is not on PATH; place `clang` and `wasm-ld` on PATH or set `BLOOD_CC` for Clang. Run `npm run build:blood` from the repo root. The build emits a freestanding module without host imports; no native executable is shipped.

- `vox_abi` returns 2. `vox_step` receives disjoint pointer/length pairs for the six state arrays followed by tick, seed and fluid pass count. It returns two 24-bit counts (exchanges and freed grains) and the awake-chunk count above them. It rejects mismatched lengths.
- `npm run test:wasm` checks closed, one-pass, cascade, mid-run spillway, lower sluice and brush cases. At six sets of 144 ticks, measured counts match at every tick and all six state arrays are compared at sampled checkpoints. No-brush water mass is matched exactly. The replay's timing covers step only, not snapshot transfer, upload, raycast, or display FPS.
- `?sim=js` uses the exact JavaScript reference. Module-load failure also selects that backend and labels it. Rendering sees a separate packed snapshot: solids retain their type IDs; partial water occupies a reserved range. WebGPU keeps at most one submitted display frame in flight and uploads the newest pending snapshot with the next draw rather than accumulating stale frames.
