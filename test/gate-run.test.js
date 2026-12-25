import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makePod,advancePod,podFits} from '../src/pod.js';
import {newQuarry,snapshot,basinGate} from '../src/sim.js';
import {newRun,ready,armGate,advanceRun,openGate,GATE,VALVE,LOW,BANK,LIFT,FINISH,total,rating} from '../src/gate-run.js';
const move=(p,dir,n,jet=false,brake=false)=>{for(let i=0;i<n;i++)advancePod(p,null,dir,1/60,jet,brake);};
test('Jet is faster, released controls coast, brake trims momentum, charge comes back',()=>{
 const normal=makePod(null,[88,60,100]),boost=makePod(null,[88,60,100]);
 move(normal,[0,0,-1],51);move(boost,[0,0,-1],51,true);
 assert.ok(Math.hypot(...boost.vel)>Math.hypot(...normal.vel)*1.35);
 const forward=boost.pos[2],fuel=boost.charge;
 move(boost,[0,0,0],18);
 assert.ok(forward-boost.pos[2]>8,'coast retains useful momentum');
 const before=Math.hypot(...boost.vel);
 move(boost,[0,0,0],18,false,true);
 assert.ok(Math.hypot(...boost.vel)<before*.14,'brake is meaningfully stronger than neutral');
 assert.ok(boost.charge>fuel);
});
test('The live wall blocks the under route until its original voxels are removed',()=>{
 const w=newQuarry();
 assert.equal(podFits(snapshot(w),GATE),false);
 assert.ok(basinGate(w)>0);
 assert.equal(podFits(snapshot(w),GATE),true);
});
test('Gatecrash requires the valve, gate acknowledgment, valid crossing and extraction',()=>{
 const run=newRun(1),pod={pos:[...VALVE],wet:false,hits:0};
 ready(run);
 assert.equal(armGate(run,pod),false);
 advanceRun(run,pod,1,true);
 assert.equal(run.stage,'dive','dry approach cannot prime valve');
 pod.wet=true;advanceRun(run,pod,1,true);assert.equal(run.stage,'valve');
 pod.pos[2]+=8;assert.equal(armGate(run,pod),false);
 pod.pos=[...VALVE];assert.equal(armGate(run,pod),true);
 pod.pos=[GATE[0],GATE[1],GATE[2]-1];advanceRun(run,pod,1,true);
 assert.equal(run.stage,'opening');
 openGate(run,true);pod.pos=[GATE[0]+8,GATE[1],GATE[2]+1];advanceRun(run,pod,1,true);
 pod.pos[2]-=2;advanceRun(run,pod,1,true);assert.equal(run.stage,'cross');
 pod.pos=[GATE[0],GATE[1],GATE[2]+1];advanceRun(run,pod,1,true);
 pod.pos[2]-=2;advanceRun(run,pod,1,true);assert.equal(run.route,'UNDER');
 pod.pos=[...FINISH];assert.equal(advanceRun(run,pod,0,true),false,'cannot skip the frames');
 for(const p of [LOW,BANK,LIFT]){pod.pos=[...p];assert.equal(advanceRun(run,pod,.1,true),false);}
 pod.pos=[...FINISH];pod.hits=1;assert.equal(advanceRun(run,pod,1,true),true);
 assert.ok(Math.abs(total(run)-8.95)<1e-8);assert.equal(rating(run),'SILVER');
});
test('The marked over-rim line is a distinct valid finish',()=>{
 const run=newRun(2),pod={pos:[...VALVE],wet:true,hits:0};
 ready(run);advanceRun(run,pod,1,true);armGate(run,pod);openGate(run,true);
 pod.pos=[GATE[0],35,GATE[2]+1];advanceRun(run,pod,1,true);
 pod.pos[2]-=2;advanceRun(run,pod,1,true);
 assert.equal(run.route,'OVER');
 assert.equal(run.stage,'low');
});
