import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newQuarry,step,breach,diversion,lowerSluice,basinGate,tally,brush,snapshot,AIR,SAND,ORE,idx,W,H,D} from '../src/sim.js';
const run=(w,n,passes=3)=>{let m;for(let i=0;i<n;i++)m=step(w,passes);return m;};
test('the enlarged quarry has an intact headwater lake and settles',()=>{
 const w=newQuarry(),source=tally(w);
 assert.deepEqual([W,H,D],[192,112,192]);
 assert.ok(source.total/255>46000);
 const result=run(w,16);
 assert.deepEqual(tally(w),source);
 assert.equal(result.eroded,0);assert.equal(result.active,0);
});
test('fast substeps transport more water in the same fixture without changing total mass',()=>{
 const slow=newQuarry(),fast=newQuarry(),replay=newQuarry();
 const original=tally(fast).total;
 for(const w of [slow,fast,replay])breach(w);
 run(slow,24,1);run(fast,24);run(replay,24);
 assert.deepEqual(fast.cells,replay.cells);
 assert.deepEqual(fast.water,replay.water);
 assert.equal(tally(slow).total,original);assert.equal(tally(fast).total,original);
 assert.ok(tally(fast).escaped>tally(slow).escaped*3);
 assert.ok(tally(fast).partial>500&&fast.eroded>100);
 assert.ok(snapshot(fast).some(v=>v>16&&v<255),'render snapshot encodes intermediate fill levels');
});
test('south diversion and the lower sluice are real edits, not counters',()=>{
 const w=newQuarry();
 assert.equal(w.cells[idx(47,37,58)],ORE);
 assert.equal(w.cells[idx(29,35,75)],ORE);
 assert.equal(w.cells[idx(91,14,62)],ORE);
 assert.ok(breach(w)>0);assert.ok(diversion(w)>0);assert.ok(lowerSluice(w)>0);
 for(const [x,y,z] of [[47,37,58],[29,35,75],[91,14,62]])assert.equal(w.cells[idx(x,y,z)],AIR);
 assert.ok(brush(w,117,42,101,1,SAND)>0);
 run(w,10);assert.equal(w.cells[idx(117,42,101)],AIR);
});

test('the new basin is independently sealed, and drains through its own cut',()=>{
 const w=newQuarry(),before=tally(w);
 assert.equal(w.cells[idx(136,24,137)],ORE);
 assert.equal(w.water[idx(145,24,156)],255);
 assert.ok(basinGate(w)>0);
 run(w,18);
 assert.equal(w.cells[idx(47,37,58)],ORE);
 let out=0;for(let z=124;z<136;z++)for(let y=3;y<30;y++)for(let x=118;x<160;x++)out+=w.water[idx(x,y,z)];
 assert.ok(out>10000,'cut sends water below the basin wall');;
 assert.equal(tally(w).total,before.total);
});
