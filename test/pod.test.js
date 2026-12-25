import assert from 'node:assert/strict';
import {test} from 'node:test';
import {makePod,podWet,podFits,podCameraRange,advancePod} from '../src/pod.js';
import {newQuarry,snapshot,idx,ROCK,W,H,D} from '../src/sim.js';
const fly=(p,vox,dir,frames,boost=false)=>{
 for(let i=0;i<frames;i++)advancePod(p,vox,dir,1/60,boost);
};
test('survey pod dives into real fill, resurfaces, and never modifies voxels',()=>{
 const vox=snapshot(newQuarry()),before=vox.slice(),p=makePod(vox);
 assert.equal(p.wet,false);
 fly(p,vox,[0,-1,0],70);
 assert.equal(p.wet,true);
 assert.ok(p.pos[1]<23);
 fly(p,vox,[0,1,0],90);
 assert.equal(p.wet,false);
 assert.deepEqual(vox,before);
});
test('boost cannot tunnel through a solid wall and the boom retracts',()=>{
 const vox=new Uint8Array(W*H*D);
 for(let z=130;z<=185;z++)for(let y=1;y<75;y++)vox[idx(154,y,z)]=ROCK;
 const p=makePod(vox);
 assert.ok(podCameraRange(vox,p,Math.PI/2,0,30)<10);
 fly(p,vox,[1,0,0],110,true);
 assert.ok(p.pos[0]<154&&p.pos[0]>151&&podFits(vox,p.pos));
 for(let z=140;z<165;z++)for(let y=29;y<35;y++)vox[idx(154,y,z)]=0;
 fly(p,vox,[1,0,0],120,true);
 assert.ok(p.pos[0]>160,'the same wall is passable after excavation');
});
test('water detection respects partial fill and does not wrap at world edges',()=>{
 const v=new Uint8Array(W*H*D);v[idx(10,10,10)]=136;
 assert.ok(podWet(v,[10.5,10.45,10.5]));
 assert.ok(!podWet(v,[10.5,10.7,10.5]));
 assert.ok(!podWet(v,[-1,10.45,10.5]));
});

