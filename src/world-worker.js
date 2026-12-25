import {makeWorld,brush,cut,step,changes,totals,addTrialFrames} from './mega-world.js';
import {FRAMES} from './gate-run.js';
import {MAP} from './world-size.js';
const blank=()=>({tick:0,active:0,eroded:0});
let w=makeWorld(1027,true,MAP),running=false,frame=0,stat=blank(),mission=0,parked=null,gateOpen=false;
function publish(reset=false,send=true,extra={}){
 const bricks=send?changes(w):null;
 postMessage({kind:'state',bricks,reset,mission,...extra,stat:{...stat,...totals(w),running,backend:'Sparse JS'}},bricks?.flatMap(p=>p.data?[p.data.buffer]:[])??[]);
}
onmessage=({data:m})=>{
 if(m.type==='missionStart'){
  if(!parked)parked={w,running,stat,frame};
  mission=m.id;gateOpen=false;w=makeWorld();addTrialFrames(w,FRAMES);stat=blank();running=false;frame=0;publish(true);return;
 }
 if(m.type==='missionStop'){
  if(!parked)return;
  ({w,running,stat,frame}=parked);parked=null;mission=0;
  for(const id of w.blocks.keys())w.dirty.add(id);
  publish(true);return;
 }
 if(mission){
  if(m.id!==mission)return;
  if(m.type==='missionCut'){
   const alreadyOpen=gateOpen;gateOpen=!!cut(w,'basin')||gateOpen;
   running=gateOpen;publish(false,true,{gate:gateOpen,alreadyOpen});return;
  }
  if(m.type==='missionFinish'){running=false;publish(false,true);}
  return;
 }
 switch(m.type){
  case 'run':running=!running;publish(false,false);return;
  case 'reset':w=makeWorld(m.seed??1027,true,MAP);stat={tick:0,active:0,eroded:0};running=false;publish(true);return;
  case 'step':running=false;stat=step(w);break;
  case 'brush':brush(w,...m.xyz,m.radius,m.material);break;
  default:cut(w,m.type);break;
 }
 publish();
};
setInterval(()=>{
 if(!running)return;
 const begin=performance.now();stat=step(w);stat.ms=performance.now()-begin;
 if(++frame%2===0&&w.dirty.size)publish();
 else if(frame%6===0)publish(false,false);
},42);
publish(true);
