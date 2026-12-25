import {authorPrism,PRISM_CUTS,SILT} from './prism-map.js';
import {createTerrain,CUTS,W as SW,H as SH,D as SD} from './terrain.js';
export const WORLD=[768,448,768],OFFSET=[176,0,208];
export const GRAVEL=8,CLAY=9,GLASS=10,COPPER=11,QUARTZ=12,ICE=13,BASALT=14;
const [W,H,D]=WORLD,CX=W>>4,CY=H>>4,PLANE=CX*CY;
const A=[1,0,-1,0],B=[0,1,0,-1],VOID=0,ROCK=1,SAND=2,WATER=3,PACKED=4,BED=5,SLATE=6,ORE=7;
const idOf=(x,y,z)=>(x>>4)+CX*(y>>4)+PLANE*(z>>4);
const loc=(x,y,z)=>(x&15)+16*((y&15)+16*(z&15));
const xyz=id=>[(id%CX)*16,(Math.floor(id/CX)%CY)*16,Math.floor(id/PLANE)*16];
const limited=(x,y,z)=>x>=0&&x<W&&y>=0&&y<H&&z>=0&&z<D;
const simBounds=(x,y,z)=>x>0&&x<W-1&&y>=3&&y<H-1&&z>0&&z<D-1;
export const UPPER=[649,367,604,654,380,664];
export function makeWorld(seed=1027,scene=true,map="atlas"){
 const w={map,seed,tick:0,eroded:0,blocks:new Map(),active:new Set(),dirty:new Set(),next:new Set(),marks:new Set()};
 if(!scene)return w;
 const box=(x0,y0,z0,x1,y1,z1,m)=>{for(let z=z0;z<z1;z++)for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)place(w,x,y,z,m,false);};
 // One connected floor under the entire quarry, with the original split basin embedded.
 for(let z=0;z<D;z++)for(let x=0;x<W;x++){
  const peak=Math.max(0,Math.sin(x*.013+Math.cos(z*.014))*3.4+Math.cos(z*.019)*2);
  const lobe=(cx,cz,rx,rz)=>Math.max(0,1-Math.hypot((x-cx)/rx,(z-cz)/rz));
  const west=lobe(29,425,148,260)*(68+12*Math.sin(z*.044));
  const north=lobe(310,41,182,125)*(86+15*Math.sin(x*.056));
  const east=lobe(744,345,130,230)*(91+9*Math.sin(z*.046));
  const south=lobe(367,717,196,93)*(51+8*Math.cos(x*.05));
  const layers=Math.max(west,north,east,south);
  const stream=394+48*Math.sin(z*.012)+12*Math.sin(z*.029);
  const ravine=1-.66*Math.exp(-((x-stream)**2)/245);
  const terrain=Math.floor(layers*ravine/3)*3;
  const depth=2+Math.floor(peak)+terrain;
  for(let y=0;y<=depth;y++){
   const band=(y+Math.floor(5*Math.sin(x*.021+Math.cos(z*.04))))%19;
   place(w,x,y,z,y<3?BED:terrain>12?(band>=13?SLATE:band>=9?BASALT:ROCK):ROCK,false);
  }
 }
 if(map==="prism"){authorPrism(box,(x,y,z,m)=>place(w,x,y,z,m,false));return w;}
 const home=createTerrain(seed);
 for(let z=0;z<SD;z++)for(let y=0;y<SH;y++)for(let x=0;x<SW;x++){
  const i=x+SW*(y+SH*z),m=home.cells[i],f=home.water[i];
  if(m||f||y<=8) place(w,x+OFFSET[0],y,z+OFFSET[2],f?WATER:m,false,f);
 }
 // Quartz vault: four terraced faces, an excavatable seam, broad stair and roof arch.
 for(let ring=0;ring<9;ring++){
  const a=ring*4,top=14+ring*9;
  box(60+a,3,46+a,161-a,top,52+a,ring%3===1?QUARTZ:BASALT);
  box(60+a,3,137-a,161-a,top,143-a,top>50?QUARTZ:SLATE);
  box(60+a,3,52+a,67+a,top,137-a,ring%4===1?QUARTZ:BASALT);
  box(154-a,3,52+a,161-a,top,137-a,ring%3===2?QUARTZ:BASALT);
 }
 for(let s=0;s<8;s++){box(96,5+s*4,145+s*3,125,9+s*4,148+s*3,CLAY);}
 box(95,32,65,125,36,147,GLASS);
 for(const x of [80,135])for(const z of [65,121])box(x,5,z,x+5,62,z+5,COPPER);
 // Copper spires and traversable skybridges above the scree terraces.
 for(let n=0;n<7;n++){
  const x=438+n*24,z=146+Math.floor(Math.sin(n*1.3)*23),h=82+n*19;
  box(x-8,4,z-8,x+15,13,z+14,CLAY);
  box(x,12,z,x+9,h,z+10,n%2?BASALT:COPPER);
  box(x-3,h-6,z-3,x+12,h,z+13,QUARTZ);
  if(n<6){
   const nextZ=146+Math.floor(Math.sin((n+1)*1.3)*23);
   for(let span=0;span<26;span++){
    const zz=z+Math.round((nextZ-z)*span/24);
    box(x+4+span,54,zz,x+5+span,56,zz+7,GLASS);
    if(span%6===0)box(x+4+span,52,zz-1,x+5+span,58,zz+8,COPPER);
   }
  }
 }
 // Ice gardens, distinct compact material experiments that can spill.
 for(let i=0;i<4;i++){
  const x=102+i*36,z=555,top=26+i*5;
  box(x,3,z,x+27,top,z+35,i%2?ICE:CLAY);
  box(x+3,top-9,z+3,x+24,top,z+32,VOID);
  box(x+3,top-9,z+3,x+24,top-2,z+32,i===0?WATER:i===1?GRAVEL:i===2?SAND:WATER);
  if(i%2===0)box(x+26,top-8,z+12,x+27,top,z+21,GLASS);
 }
 // The glacier dam climbs to y412, with an operable upper cistern and far spill chute.
 for(let s=0;s<13;s++){
  const y=5+s*29,ax=514+s*10,az=486+s*7;
  box(ax,y,az,ax+86,y+29,az+90,s%4===2?SLATE:BASALT);
  box(ax+12,y+7,az+86,ax+30,y+11,az+99,ICE);
  box(ax+10,y+5,az+88,ax+12,y+12,az+96,QUARTZ);
 }
 box(633,360,563,703,391,611,ICE);
 box(639,367,569,697,392,605,VOID);
 box(640,367,590,663,378,605,WATER);
 box(649,367,604,654,380,611,GLASS);
 box(679,389,573,683,412,577,COPPER);
 box(694,389,600,698,412,604,COPPER);
 box(679,409,573,698,412,604,GLASS);
 // Braided low terrain and loose gravel fans under the mesa, with broken ribs.
 for(let k=0;k<11;k++){
  const x=480+k*10,z=626+Math.floor(14*Math.sin(k*.67));
  box(x,4,z,x+7,6,z+12,k%3?SLATE:QUARTZ);
  if(k%2===0)box(x,6,z,x+4,9,z+5,GRAVEL);
 }
 // Marker ribs connect the ground journey and reward close inspection.
 for(let k=0;k<22;k++){let x=340+k*11,z=395+Math.floor(18*Math.sin(k*.48));box(x,4,z,x+7,6,z+9,SLATE);}
 return w;
}
function getBlock(w,id,create=false){
 let b=w.blocks.get(id);
 if(!b&&create){b={m:new Uint8Array(4096),f:null,wet:null};w.blocks.set(id,b);}
 return b;
}
export function sample(w,x,y,z){return limited(x,y,z)?getBlock(w,idOf(x,y,z))?.m[loc(x,y,z)]??0:0;}
export function liquid(w,x,y,z){return limited(x,y,z)?getBlock(w,idOf(x,y,z))?.f?.[loc(x,y,z)]??0:0;}
function wake(w,x,y,z){
 const id=idOf(x,y,z);w.next.add(id);
 for(const [n,k] of [[x,1],[y,CX],[z,PLANE]]){
  if((n&15)===0&&n>0)w.next.add(id-k);
  if((n&15)===15&&n+1<(k===1?W:k===CX?H:D))w.next.add(id+k);
 }
}
function place(w,x,y,z,m,changed=true,fill=255){
 if(!limited(x,y,z))return false;
 const id=idOf(x,y,z),b=getBlock(w,id,m!==VOID);
 if(!b)return false;
 const i=loc(x,y,z),old=b.m[i],prev=b.f?.[i]??0;
 if(changed&&old===BED)return false;
 const a=m===WATER?0:m,water=m===WATER?(fill||255):0;
 if(a===old&&water===prev)return false;
 b.m[i]=a;
 if(water)(b.f??=new Uint8Array(4096))[i]=water;else if(prev)b.f[i]=0;
 if(b.wet)b.wet[i]=0;
 w.dirty.add(id);
 if(changed||water||m===SAND||m===GRAVEL||m===SILT)wake(w,x,y,z);
 return true;
}
function setFluid(w,x,y,z,v){
 const id=idOf(x,y,z),i=loc(x,y,z),b=getBlock(w,id,v!==0);
 if(b){if(v)(b.f??=new Uint8Array(4096))[i]=v;else if(b.f)b.f[i]=0;w.dirty.add(id);}
}
export function brush(w,x,y,z,r,m){
 r=Math.max(1,Math.min(24,r|0));
 if(![0,1,2,3,GRAVEL,CLAY,GLASS,COPPER,QUARTZ,ICE,BASALT,15,16,17,18,19,20,21,22].includes(m))return 0;
 let n=0;
 for(let k=z-r;k<=z+r;k++)for(let j=y-r;j<=y+r;j++)for(let i=x-r;i<=x+r;i++){
  if(!simBounds(i,j,k)||(i-x)**2+(j-y)**2+(k-z)**2>r*r)continue;
  if(m&& (sample(w,i,j,k)||liquid(w,i,j,k)))continue;
  n+=place(w,i,j,k,m)?1:0;
 }
 return n;
}
export function addTrialFrames(w,frames){
 for(const [index,{p,axis}] of frames.entries()){
  const [a,b]=[0,1,2].filter(i=>i!==axis);
  for(let u=-9;u<=9;u++)for(let v=-9;v<=9;v++){
   const r=Math.hypot(u,v);
   if(r<7.4||r>9.1)continue;
   for(let thick=0;thick<2;thick++){
    const q=p.map(Math.floor);q[a]+=u;q[b]+=v;q[axis]+=thick;
    if(!sample(w,...q))place(w,...q,(u<0)!==(v<0)||index===2?QUARTZ:COPPER,false);
   }
  }
 }
}
export function cut(w,name){
 const c=w.map==='prism'?PRISM_CUTS[name]:name==='upper'?UPPER:CUTS[name]?.map((v,i)=>v+OFFSET[i%3]);
 if(!c)return 0;let n=0;
 for(let z=c[2];z<c[5];z++)for(let y=c[1];y<c[4];y++)for(let x=c[0];x<c[3];x++){
  if(sample(w,x,y,z))n+=place(w,x,y,z,VOID)?1:0;
 }
 return n;
}
const key=(x,y,z)=>x+W*(y+H*z);
export function step(w){
 const t=++w.tick;let moved=0;
 const scan=new Set(w.active);for(const id of w.next)scan.add(id);w.next.clear();w.marks.clear();
 function visit(ids,grain,pass=0){
  // Process all low chunks first in gravity order, alternate horizontal tie breaks.
  const ordered=[...ids].sort((a,b)=>((Math.floor(a/CX)%CY)-(Math.floor(b/CX)%CY))||((t+pass)&1?b-a:a-b));
  for(const id of ordered){
   const b=getBlock(w,id);if(!b||(!grain&&!b.f))continue;
   const [x0,y0,z0]=xyz(id);
   for(let j=0,i=0;j<16;j++)for(let k=0;k<256;k++){
    // Brick bytes are x-fastest, then y, then z.
    const yy=j,xx=((t+pass)&1)?15-(k&15):k&15,zz=k>>4;
    i=xx+16*(yy+16*zz);
    const m=b.m[i],f=b.f?.[i]??0;
    if(grain?m!==SAND&&m!==GRAVEL&&m!==PACKED&&m!==CLAY&&m!==SILT:!f)continue;
    const x=x0+xx,y=y0+yy,z=z0+zz;
    if(!simBounds(x,y,z))continue;
    const rot=(Math.imul(x,1471)^Math.imul(z,7307)^(t+pass)*131+y)&3;
    if(grain){
     if(w.marks.has(key(x,y,z)))continue;
     if(m===CLAY||m===PACKED){
      let wet=liquid(w,x,y-1,z)>48||liquid(w,x,y+1,z)>48,open=!sample(w,x,y-1,z);
      for(let d=0;d<4;d++){wet||=liquid(w,x+A[d],y,z+B[d])>48;open||=!sample(w,x+A[d],y,z+B[d]);}
      if(wet&&open){
       b.wet??=new Uint8Array(4096);
       if(++b.wet[i]>=(m===CLAY?30:5)){place(w,x,y,z,SAND);w.eroded++;moved++;}
       wake(w,x,y,z);
      }else if(b.wet)b.wet[i]=0;
      continue;
     }
     if(m===SILT&&((t+x+z)&1)===0)continue;
     let nx=x,nz=z;
     if(sample(w,x,y-1,z)){
      if(m===GRAVEL&&(t+x+z)%3!==0)continue;
      for(let l=0;l<4;l++){const d=(rot+l)&3,ax=x+A[d],az=z+B[d];if(simBounds(ax,y-1,az)&&!sample(w,ax,y,az)&&!sample(w,ax,y-1,az)){nx=ax;nz=az;break;}}
      if(nx===x&&nz===z)continue;
     }
     const water=liquid(w,nx,y-1,nz);
     place(w,nx,y-1,nz,m);place(w,x,y,z,water?WATER:VOID,true,water);
     w.marks.add(key(nx,y-1,nz));moved++;continue;
    }
    let left=f;
    if(y>3&&!sample(w,x,y-1,z)){
     const v=liquid(w,x,y-1,z),n=Math.min(left,255-v);
     if(n){setFluid(w,x,y-1,z,v+n);left-=n;wake(w,x,y-1,z);moved++;}
    }
    const head=liquid(w,x,y+1,z)>>2;
    for(let k2=0;k2<4&&left>3;k2++){
     const d=(rot+k2)&3,nx=x+A[d],nz=z+B[d];
     if(!simBounds(nx,y,nz)||sample(w,nx,y,nz))continue;
     const v=liquid(w,nx,y,nz),diff=left+head-v-(liquid(w,nx,y+1,nz)>>2);
     if(diff<=5||v===255)continue;
     const fall=y>3&&!sample(w,nx,y-1,nz)&&liquid(w,nx,y-1,nz)<160;
     const n=Math.min(left,255-v,fall?112:96,fall?Math.max(diff>>1,left>>1):diff>>1);
     if(n<3)continue;
     setFluid(w,nx,y,nz,v+n);left-=n;wake(w,nx,y,nz);moved++;
    }
    if(left!==f){setFluid(w,x,y,z,left);wake(w,x,y,z);}
   }
  }
 }
 visit(scan,true);
 for(let p=0;p<3;p++){for(const id of w.next)scan.add(id);visit(scan,false,p);}
 w.active=w.next;w.next=new Set();
 return {tick:t,moved,active:scan.size,eroded:w.eroded};
}
export function changes(w){
 const out=[];
 for(const id of w.dirty){
  const b=getBlock(w,id);const a=new Uint16Array(b.m);let on=false;
  for(let i=0;i<4096;i++){if(b.f?.[i])a[i]=16+Math.ceil(b.f[i]*239/255);else if(a[i]>=16)a[i]+=240;on||=a[i]!==0;}
  if(on)out.push({id,data:a});else{out.push({id,data:null});w.blocks.delete(id);}
  // Store water stats on dirty bricks only.
  if(b.f){let total=0,reservoir=0,escaped=0,diverted=0,pooled=0;const [x0,y0,z0]=xyz(id);
   for(let i=0;i<4096;i++){const f=b.f[i];if(!f)continue;const x=x0+(i&15)-OFFSET[0],z=z0+(i>>8)-OFFSET[2];total+=f;
    if(w.map==='prism'){
     const px=x+OFFSET[0],pz=z+OFFSET[2],py=y0+((i>>4)&15);
     if(px>=494&&px<=561&&pz>=159&&pz<=206&&py>=307)escaped+=f;
     else if(px>=323&&px<=441&&pz>=257&&pz<=335&&py>=24&&py<=52)pooled+=f;
     else diverted+=f;
     continue;
    }
    if(x>=0&&x<46&&z>=32&&z<75)reservoir+=f;
    if(x>=50&&x<SW&&z>=0&&z<89)escaped+=f;
    if(x>=0&&x<SW&&z>=79&&z<122)diverted+=f;
    if(x>=95&&x<SW&&z>=40&&z<90)pooled+=f;
   }b.stats={total,reservoir,escaped,diverted,pooled};
  }
 }
 w.dirty.clear();return out;
}
export function totals(w){
 const o={total:0,reservoir:0,escaped:0,diverted:0,pooled:0};
 for(const {stats} of w.blocks.values())if(stats)for(const k in o)o[k]+=stats[k];
 return o;
}
