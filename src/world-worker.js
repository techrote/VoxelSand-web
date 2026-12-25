import {makeWorld,brush,cut,step,changes,totals} from './mega-world.js';
let w=makeWorld(),running=false,frame=0,stat={tick:0,active:0,eroded:0};
function publish(reset=false,send=true){
 const bricks=send?changes(w):null;
 postMessage({kind:'state',bricks,reset,stat:{...stat,...totals(w),running,backend:'Sparse JS'}},bricks?.flatMap(p=>p.data?[p.data.buffer]:[])??[]);
}
onmessage=({data:m})=>{
 switch(m.type){
  case 'run':running=!running;publish(false,false);return;
  case 'reset':w=makeWorld(m.seed??1027);stat={tick:0,active:0,eroded:0};running=false;publish(true);return;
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
