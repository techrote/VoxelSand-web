import {ORIGIN} from './world-size.js';
const at=(x,y,z)=>[x+ORIGIN[0],y+ORIGIN[1],z+ORIGIN[2]];
export const TRIAL_START=at(137.5,31.5,156);
export const VALVE=at(137.5,26.5,146.5), GATE=at(137.5,26.5,137.5), LOW=at(131.5,18,106), BANK=at(166,37,103), LIFT=at(151,73,80), FINISH=at(123,57,42);
export const FRAMES=[{p:LOW,axis:2},{p:BANK,axis:0},{p:LIFT,axis:1},{p:FINISH,axis:2}];
export const distance=(a,b)=>Math.hypot(...a.map((n,i)=>n-b[i]));
export const bestKey='voxelsand.gatecrash.v1';
export function newRun(id){return {id,stage:'loading',time:0,hits:0,route:null,previous:null,hint:''};}
export function ready(run){if(run.stage==='loading')run.stage='dive';}
export function armGate(run,pod){
 if(run.stage!=='valve')return false;
 if(!pod.wet||distance(pod.pos,VALVE)>5.1){run.hint='Get back to the submerged valve.';return false;}
 run.stage='opening';run.hint='';return true;
}
export function openGate(run,ok,alreadyOpen=false){
 if(run.stage!=='opening')return;
 run.stage=(ok||alreadyOpen)?'cross':'valve';
 run.hint=run.stage==='cross'?'':'Gate did not open. Try the valve again.';
}
export function advanceRun(run,pod,dt,active){
 if(run.stage==='loading'||run.stage==='result')return false;
 if(active||run.time>0)run.time+=dt;
 run.hits=pod.hits??0;
 // The valve is earned underwater. Running past or looking through a wall cannot arm it.
 if(run.stage==='dive'&&pod.wet&&distance(pod.pos,VALVE)<4.4)run.stage='valve';
 const before=run.previous,now=pod.pos;
 if(run.stage==='cross'&&before&&before[2]>GATE[2]&&now[2]<=GATE[2]){
  const mix=(before[2]-GATE[2])/(before[2]-now[2]);
  const [x,y]=[0,1].map(i=>before[i]+(now[i]-before[i])*mix);
  // Swept check at the real voxel gate plane; the pod collider enforces clearance.
  if(x>=GATE[0]-4.6&&x<=GATE[0]+4.6&&y>=14.85&&y<=28.12){
   run.route='UNDER';run.stage='low';run.hint='';
  }else if(x>=GATE[0]-12&&x<=GATE[0]+14&&y>=31){
   run.route='OVER';run.stage='low';run.hint='';
  }else{
   run.hint='Pass through the gap or clear the rim directly above it.';
  }
 }
 run.previous=[...now];
 if(run.stage==='low'&&distance(now,LOW)<6.0)run.stage='bank';
 if(run.stage==='bank'&&distance(now,BANK)<6.0)run.stage='lift';
 if(run.stage==='lift'&&distance(now,LIFT)<6.0)run.stage='extract';
 if(run.stage==='extract'&&distance(now,FINISH)<6.0){run.stage='result';return true;}
 return false;
}
export function target(run){
 if(!run||run.stage==='loading'||run.stage==='result')return null;
 if(run.stage==='low')return {p:LOW,name:'LOW GATE'};
 if(run.stage==='bank')return {p:BANK,name:'BANK RIGHT'};
 if(run.stage==='lift')return {p:LIFT,name:'PULL UP'};
 if(run.stage==='extract')return {p:FINISH,name:'EXTRACT'};
 if(run.stage==='cross')return {p:GATE,name:'OPEN GATE'};
 return {p:VALVE,name:'DIVE VALVE'};
}
export const total=run=>run.time+run.hits*.65;
export const rating=run=>run.route==='UNDER'&&run.hits===0&&total(run)<12?'GOLD':total(run)<21?'SILVER':'BRONZE';
export function instruction(run){
 return run.hint||({
  loading:'Setting a fresh course…',dive:'Dive to the amber valve. W forward, Q down.',
  valve:'Valve in reach. Press F to open the real floodgate.',
  opening:'Opening the floodgate…',cross:'Thread the gap or ride over the rim. Shift to jet, Space to brake.',
  low:'Stay low and follow the channel to the first frame.',
  bank:'Bank hard right. A short jet burst pays off here.',
  lift:'Pull up through the violet frame. Brake if you overshoot.',
  extract:'Cut diagonally left and drop into extraction.',result:'R retries. Exit restores your sandbox.'
 })[run.stage];
}
