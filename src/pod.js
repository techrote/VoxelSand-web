import {W,H,D,SPAWN,cellAt} from './world-size.js';
const radius=.84;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const solid=m=>m>0&&(m<16||m>=256);
export function flightVector(yaw,pitch,right,up,forward){
 const h=Math.cos(pitch)*forward;
 return [Math.cos(yaw)*right-Math.sin(yaw)*h,up-Math.sin(pitch)*forward,-Math.sin(yaw)*right-Math.cos(yaw)*h];
}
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
export function makePod(vox,start=SPAWN){
 let p=[...start];
 while(!podFits(vox,p)&&p[1]<H-2)p[1]+=1;
 return {pos:p,vel:[0,0,0],heading:[0,-1],wet:false,charge:1,boosting:false,dryJet:false,roll:0,pitch:0,hit:0,hitAge:1,hits:0};
}
export function podWet(vox,[x,y,z]){
 if(!vox||y<0||y>=H||x<0||x>=W||z<0||z>=D)return false;
 const m=cellAt(vox,Math.floor(x),Math.floor(y),Math.floor(z));
 return m>=16&&m<256&&y%1<=Math.max(.004,(m-16)/239);
}
export function advancePod(pod,vox,vector,dt,jet=false,brake=false){
 const p=pod.pos,v=pod.vel;
 if(!podFits(vox,p)){
  let resolved=false;
  for(const up of [.6,1.2,2.4,4.8])if(podFits(vox,[p[0],p[1]+up,p[2]])){
   p[1]+=up;v.fill(0);resolved=true;break;
  }
  if(!resolved)return false; // Do not teleport across the course on a collision.
 }
 const wet=podWet(vox,p);
 const input=Math.hypot(...vector),beforeCharge=pod.charge,beforeJet=pod.boosting,beforeHit=pod.hit;
 pod.hit=Math.max(0,pod.hit-dt*2.9);pod.hitAge+=dt;
 if(!jet)pod.dryJet=false;
 if(pod.charge<=.002)pod.dryJet=true;
 pod.boosting=jet&&!brake&&input>.01&&!pod.dryJet;
 pod.charge=clamp(pod.charge+dt*(pod.boosting?-.52:brake?.82:.36),0,1);
 const max=pod.boosting?(wet?43:74):(wet?23:42);
 const liftMax=pod.boosting?(wet?22:33):(wet?15:22);
 const force=pod.boosting?(wet?101:142):(wet?64:95);
 const drag=Math.exp(-dt*(brake?8.5:input>.01?(wet?1.9:1.18):(wet?2.6:1.4)));
 for(let a=0;a<3;a++)v[a]=v[a]*drag+vector[a]/Math.max(1,input)*dt*force*(brake?.17:a===1?.66:1);
 v[1]=clamp(v[1],-liftMax,liftMax);
 const lateral=Math.hypot(v[0],v[2]);if(lateral>max){v[0]*=max/lateral;v[2]*=max/lateral;}
 if(Math.hypot(...v)<.025&&input<.01)v.fill(0);
 let moved=0,impact=0;
 const count=Math.max(1,Math.ceil(Math.hypot(...v)*dt/.25));
 for(let n=0;n<count;n++)for(let a=0;a<3;a++){
  const delta=v[a]*dt/count;if(Math.abs(delta)<.0001)continue;
  p[a]+=delta;
  if(!podFits(vox,p)){
   p[a]-=delta;impact=Math.max(impact,Math.abs(v[a]));
   v[a]=Math.abs(v[a])>10?-v[a]*(wet?.26:.43):0;
   for(let j=0;j<3;j++)if(j!==a)v[j]*=.82;
  }else moved+=Math.abs(delta);
 }
 if(impact>12&&pod.hitAge>.43){pod.hit=clamp(impact/58,.18,1);pod.hitAge=0;pod.hits++;}
 const speed=Math.hypot(v[0],v[2]),f=1-Math.exp(-dt*9);
 if(speed>1.0){
  const x=pod.heading[0]*(1-f)+v[0]/speed*f,z=pod.heading[1]*(1-f)+v[2]/speed*f;
  const d=Math.hypot(x,z);if(d>.01){pod.heading[0]=x/d;pod.heading[1]=z/d;}
 }
 const tilt=(vector[0]*-pod.heading[1]+vector[2]*pod.heading[0]);
 const roll=pod.roll,pitch=pod.pitch;
 pod.roll+=(clamp(tilt,-1,1)*(brake?.12:.48)-pod.roll)*f;
 pod.pitch+=(clamp(v[1]/25,-1,1)*.55-pod.pitch)*f;
 pod.wet=podWet(vox,p);
 if(wet&&!pod.wet&&v[1]>9){v[1]+=Math.min(4,v[1]*.18);}
 return moved>0||wet!==pod.wet||Math.abs(roll-pod.roll)+Math.abs(pitch-pod.pitch)>.002||
   pod.boosting!==beforeJet||Math.abs(pod.charge-beforeCharge)>.001||Math.abs(pod.hit-beforeHit)>.001;
}
export function podCameraRange(vox,pod,yaw,pitch,wanted){
 const p=pod.pos,dir=[Math.cos(pitch)*Math.sin(yaw),Math.sin(pitch),Math.cos(pitch)*Math.cos(yaw)];
 for(let d=.92;d<=wanted;d+=.42){
  if(!podFits(vox,p.map((v,i)=>v+dir[i]*d+(i===1?.42:0)),.14))return Math.max(.87,d-.44);
 }
 return wanted;
}
