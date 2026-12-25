import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newQuarry,step,breach,diversion,tally,brush,AIR,SAND,ROCK,idx} from '../src/sim.js';
const run=(w,n)=>{let m;for(let i=0;i<n;i++)m=step(w);return m;};
test('closed reservoir stays contained and reaches idle',()=>{
 const w=newQuarry(),source=tally(w);
 const result=run(w,100);
 assert.deepEqual(tally(w),source);
 assert.equal(result.eroded,0);assert.equal(result.active,0);
});
test('breach frees grains; a real alternate outlet diverts water, conserving cells',()=>{
 const drain=newQuarry(),direct=newQuarry(),replay=newQuarry();
 const source=tally(direct).total;
 diversion(drain);
 for(const w of [direct,replay,drain])breach(w);
 for(const w of [direct,replay,drain])run(w,240);
 assert.deepEqual(direct.cells,replay.cells);
 assert.deepEqual(tally(direct),tally(replay));
 assert.equal(tally(direct).total,source);
 assert.equal(tally(drain).total,source);
 assert.ok(direct.eroded>40,'open spill must undercut the shelf');
 assert.ok(tally(drain).escaped<tally(direct).escaped*.5);
 assert.ok(tally(drain).diverted>tally(direct).diverted*3);
 console.log({direct:{...tally(direct),freed:direct.eroded},diverted:{...tally(drain),freed:drain.eroded}});
});
test('manual excavation and loose sand use the same grid',()=>{
 const w=newQuarry();
 assert.equal(w.cells[idx(36,20,35)],ROCK);
 assert.ok(brush(w,36,20,35,2,AIR)>0);
 assert.equal(w.cells[idx(36,20,35)],AIR);
 assert.ok(brush(w,85,42,32,1,SAND)>0);
 run(w,24);
 assert.equal(w.cells[idx(85,42,32)],AIR);
});
