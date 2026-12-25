import {W,H,D} from './sim.js';
const N=W*H*D,C=Math.ceil(W/16)*Math.ceil(H/16)*Math.ceil(D/16);
const BIT20=0xfffffn;
export async function openVoxelWasm(source){
  const compiled=await WebAssembly.compile(source);
  if(WebAssembly.Module.imports(compiled).length)throw new Error('Expected a freestanding voxel module');
  const {exports:e}=await WebAssembly.instantiate(compiled);
  if(!(e.memory instanceof WebAssembly.Memory)||typeof e.blood_alloc!=='function'||
     typeof e.vox_step!=='function'||typeof e.vox_water_zones!=='function')
    throw new Error('Voxel Wasm ABI is incomplete');
  const begin=e.blood_alloc(6*N+2*C,8)>>>0;
  if(!begin||begin%4)throw new Error('Voxel allocation failed');
  const memory=e.memory.buffer;
  const buffers={
    cells:new Uint8Array(memory,begin,N),
    seen:new Uint32Array(memory,begin+N,N),
    wet:new Uint8Array(memory,begin+5*N,N),
    awake:new Uint8Array(memory,begin+6*N,C),
    next:new Uint8Array(memory,begin+6*N+C,C)
  };
  function bind(w){
    for(const [name,view] of Object.entries(buffers)){
      if(w[name].length!==view.length)throw new Error('Quarry dimensions do not match Wasm');
      view.set(w[name]);w[name]=view;
    }
    return w;
  }
  function step(w){
    const tick=w.tick+1;
    const m=e.vox_step(w.cells.byteOffset,N,w.seen.byteOffset,N,w.wet.byteOffset,N,
      w.awake.byteOffset,C,w.next.byteOffset,C,tick,w.seed);
    if(m===-1n)throw new Error('Voxel Wasm rejected the step');
    if(memory!==e.memory.buffer)throw new Error('Unexpected growth of voxel Wasm memory');
    w.tick=tick;w.eroded+=Number((m>>20n)&BIT20);
    [w.awake,w.next]=[w.next,w.awake];
    return {tick,moved:Number(m&BIT20),active:Number(m>>40n),eroded:w.eroded};
  }
  function zones(w){
    const q=BigInt.asUintN(64,e.vox_water_zones(w.cells.byteOffset,N));
    return {reservoir:Number(q&BIT20),escaped:Number((q>>20n)&BIT20),diverted:Number(q>>40n)};
  }
  return {bind,step,zones};
}
