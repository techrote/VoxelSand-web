import {W,H,D,SPAWN,cellAt} from './world-size.js';
const radius=.84;
const launchPoint=SPAWN;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const solid=m=>m>0&&m<16;
export function podFits(vox,pos,r=radius){
 const [x,y,z]=pos;
 if(x-r<0||x+r>W||y-r<1||y+r>H||z-r<0||z+r>D)return false;
 if(!vox)return true;
 for(let k=Math.floor(z-r);k<=Math.min(D-1,Math.floor(z+r));k++)
 for(let j=Math.max(0,Math.floor(y-r));j<=Math.min(H-1,Math.floor(y+r));j++)
 for(let i=Math.floor(x-r);i<=Math.min(W-1,Math.floor(x+r));i++){
  if(!solid(cellAt(vox,i,j,k)))continue;
  if((x-clamp(x,i,i+1))**2+(y-clamp(y,j,j+1))**2+(z-clamp(z,k,k+1))**2<r*r)return false;
 }
 return true;
}
export function makePod(vox){
 // Recover near the buoy even if the surveyed terrain has since changed.
 let p=[...launchPoint];
 while(!podFits(vox,p)&&p[1]<H-2)p[1]+=1;
 return {pos:p,vel:[0,0,0],heading:[0,-1],wet:false};
}
export function podWet(vox,[x,y,z]){
 if(!vox||y<0||y>=H||x<0||x>=W||z<0||z>=D)return false;
 const m=cellAt(vox,Math.floor(x),Math.floor(y),Math.floor(z));
 return m>=16&&y%1<=Math.max(.004,(m-16)/239);
}
export function advancePod(pod,vox,vector,dt,boost=false){
 const p=pod.pos,v=pod.vel;
 if(!podFits(vox,p)){
  let resolved=false;
  for(const up of [.6,1.2,2.4,4.8])if(podFits(vox,[p[0],p[1]+up,p[2]])){
   p[1]+=up;v.fill(0);resolved=true;break;
  }
  if(!resolved){Object.assign(pod,makePod(vox));return true;}
 }
 pod.wet=podWet(vox,p);
 const input=Math.hypot(...vector);
 const max=(pod.wet?13:22)*(boost?1.55:1);
 const damp=1-Math.exp(-Math.min(.08,dt)*(pod.wet?6:7.5));
 let displaced=0;
 for(let a=0;a<3;a++)v[a]+=(vector[a]/Math.max(1,input)*max-v[a])*damp;
 const count=Math.max(1,Math.ceil(Math.hypot(...v)*dt/.28));
 for(let n=0;n<count;n++)for(let a=0;a<3;a++){
  const delta=v[a]*dt/count;
  if(Math.abs(delta)<.0001)continue;
  p[a]+=delta;
  if(!podFits(vox,p)){p[a]-=delta;v[a]=0;}
  else displaced+=Math.abs(delta);
 }
 const speed=Math.hypot(v[0],v[2]);
 if(speed>.65){
  const f=1-Math.exp(-dt*8);
  const x=pod.heading[0]*(1-f)+v[0]/speed*f,z=pod.heading[1]*(1-f)+v[2]/speed*f;
  const d=Math.hypot(x,z);if(d>.001){pod.heading[0]=x/d;pod.heading[1]=z/d;}
 }
 const wet=podWet(vox,p),changed=wet!==pod.wet;pod.wet=wet;
 return displaced>0||changed;
}
export function podCameraRange(vox,pod,yaw,pitch,wanted){
 const p=pod.pos,dir=[Math.cos(pitch)*Math.sin(yaw),Math.sin(pitch),Math.cos(pitch)*Math.cos(yaw)];
 for(let d=.92;d<=wanted;d+=.42){
  if(!podFits(vox,p.map((v,i)=>v+dir[i]*d+(i===1?.42:0)),.14))return Math.max(.87,d-.44);
 }
 return wanted;
}

