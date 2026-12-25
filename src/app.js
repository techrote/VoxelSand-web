import {W,H,D,AIR,SAND,WATER,ROCK} from './sim.js';
import {makeGpuRenderer} from './webgpu.js';
import {makeRenderer,camera,pick} from './render.js';
const $=s=>document.querySelector(s),canvas=$('#quarry');
const toolList=[...document.querySelectorAll('[data-tool]')];
const mat=[AIR,SAND,WATER,ROCK];
const dim=[W,H,D],axisNames=['X','Y','Z'];
let yaw=.76,pitch=.59,zoom=209,axis=2,slice=D,tool=0,cursor=null,cam,focus;
let cells=null,stat={},start=null,worker,render,dirty=true,previous=0,optics=true,visualTime=0;
function command(type,extra={}){worker.postMessage({type,...extra});}
function fail(e){$('#status').textContent=e instanceof Error?e.message:String(e);$('#status').classList.add('fault');}
function setTool(i){tool=i;toolList.forEach((b,j)=>b.setAttribute('aria-pressed',j===i));}
function setSlice(n){
 slice=Math.min(dim[axis],Math.max(1,n|0));$('#slice').value=slice;$('#sliceVal').textContent=axisNames[axis]+' '+(slice===dim[axis]?'full':slice);
 cursor=null;dirty=true;
}
function onKey(e){
 if(e.repeat||['INPUT','SELECT','TEXTAREA'].includes(e.target?.tagName))return;
 if(e.code==='Space'&&e.target?.tagName!=='BUTTON'){e.preventDefault();command('run');}
 if(e.key==='b'||e.key==='B')command('breach');
 if(e.key==='r'||e.key==='R')command('reset');
 if('1234'.includes(e.key)&&e.key.length===1)setTool(Number(e.key)-1);
}
try {
 let mode='WebGL 2';
 if(new URLSearchParams(location.search).get('gpu')!=='off'){
   try{render=await makeGpuRenderer(canvas,fail);mode='WebGPU';}
   catch(e){console.info('Using WebGL 2 fallback:',e.message);}
 }
 if(!render)render=makeRenderer(canvas);
 $('#backend').textContent=mode+' / worker simulation';
 const workerURL=new URL('./worker.js',import.meta.url);
 if(new URLSearchParams(location.search).get('sim')==='js')workerURL.searchParams.set('sim','js');
 worker=new Worker(workerURL,{type:'module'});
 worker.onerror=e=>fail(e.message||'Worker failed');
 worker.onmessage=({data:m})=>{
   if(m.kind!=='state')return;
   stat=m.stat;cells=m.vox;render.upload(cells);dirty=true;
   $('#backend').textContent=mode+' / '+stat.backend+' worker';
   $('#status').textContent=stat.running?'HILLSIDE ACTIVE':'TIME HELD';
   $('#tick').textContent=String(stat.tick).padStart(4,'0');
   $('#eroded').textContent=stat.eroded.toLocaleString();
   $('#escaped').textContent=Math.round(stat.escaped/255).toLocaleString();
   $('#diverted').textContent=Math.round(stat.diverted/255).toLocaleString();
   $('#pooled').textContent=Math.round(stat.pooled/255).toLocaleString();
   $('#run').textContent=stat.running?'Pause':'Play';
   $('#work').textContent=stat.active+' awake chunks'+(Number.isFinite(stat.ms)?' / '+stat.ms.toFixed(1)+' ms last step':'');
 };
 for(const id of ['run','step','reset','breach','divert','lower'])$('#'+id).onclick=()=>command(id);
 toolList.forEach((b,i)=>b.onclick=()=>setTool(i));
 $('#radius').oninput=()=>{$('#radiusVal').textContent=$('#radius').value;dirty=true;};
 $('#axis').onchange=e=>{axis=Number(e.target.value);$('#slice').max=dim[axis];setSlice(dim[axis]);};
 $('#slice').oninput=e=>setSlice(Number(e.target.value));
 function viewZ(depth,yaw0,pitch0,zoom0,center){
  axis=2;$('#axis').value=2;$('#slice').max=D;setSlice(depth);
  yaw=yaw0;pitch=pitch0;zoom=zoom0;focus=center;dirty=true;
 }
 $('#section').onclick=()=>viewZ(62,.37,.50,180);
 $('#cavern').onclick=()=>viewZ(27,.30,.40,116,[87,21,20]);
 $('#optics').onchange=e=>{optics=e.target.checked;dirty=true;};
 $('#whole').onclick=()=>viewZ(D,.76,.59,209);
 window.addEventListener('keydown',onKey);
 function point(e){
   if(!cells)return null;
   const r=canvas.getBoundingClientRect();
   return pick(cells,camera(yaw,pitch,zoom,focus),e.clientX-r.left,e.clientY-r.top,r.width,r.height,axis,slice);
 }
 canvas.addEventListener('pointerdown',e=>{
   if(!e.isPrimary||(e.button!==0&&e.button!==2))return;
   canvas.setPointerCapture(e.pointerId);
   start={x:e.clientX,y:e.clientY,yaw,pitch,id:e.pointerId,drag:false,orbit:e.button===2||e.shiftKey};
   e.preventDefault();
 });
 canvas.addEventListener('pointermove',e=>{
   if(start?.id===e.pointerId){
    const dx=e.clientX-start.x,dy=e.clientY-start.y;
    if(Math.abs(dx)+Math.abs(dy)>5||start.orbit)start.drag=true;
    if(start.drag){yaw=start.yaw-dx*.008;pitch=Math.min(1.48,Math.max(.08,start.pitch+dy*.006));cursor=null;dirty=true;return;}
   }
   cursor=point(e)?.p??null;dirty=true;
 });
 canvas.addEventListener('pointerup',e=>{
   if(start?.id!==e.pointerId)return;
   const draw=!start.drag&&!start.orbit;start=null;
   if(draw){
    const target=point(e);
    if(target)command('brush',{xyz:tool?target.last??target.p:target.p,radius:Number($('#radius').value),material:mat[tool]});
   }
   dirty=true;
 });
 canvas.addEventListener('pointercancel',()=>{start=null;cursor=null;dirty=true;});
 canvas.addEventListener('pointerleave',()=>{if(!start){cursor=null;dirty=true;}});
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=Math.max(64,Math.min(360,zoom*Math.exp(e.deltaY*.001)));dirty=true;},{passive:false});
 new ResizeObserver(()=>{dirty=true;}).observe(canvas);
 function frame(at){
  if(cells&&(dirty||(stat.running&&at-previous>62))){
   cam=camera(yaw,pitch,zoom,focus);
   if(stat.running)visualTime=at/1000;
   if(render.draw(cam,axis,slice,cursor,Number($('#radius').value),visualTime,optics)!==false){dirty=false;previous=at;}
  }
  requestAnimationFrame(frame);
 }
 requestAnimationFrame(frame);
} catch(e){fail(e);}
