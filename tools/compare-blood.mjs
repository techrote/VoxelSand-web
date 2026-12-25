import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import {newQuarry,step,tally,breach,diversion,brush,SAND,AIR} from '../src/sim.js';
import {openVoxelWasm} from '../src/blood-wasm.js';
const path=process.argv[2]??new URL('../src/vox-kernel.wasm',import.meta.url);
const bytes=await readFile(path);
const wasm=await openVoxelWasm(bytes);
const rows=[];
function check(a,b,when){
  for(const k of ['cells','seen','wet','awake','next']){
    if(!Buffer.from(a[k].buffer,a[k].byteOffset,a[k].byteLength)
      .equals(Buffer.from(b[k].buffer,b[k].byteOffset,b[k].byteLength))){
      let i=0;while(a[k][i]===b[k][i])i++;
      throw new Error(when+' differs at '+k+'['+i+']: '+a[k][i]+' / '+b[k][i]);
    }
  }
  const {total,...zones}=tally(a);assert.deepEqual(wasm.zones(b),zones,when+' counters');
}
for(const label of ['closed','breach','mid-spillway','brush']){
  const js=newQuarry(),bl=wasm.bind(newQuarry());
  let jsMs=0,bloodMs=0;
  check(js,bl,label+' seeded');
  if(label!=='closed'){breach(js);breach(bl);}
  let before=0;
  for(let t=1;t<=240;t++){
    if(t===49&&label==='mid-spillway'){
      before=js.eroded;assert.ok(before>0);check(js,bl,label+' at intervention');
      diversion(js);diversion(bl);
    }
    if(label==='brush'&&t===25){for(const w of [js,bl]){brush(w,43,15,35,4,AIR);brush(w,76,44,31,4,SAND);}}
    let s=performance.now();const a=step(js);jsMs+=performance.now()-s;
    s=performance.now();const b=wasm.step(bl);bloodMs+=performance.now()-s;
    assert.deepEqual(b,a,label+' tick '+t+' counts');
    if(t<=4||t%24===0)check(js,bl,label+' tick '+t);
  }
  rows.push({label,before,...tally(js),freed:js.eroded,jsStepMs:+jsMs.toFixed(1),bloodStepMs:+bloodMs.toFixed(1)});
}
assert.equal(rows[2].escaped,436);assert.equal(rows[2].before,31);
assert.equal(rows[2].total,rows[1].total);
console.log(JSON.stringify({wasmBytes:bytes.length,stepsPerRun:240,rows},null,2));
