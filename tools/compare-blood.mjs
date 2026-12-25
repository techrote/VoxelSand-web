import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import {newQuarry,step,tally,breach,diversion,lowerSluice,basinGate,brush,SAND,AIR} from '../src/sim.js';
import {openVoxelWasm} from '../src/blood-wasm.js';
const bytes=await readFile(process.argv[2]??new URL('../src/vox-kernel.wasm',import.meta.url));
const wasm=await openVoxelWasm(bytes);
const rows=[];
function check(a,b,when){
 for(const k of ['cells','water','seen','wet','awake','next']){
   if(!Buffer.from(a[k].buffer,a[k].byteOffset,a[k].byteLength).equals(Buffer.from(b[k].buffer,b[k].byteOffset,b[k].byteLength))){
     let i=0;while(a[k][i]===b[k][i])i++;
     throw new Error(when+' differs at '+k+'['+i+']: '+a[k][i]+' / '+b[k][i]);
   }
 }
}
for(const [label,passes] of [['closed',3],['single-pass',1],['cascade',3],['divert',3],['lower',3],['brush',3],['deep-basin',3]]){
 const a=newQuarry(),b=wasm.bind(newQuarry()),initial=tally(a).total;
 let js=0,blood=0,early;
 check(a,b,label+' start');
 if(label!=='closed'&&label!=='deep-basin'){breach(a);breach(b);}
 if(label==='deep-basin'){basinGate(a);basinGate(b);}
 for(let t=1;t<=144;t++){
   if(t===13&&label==='divert'){diversion(a);diversion(b);}
   if(t===36&&label==='lower'){lowerSluice(a);lowerSluice(b);}
   if(t===25&&label==='brush'){for(const w of [a,b]){brush(w,54,22,58,3,AIR);brush(w,81,44,56,4,SAND);}}
   let s=performance.now();const aa=step(a,passes);js+=performance.now()-s;
   s=performance.now();const bb=wasm.step(b,passes);blood+=performance.now()-s;
   assert.deepEqual(bb,aa,label+' tick '+t+' counts');
   if(t<=3||t%24===0)check(a,b,label+' tick '+t);
   if(t===24)early=tally(a).escaped;
 }
 const stats=tally(a);if(label!=='brush')assert.equal(stats.total,initial,label+' conservative liquid mass');
 rows.push({label,...stats,early,freed:a.eroded,jsMs:+js.toFixed(1),bloodMs:+blood.toFixed(1)});
}
assert.ok(rows[2].early>rows[1].early*3,'bulk throughput at matching ticks');
assert.ok(rows[2].partial>500,'thin water occupies true fractional cells');
assert.ok(rows[3].diverted>rows[2].diverted*1.8,'south spillway redirects the surge');
assert.ok(rows[4].pooled>rows[2].pooled,'opening lower sluice fills the lower basin');
console.log(JSON.stringify({wasmBytes:bytes.length,stepsPerRun:144,rows},null,2));
