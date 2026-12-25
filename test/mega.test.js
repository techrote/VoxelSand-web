import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeWorld,changes,step,totals,brush,cut,liquid,sample,WORLD,OFFSET,UPPER,GLASS,CLAY,GRAVEL,COPPER,QUARTZ,ICE,BASALT} from '../src/mega-world.js';
import {BrickView} from '../src/world-size.js';
const [w,h,d]=WORLD;
test('Atlas occupies a fourfold world with real editable cells above y384',()=>{
 const world=makeWorld();
 const atlas=new BrickView(...WORLD);
 atlas.set(changes(world),true);
 assert.deepEqual(WORLD,[768,448,768]);
 assert.equal(atlas.get(680,410,574),GLASS);
 assert.ok(atlas.get(766,1,766)>0);
 assert.equal(atlas.get(321,27,363),255);
 assert.equal(atlas.get(321,32,363),0);
 assert.ok(world.blocks.size<8192);
 assert.ok(cut(world,'upper')>0);
 atlas.set(changes(world));
 assert.equal(atlas.get(650,375,606),0);
 assert.equal(atlas.get(650,375,659),0);
 assert.ok(atlas.get(680,410,574)>0);
});
test('Water crosses brick boundaries, drains and conserves mass at the far edge',()=>{
 const world=makeWorld(4,false);
 for(let x=738;x<752;x+=2)brush(world,x,15,742,1,BASALT);
 brush(world,739,17,742,1,3);
 changes(world);const before=totals(world).total;
 for(let t=0;t<12;t++)step(world);
 changes(world);
 assert.equal(totals(world).total,before);
 assert.equal(liquid(world,739,17,742),0);
 let below=0; for(let z=735;z<750;z++)for(let y=3;y<16;y++)for(let x=730;x<752;x++)below+=liquid(world,x,y,z);
 assert.ok(below>0);
});
test('Home breach still moves water across the local east crest',()=>{
 const world=makeWorld();
 changes(world);const before=totals(world);
 assert.equal(before.escaped,0);
 assert.ok(cut(world,'breach')>0);
 for(let t=0;t<24;t++)step(world);
 changes(world);const after=totals(world);
 assert.ok(after.escaped>0);
 assert.equal(after.total,before.total);
});
test('New palette paints and removes distinct IDs; gravel falls but glass forms barriers',()=>{
 const world=makeWorld(7,false);
 for(const [i,m] of [GRAVEL,CLAY,GLASS,COPPER,QUARTZ,ICE,BASALT].entries()){
  const x=640+i*5;
  assert.equal(brush(world,x,399,612,1,m),7);
  assert.equal(sample(world,x,399,612),m);
 }
 for(let i=0;i<3;i++)step(world);assert.equal(sample(world,640,399,612),0);
 assert.ok(sample(world,640,396,612)===GRAVEL);
 assert.equal(sample(world,650,399,612),GLASS);
 assert.equal(brush(world,650,399,612,1,0),7);
 assert.equal(sample(world,650,399,612),0);
});
