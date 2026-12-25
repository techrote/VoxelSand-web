import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newQuarry,step,breach,diversion,lowerSluice,tally,brush,snapshot,AIR,SAND,ORE,idx,W,H,D} from '../src/sim.js';
const run=(w,n,passes=3)=>{let m;for(let i=0;i<n;i++)m=step(w,passes);return m;};
test('the enlarged quarry has an intact headwater lake and settles',()=>{
 const w=newQuarry(),source=tally(w);
 assert.deepEqual([W,H,D],[128,96,128]);
 assert.ok(source.total/255>25000);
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
