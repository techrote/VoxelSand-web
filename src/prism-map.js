export const LIMESTONE=15,OBSIDIAN=16,AMBER=17,MOSS=18,SILT=19,MARBLE=20,CERAMIC=21,COBALT=22;
export const PRISM_CUTS={
 breach:[371,36,350,399,67,354],
 divert:[323,21,279,327,43,298],
 lower:[375,23,257,398,44,262],
 basin:[362,21,331,387,42,335],
 upper:[531,307,204,538,323,223]
};
// A separate, continuous 768 x 448 x 768 exploration world.
export function authorPrism(box,put){
 const AIR=0,ROCK=1,WATER=3,SLATE=6,GLASS=10,COPPER=11,QUARTZ=12,ICE=13,BASALT=14;
 const ellipse=(x,z,cx,cz,rx,rz)=>Math.hypot((x-cx)/rx,(z-cz)/rz);
 // Broken escarpments rise from the outer rock plain, leaving an open central rift.
 for(let z=10;z<758;z++)for(let x=10;x<758;x++){
  const l=Math.max(0,1-ellipse(x,z,181,393,179,237));
  const r=Math.max(0,1-ellipse(x,z,600,395,164,229));
  const n=Math.max(0,1-ellipse(x,z,386,97,237,98));
  const coast=Math.max(l*(119+20*Math.sin(z*.055)),r*(153+13*Math.sin(z*.042)),n*95);
  if(coast<2)continue;
  const top=4+Math.floor(coast/3)*3;
  // A sparse cliff body: skin and supported bands, not an oversized solid allocation.
  const broken=(Math.floor(Math.sin(x*.053+z*.033)*6)+top)%13;
  box(x,Math.max(5,top-8),z,x+1,top+1,z+1,broken<2?LIMESTONE:broken>9?MARBLE:BASALT);
  if((x&7)<2&&(z&7)<2)box(x,4,z,x+1,top-8,z+1,BASALT);
 }
 // Launch rim and oval sunshaft. The missing south-facing arc is the flight entrance.
 box(359,106,473,412,111,524,MARBLE);
 box(360,111,475,364,115,520,LIMESTONE);box(407,111,475,411,115,520,LIMESTONE);
 for(let z=382;z<486;z++)for(let x=329;x<441;x++){
  const a=ellipse(x,z,385,434,51,46);
  if(a<.59||a>1.03||(z>450&&Math.abs(x-385)<22))continue;
  const top=106+Math.floor(Math.sin(x*.20+z*.088)*3);
  const id=a<.68?LIMESTONE:(Math.floor(z/9)%3===0?MARBLE:SLATE);
  box(x,Math.floor(24+22*a),z,x+1,top,z+1,id);
  if(a>.70&&a<.87&&z<444)box(x,top,z,x+1,top+2,z+1,MOSS);
 }
 box(374,42,379,397,76,405,AIR);
 box(373,43,385,374,74,390,COBALT);box(397,43,385,398,74,390,COBALT);
 for(const z of [455,431,408]){
  for(let x=367;x<=403;x++){
   const y=68+Math.floor(14*Math.sqrt(Math.max(0,1-((x-385)/19)**2)));
   box(x,y,z,x+1,y+3,z+3,x%6===0?COBALT:LIMESTONE);
  }
  box(366,43,z,370,72,z+3,MARBLE);box(400,43,z,404,72,z+3,MARBLE);
 }
 // Amber galleries: a zig-zag of elevated open arches leading to a real lock.
 for(let j=0;j<5;j++){
  const z=383-j*7,cx=385+Math.floor(4*Math.sin(j*.86));
  for(let x=cx-26;x<=cx+26;x++){
   const y=62+Math.floor(18*Math.sqrt(Math.max(0,1-((x-cx)/26)**2)));
   box(x,y,z,x+1,y+3,z+3,j%2?AMBER:MARBLE);
  }
  box(cx-26,39,z,cx-23,66,z+3,OBSIDIAN);box(cx+23,39,z,cx+26,66,z+3,OBSIDIAN);
 }
 box(354,35,348,418,39,392,CERAMIC);
 box(369,39,350,371,71,354,COPPER);box(399,39,350,401,71,354,COPPER);
 box(...PRISM_CUTS.breach,AMBER);
 // Luminous-looking, but unlit cobalt seams in a ribbed chamber over the flooded basin.
 box(323,17,257,441,24,335,MARBLE);
 box(323,24,257,327,52,335,OBSIDIAN);box(437,24,257,441,55,335,OBSIDIAN);
 box(327,24,257,437,49,261,LIMESTONE);box(327,24,331,437,48,335,OBSIDIAN);
 box(330,24,264,434,42,329,WATER);
 for(let j=0;j<7;j++){
  const z=265+j*10;
  for(let x=325;x<=439;x++){
   const t=Math.sqrt(Math.max(0,1-((x-382)/58)**2)),y=43+Math.floor(32*t);
   box(x,y,z,x+1,y+4,z+3,x%8<3?COBALT:OBSIDIAN);
  }
  box(325,47,z,329,56,z+3,COBALT);box(435,47,z,439,56,z+3,COBALT);
 }
 box(...PRISM_CUTS.divert,AMBER);
 box(...PRISM_CUTS.lower,GLASS);
 box(...PRISM_CUTS.basin,COBALT);
 // Deposit fans become visible when water drains.
 for(let z=269;z<324;z++)for(let x=333;x<433;x++){
  if(!((x>347&&x<360)||(x>411&&x<428)))continue;
  const h=1+Math.floor((1+Math.sin(z*.18+x*.11))*1.65);
  box(x,24,z,x+1,24+h,z+1,SILT);
 }
 // A navigable limestone lantern with five open ring balconies.
 for(let ring=0;ring<7;ring++){
  const y=30+ring*10;
  for(let z=389;z<=454;z++)for(let x=236;x<=305;x++){
   const e=ellipse(x,z,270,422,32-ring*1.1,31-ring*.8);
   if(e<.72||e>1.02||(x>270&&Math.abs(z-422)<7))continue;
   box(x,y,z,x+1,y+3,z+1,ring%2?LIMESTONE:MARBLE);
  }
 }
 for(const [x,z] of [[245,412],[291,444],[292,405]])box(x,25,z,x+5,94,z+5,OBSIDIAN);
 // Free-flying lane through alternating marble/cobalt needles east of the vault.
 for(let k=0;k<13;k++){
  const cx=461+(k%5)*17,cz=290+Math.floor(k/5)*34+(k%3)*4;
  const h=24+(k*19)%112,base=7+(k*3)%21;
  for(let j=0;j<6;j++){
   const a=7-j;
   box(cx-a,base+j*Math.floor(h/6),cz-a,cx+a,base+(j+1)*Math.floor(h/6),cz+a,j===5||k%4===1?COBALT:MARBLE);
  }
 }
 // Moss terrace and porous-looking silt banks. Isolated hooks for new brushes.
 for(let k=0;k<5;k++){
  const x=456+k*16,y=87+k*7,z=451+k*4;
  box(x,y,z,x+18,y+7,z+55,LIMESTONE);
  box(x+1,y+7,z+1,x+17,y+9,z+54,MOSS);
  for(let j=0;j<5;j++)box(x+3,y+9,z+6+j*9,x+7,y+12,z+9+j*9,CERAMIC);
 }
 // Isolated sky cistern suspended on columns with a cuttable spillway to open air.
 for(const x of [498,552])for(const z of [162,201])box(x,32,z,x+5,310,z+5,x===498?COBALT:MARBLE);
 box(490,298,155,566,307,207,MARBLE);
 box(494,307,159,561,321,161,LIMESTONE);box(494,307,204,561,321,206,LIMESTONE);
 box(494,307,161,497,322,204,COBALT);box(558,307,161,561,322,204,COBALT);
 box(497,307,161,558,319,204,WATER);
 box(...PRISM_CUTS.upper,AMBER);
 for(let i=0;i<6;i++)box(509+i*6,321,156,512+i*6,336,159,(i&1)?COBALT:AMBER);
}
