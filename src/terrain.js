export const W=192,H=112,D=192;
export const AIR=0,ROCK=1,SAND=2,WATER=3,PACKED=4,BED=5,SLATE=6,ORE=7,LAMP=8;
export const idx=(x,y,z)=>x+y*W+z*W*H;
const h=(x,z,seed)=>((Math.imul(x+1,1597334677)^Math.imul(z+1,3812015801)^seed)>>>0);
export const CUTS={
 breach:[43,28,49,52,48,72],
 divert:[16,27,71,40,47,79],
 lower:[87,7,45,95,24,81],
 basin:[132,14,135,143,29,139],
};
export function createTerrain(seed){
 const cells=new Uint8Array(W*H*D), water=new Uint8Array(cells.length);
 function solid(x,y,z,m){const i=idx(x,y,z);cells[i]=m;water[i]=0;}
 function box(x0,y0,z0,x1,y1,z1,m){
  for(let z=z0;z<z1;z++)for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)solid(x,y,z,m);
 }
 for(let z=0;z<D;z++)for(let x=0;x<W;x++){
  const north=Math.max(0,1-Math.abs(z-(16+4*Math.sin(x*.09)))/22);
  const west=Math.max(0,1-x/48)*Math.max(0,1-Math.abs(z-54)/48);
  const terraced=Math.max(0,north*37+west*19+4*Math.sin(x*.18)-3);
  let top=6+Math.floor(terraced/4)*4+(h(x,z,seed)%9===0?1:0);
  if(x<=2||x>=W-3||z<=2||z>=D-3)top=Math.max(top,8);
  if(z>79&&z<115&&x>11&&x<55)top=Math.min(top,5+Math.floor((Math.abs(x-31)+Math.abs(z-95))*.06));
  if(x>100&&z>39&&z<90)top=Math.min(top,5);
  // A basalt escarpment frames the lower valley; the old quarry stays intact.
  if(x>124)top=Math.max(top,6+4*Math.floor((Math.max(0,1-Math.abs(z-48)/35)*34+
     Math.max(0,1-Math.abs(z-110)/24)*22)*Math.min(1,(x-124)/34)/4));
  if(z>122&&x>24&&x<158){
   const braid=39+Math.sin(z*.055)*18+(z-122)*.68;
   const channel=Math.min(Math.abs(x-braid),Math.abs(x-braid-23-Math.sin(z*.09)*6));
   top=Math.max(3,Math.min(top,3+Math.floor(channel/3)));
  }
  for(let y=0;y<=top;y++){
   const band=(y+Math.floor(Math.sin(x*.2+z*.07)*1.4))%13;
   solid(x,y,z,y<3?BED:band===3?ORE:(band===5||band===6)?SLATE:ROCK);
  }
 }
 // Raised headwater bowl, armored flanks, and a real spill crest over the erodible slope.
 box(10,4,29,49,28,77,SLATE);
 box(13,28,32,46,55,75,AIR);
 for(let z=32;z<75;z++)for(let y=28;y<=45;y++)for(let x=13;x<46;x++)water[idx(x,y,z)]=255;
 box(10,28,29,13,53,77,ROCK);
 box(46,28,29,49,53,77,ROCK);
 box(13,28,29,46,53,32,ROCK);box(13,28,75,46,53,77,ROCK);
 // Buttresses and capped stone courses.
 for(const z of [31,42,77])box(46,20,z,53,51,z+3,SLATE);
 for(const y of [31,39,50]){
  box(45,y,29,50,y+1,48,ORE);box(45,y,73,50,y+1,77,ORE);
  box(10,y,28,46,y+1,31,ORE);
 }
 box(46,28,49,49,48,72,ORE);
 box(16,27,75,40,47,77,ORE);
 // A wide terraced sand apron; thin veins remain after the mobile layers slump.
 for(let z=34;z<89;z++)for(let x=50;x<90;x++){
  const shoulder=Math.max(0,1-Math.abs(z-62)/30);
  const down=Math.max(0,1-(x-51)/38);
  const top=9+Math.floor(30*shoulder*down);
  for(let y=7;y<=top;y++)if(cells[idx(x,y,z)]===AIR)solid(x,y,z,(x>58&&x<80&&y%9===4&&z<52)?ORE:PACKED);
 }
 // Lower check dam and catch pond on the east floodway. Its central slab can be pulled.
 box(90,6,37,94,21,90,SLATE);box(90,7,45,94,21,81,ORE);
 box(90,17,37,95,20,45,ROCK);box(90,17,81,95,20,90,ROCK);
 for(let z=34;z<=92;z+=13)box(88,8,z,96,16,z+2,ROCK);
 for(let z=40;z<90;z++)for(let x=95;x<123;x++)for(let y=4;y<8;y++)solid(x,y,z,AIR);
 // Southern ravine: alternating rock bars and a flatter catch basin.
 for(let z=78;z<115;z++){
  const cx=30+Math.floor(6*Math.sin((z-77)*.13));
  for(let x=cx-8;x<=cx+8;x++)for(let y=5;y<21;y++)solid(x,y,z,AIR);
 }
 for(const z of [94,101,108])box(14,6,z,19,10,z+2,SLATE);
 // A dry exploratory cavern through the northern terrace, open at its cross-cuts.
 for(let x=56;x<114;x++)for(let z=11;z<26;z++)for(let y=12;y<25;y++){
  if(((z-18)/7)**2+((y-18)/7)**2<1)solid(x,y,z,AIR);
 }
 for(const x of [68,91,109]){
  for(let z=18;z<37;z++)for(let y=14;y<22;y++)for(let u=x;u<x+4;u++)solid(u,y,z,AIR);
 }
 for(let z=35;z<47;z++)for(let y=10;y<14;y++)solid(111,y,z,ORE);
 // Flooded southern quarry: clear shallows above a deep stepped excavation.
 box(118,3,136,172,30,181,SLATE);
 for(let z=139;z<178;z++)for(let x=121;x<169;x++){
  const rim=Math.min(x-121,168-x,z-139,177-z);
  const shelf=x<126||z<143?25:rim<5?22:rim<10?16:8;
  for(let y=shelf;y<31;y++)solid(x,y,z,AIR);
  for(let y=shelf;y<28;y++)water[idx(x,y,z)]=255;
 }
 // Terraces and ore ribs around the lake make useful reflection targets.
 for(let n=0;n<4;n++){
  box(170+n*3,5,136,173+n*3,32-n*3,181,ROCK);
  box(170+n*3,19-n*2,144,173+n*3,20-n*2,173,ORE);
 }
 for(let x=122;x<169;x+=12)box(x,29,178,x+3,38,181,ROCK);
 // One excavatable sill between the deep quarry and the braided south valley.
 box(132,14,136,143,29,139,ORE);
 // Static light fixtures are real, removable voxels. Light sources share
 // these exact cell centres in the renderer.
 for(const [x,y,z] of [[47,52,65],[168,30,154],[126,23,151]])solid(x,y,z,LAMP);
 return {cells,water};
}
