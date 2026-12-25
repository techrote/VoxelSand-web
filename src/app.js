import {W,H,D,AIR,SAND,WATER,ROCK} from './sim.js';
import {makeGpuRenderer} from './webgpu.js';
import {makeRenderer,camera,pick} from './render.js';
const $=s=>document.querySelector(s),canvas=$('#quarry');
const toolList=[...document.querySelectorAll('[data-tool]')];
const mat=[AIR,SAND,WATER,ROCK];
const dim=[W,H,D],axisNames=['X','Y','Z'];
const home=[W*.47,13,D*.48];
const held=new Set(),pointers=new Map();
const moves=new Set(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);
let yaw=.63,pitch=.60,zoom=325,axis=2,slice=D,tool=0,cursor=null,cam,focus=[...home],pinch=null,lastFrame=0;
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const range=()=>Math.min(1300,Math.max(325,325*1.25/(canvas.clientWidth/Math.max(canvas.clientHeight,1))));
const moveFocus=(right,up,dx,dy)=>{focus=focus.map((x,i)=>x+right[i]*dx+up[i]*dy);cursor=null;dirty=true;};
function zoomAt(value,x,y){
 const r=canvas.getBoundingClientRect(),c=camera(yaw,pitch,zoom,focus),next=clamp(value,1.8,1600);
 const change=(zoom-next)*c.zoom/Math.max(1,r.height);
 moveFocus(c.right,c.up,change*(2*(x-r.left)-r.width),change*(r.height-2*(y-r.top)));
 zoom=next;
}
let cells=null,stat={},start=null,worker,render,dirty=true,previous=0,optics=true,visualTime=0;
function command(type,extra={}){worker.postMessage({type,...extra});}
function fail(e){$('#status').textContent=e instanceof Error?e.message:String(e);$('#status').classList.add('fault');}
function setTool(i){tool=i;toolList.forEach((b,j)=>b.setAttribute('aria-pressed',j===i));}
function setSlice(n){
 slice=Math.min(dim[axis],Math.max(1,n|0));$('#slice').value=slice;$('#sliceVal').textContent=axisNames[axis]+' '+(slice===dim[axis]?'full':slice);
 cursor=null;dirty=true;
}
function onKey(e){
 if(['INPUT','SELECT','TEXTAREA'].includes(e.target?.tagName)||e.metaKey||e.ctrlKey||e.altKey)return;
 if(moves.has(e.code)){e.preventDefault();held.add(e.code);return;}
 if(e.repeat)return;
 if(e.code==='Home'){e.preventDefault();$('#whole').click();return;}
 if(e.code==='Space'&&(!e.target?.matches?.('button:focus-visible')||e.target.id==='run')){e.preventDefault();command('run');}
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
   stat=m.stat;if(m.vox){cells=m.vox;render.upload(cells);dirty=true;}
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
 for(const id of ['run','step','reset','breach','divert','lower','basin'])$('#'+id).onclick=()=>command(id);
 toolList.forEach((b,i)=>b.onclick=()=>setTool(i));
 $('#radius').oninput=()=>{$('#radiusVal').textContent=$('#radius').value;dirty=true;};
 $('#axis').onchange=e=>{axis=Number(e.target.value);$('#slice').max=dim[axis];setSlice(dim[axis]);};
 $('#slice').oninput=e=>setSlice(Number(e.target.value));
 function viewZ(depth,yaw0,pitch0,zoom0,center){
  axis=2;$('#axis').value=2;$('#slice').max=D;setSlice(depth);
  yaw=yaw0;pitch=pitch0;zoom=zoom0;focus=[...(center??home)];dirty=true;
 }
 $('#section').onclick=()=>viewZ(62,.37,.50,180,[71,24,57]);
 $('#cavern').onclick=()=>viewZ(27,.30,.40,116,[87,21,20]);
 $('#optics').onchange=e=>{optics=e.target.checked;dirty=true;};
 $('#whole').onclick=()=>viewZ(D,.63,.60,range());
 $('#whole').click();
 $('#lake').onclick=()=>viewZ(D,.42,.35,100,[144,24,156]);
 $('#depth').onclick=()=>viewZ(157,.17,.26,83,[144,17,155]);
 $('#pan').onchange=e=>canvas.classList.toggle('pan-mode',e.target.checked);
 window.addEventListener('keydown',onKey);
 window.addEventListener('keyup',e=>held.delete(e.code));
 window.addEventListener('blur',()=>{held.clear();});
 function point(e){
   if(!cells)return null;
   const r=canvas.getBoundingClientRect();
   return pick(cells,camera(yaw,pitch,zoom,focus),e.clientX-r.left,e.clientY-r.top,r.width,r.height,axis,slice);
 }
 const pair=()=>[...pointers.values()].slice(0,2);
 const spread=([a,b])=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(3,Math.hypot(a.x-b.x,a.y-b.y))});
 canvas.addEventListener('pointerdown',e=>{
   if(e.button>2)return;
   canvas.setPointerCapture(e.pointerId);
   pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(pointers.size===1)start={x:e.clientX,y:e.clientY,id:e.pointerId,drag:false,
     pan:e.button===1||e.shiftKey||$('#pan').checked,edit:e.button===0&&!e.shiftKey&&!$('#pan').checked};
   else {start=null;pinch=spread(pair());}
   e.preventDefault();
 });
 canvas.addEventListener('pointermove',e=>{
   const old=pointers.get(e.pointerId);
   if(old)pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(pinch&&pointers.size>=2&&old){
    const next=spread(pair()),c=camera(yaw,pitch,zoom,focus),u=2*zoom*c.zoom/Math.max(1,canvas.clientHeight);
    moveFocus(c.right,c.up,(pinch.x-next.x)*u,(next.y-pinch.y)*u);
    zoomAt(zoom*pinch.d/next.d,next.x,next.y);pinch=next;return;
   }
   if(start?.id===e.pointerId&&old){
    const dx=e.clientX-old.x,dy=e.clientY-old.y;
    if(Math.abs(e.clientX-start.x)+Math.abs(e.clientY-start.y)>4)start.drag=true;
    if(start.drag){
     if(start.pan){const c=camera(yaw,pitch,zoom,focus),u=2*zoom*c.zoom/Math.max(1,canvas.clientHeight);moveFocus(c.right,c.up,-dx*u,dy*u);}
     else{yaw-=dx*.007;pitch=clamp(pitch+dy*.006,-1.54,1.54);cursor=null;dirty=true;}
     return;
    }
   }
   if(e.pointerType==='mouse')cursor=point(e)?.p??null;
   dirty=true;
 });
 function endPointer(e,cancel){
   pointers.delete(e.pointerId);
   if(pinch){if(pointers.size<2)pinch=null;else pinch=spread(pair());}
   if(start?.id!==e.pointerId)return;
   const edit=!cancel&&!start.drag&&start.edit;start=null;
   if(edit){
    const target=point(e);
    if(target)command('brush',{xyz:tool?target.last??target.p:target.p,radius:Number($('#radius').value),material:mat[tool]});
   }
   dirty=true;
 }
 canvas.addEventListener('pointerup',e=>endPointer(e,false));
 canvas.addEventListener('pointercancel',e=>endPointer(e,true));
 canvas.addEventListener('lostpointercapture',e=>endPointer(e,true));
 canvas.addEventListener('pointerleave',()=>{if(!start){cursor=null;dirty=true;}});
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 canvas.addEventListener('auxclick',e=>e.preventDefault());
 canvas.addEventListener('wheel',e=>{
   e.preventDefault();const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1);
   zoomAt(zoom*Math.exp(clamp(pixels,-180,180)*.0025),e.clientX,e.clientY);
 },{passive:false});
 new ResizeObserver(()=>{dirty=true;}).observe(canvas);
 function frame(at){
  const dt=Math.min(.05,(at-(lastFrame||at))/1000);lastFrame=at;
  if(held.size){
    const k=(...keys)=>keys.some(x=>held.has(x))?1:0;
    const x=k('KeyD','ArrowRight')-k('KeyA','ArrowLeft'),z=k('KeyW','ArrowUp')-k('KeyS','ArrowDown'),y=k('KeyE')-k('KeyQ');
    const speed=clamp(zoom*.63,8,210)*dt/Math.max(1,Math.hypot(x,y,z));
    const right=[Math.cos(yaw),0,-Math.sin(yaw)],forward=[-Math.sin(yaw),0,-Math.cos(yaw)];
    moveFocus(right,forward,x*speed,z*speed);focus[1]+=y*speed;
  }
  if(stat.running)visualTime+=dt;
  if(cells&&(dirty||(stat.running&&at-previous>30))){
   cam=camera(yaw,pitch,zoom,focus);
   if(render.draw(cam,axis,slice,cursor,Number($('#radius').value),visualTime,optics)!==false){dirty=false;previous=at;}
  }
  requestAnimationFrame(frame);
 }
 requestAnimationFrame(frame);
} catch(e){fail(e);}
