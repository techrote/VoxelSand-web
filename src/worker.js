import {AIR,newQuarry,breach,diversion,lowerSluice,step,tally,brush,snapshot} from './sim.js';
import {openVoxelWasm} from './blood-wasm.js';

let engine=null, backend='JavaScript';
if(new URL(location.href).searchParams.get('sim')!=='js'){
 try{
  const result=await fetch(new URL('./vox-kernel.wasm',import.meta.url));
  if(!result.ok)throw new Error('Wasm module not served');
  engine=await openVoxelWasm(await result.arrayBuffer());
  backend='Blood/Wasm';
 }catch(e){console.info('Using the JavaScript solver:',e.message);}
}
const advance=w=>engine?engine.step(w):step(w);
const fresh=(seed)=>{const w=newQuarry(seed);return engine?engine.bind(w):w;};
let world=fresh(), running=false, stat={tick:0,active:0,moved:0,eroded:0};
let frames=0;
function publish(){
 const vox=snapshot(world);
 postMessage({kind:'state',vox,stat:{...stat,...tally(world),running,backend}},[vox.buffer]);
}
onmessage=({data:m})=>{
 switch(m.type){
  case 'reset':world=fresh(m.seed??1027);running=false;stat={tick:0,active:0,moved:0,eroded:0};break;
  case 'run':running=!running;break;
  case 'step':running=false;stat=advance(world);break;
  case 'breach':breach(world);running=true;break;
  case 'divert':diversion(world);break;
  case 'lower':lowerSluice(world);break;
  case 'brush':brush(world,...m.xyz,m.radius,m.material??AIR);break;
 }
 publish();
};
setInterval(()=>{
 if(!running)return;
 const t=performance.now();
 stat=advance(world);
 const elapsed=performance.now()-t;
 stat.ms=elapsed;
 if(++frames%2===0||!stat.active)publish();
},42);
publish();
