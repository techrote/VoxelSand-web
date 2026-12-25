
export const W=96,H=64,D=72;
export const AIR=0,ROCK=1,SAND=2,WATER=3,PACKED=4,BED=5;
const STRIDE=W*H,CHUNK=16,CX=Math.ceil(W/CHUNK),CY=Math.ceil(H/CHUNK),CZ=Math.ceil(D/CHUNK);
export const idx=(x,y,z)=>x+y*W+z*STRIDE;
const cid=(x,y,z)=>(x>>4)+(y>>4)*CX+(z>>4)*CX*CY;
const d4=[[1,0],[-1,0],[0,1],[0,-1]];
const mix=(x,z,seed)=>((Math.imul(x+1,1597334677)^Math.imul(z+1,3812015801)^seed)>>>0);
export function newQuarry(seed=1027){
  const cells=new Uint8Array(W*H*D);
  for(let z=0;z<D;z++)for(let x=0;x<W;x++){
    const wall=x<2||z<2||z>D-3||x>W-3;
    const ground=wall?9:5+Math.floor(1.8*Math.sin(x*.23)*Math.cos(z*.15))+(mix(x,z,seed)%7===0?1:0);
    for(let y=0;y<=ground;y++)cells[idx(x,y,z)]=y<3?BED:ROCK;
    if(x>=7&&x<=38&&z>=17&&z<=53){
      const rim=x<11||x>=35||z<21||z>49;
      for(let y=ground+1;y<=(rim?32:26);y++)cells[idx(x,y,z)]=rim?ROCK:WATER;
    }
    // The shelf below the spillway is packed sand, not a pre-animated collapse.
    if(x>=40&&x<=75&&z>=19&&z<=53){
      const shoulder=Math.max(0,1-Math.abs(z-36)/18);
      const slope=Math.max(0,1-Math.abs(x-53)/23);
      const top=6+Math.floor(24*shoulder*slope);
      for(let y=ground+1;y<=top;y++)cells[idx(x,y,z)]=PACKED;
    }
    // Side catchment. It has an uphill lip until the player cuts a bypass.
    if(x>=39&&x<=51&&z>=52&&z<=64){
      for(let y=6;y<=11;y++)cells[idx(x,y,z)]=ROCK;
    }
  }
  return {cells,seed,tick:0,eroded:0,awake:new Uint8Array(CX*CY*CZ).fill(1),
    next:new Uint8Array(CX*CY*CZ),seen:new Uint32Array(cells.length),wet:new Uint8Array(cells.length)};
}
function wake(w,x,y,z){
  let cx=x>>4,cy=y>>4,cz=z>>4;
  for(let dz=-1;dz<=1;dz++)for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    const a=cx+dx,b=cy+dy,c=cz+dz;
    if(a>=0&&a<CX&&b>=0&&b<CY&&c>=0&&c<CZ)w.next[a+b*CX+c*CX*CY]=1;
  }
}
function replace(w,x,y,z,m){
  const i=idx(x,y,z),old=w.cells[i];
  if(old===m||old===BED)return 0;
  w.cells[i]=m;w.wet[i]=0;wake(w,x,y,z);return 1;
}
export const breach=(w)=>box(w,34,15,30,39,26,43,AIR);
export function diversion(w){
  // Open a wide drain in the southern reservoir wall. Lower mouth wins over the eastern breach.
  return box(w,13,7,48,32,27,56,AIR);
}
function box(w,x0,y0,z0,x1,y1,z1,m){
  let edits=0;
  for(let z=z0;z<z1;z++)for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    if(m===AIR&&w.cells[idx(x,y,z)]===WATER)continue;
    edits+=replace(w,x,y,z,m);
  }
  w.awake.set(w.next.map((a,i)=>a|w.awake[i]));return edits;
}
export function brush(w,x,y,z,r,m){
  r=Math.min(7,Math.max(1,r|0));m=[AIR,ROCK,SAND,WATER].includes(m)?m:AIR;
  let n=0;
  for(let k=Math.max(1,z-r);k<=Math.min(D-2,z+r);k++)
    for(let j=Math.max(3,y-r);j<=Math.min(H-2,y+r);j++)
      for(let i=Math.max(1,x-r);i<=Math.min(W-2,x+r);i++){
        if((i-x)**2+(j-y)**2+(k-z)**2>r*r)continue;
        const old=w.cells[idx(i,j,k)];
        if(m!==AIR&&old!==AIR)continue;
        n+=replace(w,i,j,k,m);
      }
  w.awake.set(w.next.map((a,i)=>a|w.awake[i]));return n;
}
export function step(w){
  const a=w.cells, t=++w.tick, mark=w.seen, wet=w.wet;
  w.next.fill(0);
  let moved=0,active=0;
  for(const on of w.awake)active+=on;
  function move(i,j,m,target,x,y,z,nx,ny,nz){
    a[i]=target;a[j]=m;mark[j]=t;mark[i]=t;moved++;
    wake(w,x,y,z);
    if(cid(x,y,z)!==cid(nx,ny,nz))wake(w,nx,ny,nz);
  }
  for(let y=3;y<H-1;y++){
    for(let zi=1;zi<D-1;zi++){
      const z=t&1?D-1-zi:zi;
      for(let xc=0;xc<CX;xc++){
        const c=t&2?CX-1-xc:xc;
        if(!w.awake[c+(y>>4)*CX+(z>>4)*CX*CY])continue;
        for(let q=Math.max(1,c*CHUNK);q<Math.min(W-1,(c+1)*CHUNK);q++){
          const x=t&2?Math.min(W-1,(c+1)*CHUNK)+Math.max(1,c*CHUNK)-1-q:q;
          const i=idx(x,y,z),m=a[i];
          if(mark[i]===t||m<AIR+2||m===BED)continue;
          const down=i-W,dm=a[down];
          if(m===PACKED){
            // Shear is local. Wet exposed support breaks; an enclosed wet wall is not deleted.
            let contact=dm===WATER||a[i+W]===WATER;
            let exposed=dm===AIR||dm===WATER;
            for(const [dx,dz] of d4){
              const n=a[i+dx+dz*STRIDE];contact||=n===WATER;exposed||=n===AIR;
            }
            if(contact&&exposed){
              if(++wet[i]>=4){a[i]=SAND;w.eroded++;moved++;wet[i]=0;}
              wake(w,x,y,z);
            }else wet[i]=0;
            continue;
          }
          if(dm===AIR||(m===SAND&&dm===WATER)){
            move(i,down,m,dm,x,y,z,x,y-1,z);continue;
          }
          let horizontal=-1;
          const order=(mix(x,z,w.seed+t*29)+y)&3;
          for(let k=0;k<4;k++){
            const [dx,dz]=d4[(order+k)&3],nx=x+dx,nz=z+dz;
            if(nx<1||nx>=W-1||nz<1||nz>=D-1)continue;
            const s=i+dx+dz*STRIDE,j=s-W,sm=a[s],jm=a[j];
            if((sm===AIR||(m===SAND&&sm===WATER))&&(jm===AIR||(m===SAND&&jm===WATER))){
              move(i,j,m,jm,x,y,z,nx,y-1,nz);horizontal=-2;break;
            }
            if(m===WATER&&sm===AIR&&horizontal===-1&&(t+x+z)%3!==0)horizontal=s;
          }
          if(horizontal>=0)move(i,horizontal,m,AIR,x,y,z,x,y,z);
        }
      }
    }
  }
  [w.awake,w.next]=[w.next,w.awake];
  return {tick:t,moved,active,eroded:w.eroded};
}
export function tally(w){
  let reservoir=0,escaped=0,diverted=0,total=0;
  for(let z=0;z<D;z++)for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    if(w.cells[idx(x,y,z)]!==WATER)continue;
    total++;
    if(x<35&&z>=21&&z<50)reservoir++;
    if(x>=40&&z<53)escaped++;
    if(z>=53)diverted++;
  }
  return {reservoir,escaped,diverted,total};
}
