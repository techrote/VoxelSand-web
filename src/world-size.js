const mapParam=typeof location==='undefined'?'classic':new URLSearchParams(location.search).get('map');
export const MAP=mapParam==='classic'?'classic':mapParam==='prism'?'prism':'atlas';
export const CLASSIC=MAP==='classic';
export const PRISM=MAP==='prism';
export const W=CLASSIC?192:768,H=CLASSIC?112:448,D=W;
export const ORIGIN=CLASSIC?[0,0,0]:PRISM?[320,85,395]:[176,0,208];
export const SPAWN=PRISM?[385,114,498]:ORIGIN.map((o,i)=>o+[145,31.5,155][i]);
export const ATLAS=[256,256,1024];
export const idx=(x,y,z)=>x+W*(y+H*z);
export function cellAt(vox,x,y,z){return vox instanceof Uint8Array?vox[idx(x,y,z)]:vox.get(x,y,z);}
export class BrickView{
 constructor(w=W,h=H,d=D){this.size=[w,h,d];this.cx=w>>4;this.cy=h>>4;this.blocks=new Map();}
 set(packets,replace=false){if(replace)this.blocks.clear();for(const p of packets){if(p.data)this.blocks.set(p.id,p.data);else this.blocks.delete(p.id);}}
 get(x,y,z){
  if(x<0||y<0||z<0||x>=this.size[0]||y>=this.size[1]||z>=this.size[2])return 0;
  return this.blocks.get((x>>4)+this.cx*((y>>4)+this.cy*(z>>4)))?.[(x&15)+16*((y&15)+16*(z&15))]??0;
 }
}
export function brickAtlas(){
 const dims=[W>>4,H>>4,D>>4],pages=new Uint32Array(dims[0]*dims[1]*dims[2]);
 const nx=ATLAS[0]>>4,ny=ATLAS[1]>>4,capacity=nx*ny*(ATLAS[2]>>4);
 const free=[];let next=1;
 return {dims,pages,change(packets,reset,write){
  let table=reset;
  if(reset){pages.fill(0);free.length=0;next=1;}
  for(const {id,data} of packets){
   if(!data){if(pages[id]){free.push(pages[id]);pages[id]=0;table=true;}continue;}
   if(!pages[id]){if(!free.length&&next>capacity)throw Error('Voxel brick atlas is full');pages[id]=free.pop()??next++;table=true;}
   const s=pages[id]-1;
   write([(s%nx)*16,(Math.floor(s/nx)%ny)*16,Math.floor(s/(nx*ny))*16],data);
  }
  return table;
 }};
}
