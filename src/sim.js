import {W,H,D,AIR,ROCK,SAND,WATER,PACKED,BED,SLATE,ORE,idx,CUTS,createTerrain} from './terrain.js';
export {W,H,D,AIR,ROCK,SAND,WATER,PACKED,BED,SLATE,ORE,idx};
const STRIDE=W*H,CX=W/16,CY=H/16,CZ=D/16,C=CX*CY*CZ,MAX=255;
const d4=[[1,0],[-1,0],[0,1],[0,-1]];
const cid=(x,y,z)=>(x>>4)+(y>>4)*CX+(z>>4)*CX*CY;
const mix=(x,z,seed)=>((Math.imul(x+1,1597334677)^Math.imul(z+1,3812015801)^seed)>>>0);
export function newQuarry(seed=1027){
 const {cells,water}=createTerrain(seed);
 return {cells,water,seed,tick:0,eroded:0,awake:new Uint8Array(C).fill(1),
   next:new Uint8Array(C),seen:new Uint32Array(cells.length),wet:new Uint8Array(cells.length)};
}
function wake(w,x,y,z){
 const xx=x>>4,yy=y>>4,zz=z>>4,s=xx+yy*CX+zz*CX*CY;
 const a=(x&15),b=(y&15),c=(z&15);
 w.next[s]=1;
 if(a===0&&xx>0)w.next[s-1]=1;
 if(a===15&&xx<CX-1)w.next[s+1]=1;
 if(b===0&&yy>0)w.next[s-CX]=1;
 if(b===15&&yy<CY-1)w.next[s+CX]=1;
 if(c===0&&zz>0)w.next[s-CX*CY]=1;
 if(c===15&&zz<CZ-1)w.next[s+CX*CY]=1;
}
function replace(w,x,y,z,m){
 const i=idx(x,y,z),old=w.cells[i];
 if(old===BED)return 0;
 if(m===WATER){if(old!==AIR||w.water[i]===255)return 0;w.water[i]=255;}
 else{if(old===m&&w.water[i]===0)return 0;w.cells[i]=m;w.water[i]=0;}
 w.wet[i]=0;wake(w,x,y,z);return 1;
}
function admit(w){for(let i=0;i<C;i++)w.awake[i]|=w.next[i];}
export function openCut(w,name){
 const [x0,y0,z0,x1,y1,z1]=CUTS[name];let n=0;
 for(let z=z0;z<z1;z++)for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
   if(w.cells[idx(x,y,z)]!==AIR)n+=replace(w,x,y,z,AIR);
 }
 admit(w);return n;
}
export const breach=w=>openCut(w,'breach');
export const diversion=w=>openCut(w,'divert');
export const basinGate=w=>openCut(w,'basin');
export const lowerSluice=w=>openCut(w,'lower');
export function brush(w,x,y,z,r,m){
 r=Math.min(9,Math.max(1,r|0));m=[AIR,ROCK,SAND,WATER].includes(m)?m:AIR;
 let n=0;
 for(let k=Math.max(1,z-r);k<=Math.min(D-2,z+r);k++)
  for(let j=Math.max(3,y-r);j<=Math.min(H-2,y+r);j++)
   for(let i=Math.max(1,x-r);i<=Math.min(W-2,x+r);i++){
    if((i-x)**2+(j-y)**2+(k-z)**2>r*r)continue;
    if(m!==AIR&&(w.cells[idx(i,j,k)]!==AIR||w.water[idx(i,j,k)]))continue;
    n+=replace(w,i,j,k,m);
   }
 admit(w);return n;
}
// Ordered, conservative exchanges. Separate fractional liquid mass never occupies a rock/grain.
export function step(w,passes=3){
 const a=w.cells,f=w.water,t=++w.tick,mark=w.seen,wet=w.wet;
 w.next.fill(0);
 let moved=0,active=0;
 for(const on of w.awake)active+=on;
 if(!active)return {tick:t,moved,active,eroded:w.eroded};
 function forActive(rev,job){
  for(let y=3;y<H-1;y++)for(let zi=1;zi<D-1;zi++){
   const z=rev&1?D-1-zi:zi;
   for(let xc=0;xc<CX;xc++){
    const c=rev&2?CX-1-xc:xc;
    const chunk=c+(y>>4)*CX+(z>>4)*CX*CY;
    if(!(w.awake[chunk]|w.next[chunk]))continue;
    const lo=Math.max(1,c*16),hi=Math.min(W-1,(c+1)*16);
    for(let q=lo;q<hi;q++){
     const x=rev&2?hi+lo-1-q:q;
     job(x,y,z,idx(x,y,z));
    }
   }
  }
 }
 function solidMove(i,j,x,y,z,nx,ny,nz){
  a[j]=SAND;a[i]=AIR;f[i]=f[j];f[j]=0;mark[i]=t;mark[j]=t;moved++;
  wake(w,x,y,z);wake(w,nx,ny,nz);
 }
 forActive(t,(x,y,z,i)=>{
  const m=a[i];
  if(mark[i]===t||(m!==SAND&&m!==PACKED))return;
  const b=i-W;
  if(m===PACKED){
   let contact=f[b]>48||f[i+W]>48,open=a[b]===AIR;
   for(const [dx,dz] of d4){const j=i+dx+dz*STRIDE;contact||=f[j]>48;open||=a[j]===AIR;}
   if(contact&&open){
    if(++wet[i]>=5){a[i]=SAND;w.eroded++;moved++;wet[i]=0;}
    wake(w,x,y,z);
   }else wet[i]=0;
   return;
  }
  if(a[b]===AIR){solidMove(i,b,x,y,z,x,y-1,z);return;}
  const order=(mix(x,z,w.seed+t*29)+y)&3;
  for(let k=0;k<4;k++){
   const [dx,dz]=d4[(order+k)&3],j=i+dx+dz*STRIDE,nx=x+dx,nz=z+dz;
   if(nx<1||nx>=W-1||nz<1||nz>=D-1)continue;
   if(a[j]===AIR&&a[j-W]===AIR){solidMove(i,j-W,x,y,z,nx,y-1,nz);break;}
  }
 });
 for(let pass=0;pass<passes;pass++)forActive(t+pass,(x,y,z,i)=>{
   let amount=f[i];if(!amount)return;
   const b=i-W;
   if(a[b]===AIR&&f[b]<MAX){
    const n=Math.min(amount,MAX-f[b]);
    f[b]+=n;f[i]-=n;amount-=n;moved++;
    wake(w,x,y,z);wake(w,x,y-1,z);
   }
   if(amount<=3)return;
   const head=f[i+W]>>2,order=(mix(x,z,w.seed+t*29+pass*7)+y)&3;
   for(let k=0;k<4&&amount>3;k++){
    const [dx,dz]=d4[(order+k)&3],nx=x+dx,nz=z+dz;
    if(nx<1||nx>=W-1||nz<1||nz>=D-1)continue;
    const j=i+dx+dz*STRIDE;
    if(a[j]!==AIR||f[j]>=MAX)continue;
    const diff=amount+head-f[j]-(f[j+W]>>2);
    if(diff<=5)continue;
    let n=Math.min(amount,MAX-f[j],96,diff>>1);
    if(a[j-W]===AIR&&f[j-W]<160)n=Math.min(amount,MAX-f[j],112,Math.max(n,amount>>1));
    if(n<=2)continue;
    f[j]+=n;f[i]-=n;amount-=n;moved++;
    wake(w,x,y,z);wake(w,nx,y,nz);
   }
 });
 [w.awake,w.next]=[w.next,w.awake];
 return {tick:t,moved,active,eroded:w.eroded};
}
export function tally(w){
 let reservoir=0,escaped=0,diverted=0,total=0,partial=0,pooled=0;
 for(let z=0;z<D;z++)for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const n=w.water[idx(x,y,z)];if(!n)continue;
  total+=n;if(n<255)partial++;
  if(x<46&&z>=32&&z<75)reservoir+=n;
  if(x>=50&&z<89)escaped+=n;
  if(z>=79&&z<122)diverted+=n;
  if(x>=95&&z>=40&&z<90)pooled+=n;
 }
 return {reservoir,escaped,diverted,pooled,total,partial};
}
export function snapshot(w){
 const a=w.cells.slice(),f=w.water;
 for(let i=0;i<a.length;i++)if(f[i])a[i]=16+Math.ceil(f[i]*239/255);
 return a;
}
