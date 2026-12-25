import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const cwd=fileURLToPath(new URL('../blood/',import.meta.url));
const output=fileURLToPath(new URL('../src/vox-kernel.wasm',import.meta.url));
const result=spawnSync(process.env.BLOOD||'blood',['build','vox.kernel.root','--cdylib','--target','wasm32-unknown-unknown','-o',output],{cwd,stdio:'inherit'});
if(result.error){console.error(result.error.message);console.error('Set BLOOD to the pinned Blood compiler, and put Clang and wasm-ld on PATH.');}
process.exitCode=result.status??1;
