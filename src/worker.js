import {AIR,newQuarry,breach,diversion,step,tally,brush} from './sim.js';
let world=newQuarry(), running=false, stat={tick:0,active:0,moved:0,eroded:0};
let frames=0;
function publish(){
 const vox=world.cells.slice();
 postMessage({kind:'state',vox,stat:{...stat,...tally(world),running}},[vox.buffer]);
}
onmessage=({data:m})=>{
 switch(m.type){
  case 'reset':world=newQuarry(m.seed??1027);running=false;stat={tick:0,active:0,moved:0,eroded:0};break;
  case 'run':running=!running;break;
  case 'step':running=false;stat=step(world);break;
  case 'breach':breach(world);running=true;break;
  case 'divert':diversion(world);break;
  case 'brush':brush(world,...m.xyz,m.radius,m.material??AIR);break;
 }
 publish();
};
setInterval(()=>{
 if(!running)return;
 const t=performance.now();
 stat=step(world);
 const elapsed=performance.now()-t;
 stat.ms=elapsed;
 if(++frames%2===0||!stat.active)publish();
},42);
publish();
