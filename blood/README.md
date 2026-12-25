# Blood kernel spike (not the browser solver)

Pinned compiler: Blood 0.0.23. This is the first small, freestanding ABI surface, kept out of the live worker until Wasm parity is demonstrated.

- `vox_cell_down(material, below)` exposes the reference grid's vertical fall decision for loose sand and water.
- `vox_water_zones(ptr, len)` takes the 96 × 64 × 72 byte plane and returns three 20-bit water counters in a u64: reservoir, east and south, from low to high bits. Invalid lengths return zero. When called from JavaScript, unpack the Wasm i64 as an unsigned BigInt.

From this directory, run `blood check` and `blood test --engine vm`. To attempt the build, use `blood build vox.kernel.root --cdylib --target wasm32-unknown-unknown -o vox-kernel.wasm` with compatible Clang and wasm-ld available. On the initial Windows check, the compiler ran but linking was blocked by missing Clang. The browser still uses JavaScript for all live simulation and counters.

Next carry the same fixture bytes through JavaScript and Wasm, compare all counters, and only then port a batched neighborhood update. Do not call across the Wasm boundary once per voxel.
