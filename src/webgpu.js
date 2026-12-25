import {WAVE_SIDE,makeWaveSpectrum} from './spectrum.js';

import {W,H,D,CLASSIC,ORIGIN,ATLAS,brickAtlas} from './world-size.js';
const code=`
struct View {
 size:vec4f, eye:vec4f, right:vec4f, up:vec4f, forward:vec4f,
 cursor:vec4f, settings:vec4f, extra:vec4f,
 pod:vec4f, flight:vec4f, air:vec4f, origin:vec4f, pose:vec4f
}
@group(0) @binding(0) var<uniform> v:View;
@group(0) @binding(1) var voxel:texture_3d<u32>;
@group(0) @binding(2) var spectral:texture_2d<f32>;
@group(0) @binding(3) var waveSampler:sampler;
@group(0) @binding(4) var pages:texture_3d<u32>;
@vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f {
 let vtx=array<vec2f,3>(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3));
 return vec4f(vtx[i],0,1);
}
fn material(p:vec3i)->u32 {
 let extent=vec3i(v.size.xyz);
 if(any(p<vec3i(0))||any(p>=extent)){return 0u;}
 if(p[u32(v.settings.x)]>=i32(v.settings.y)){return 0u;}
 if(v.origin.w<.5){return textureLoad(voxel,p,0).r;}
 let page=textureLoad(pages,p/16,0).r;
 if(page==0u){return 0u;}
 let u=i32(page-1u);
 return textureLoad(voxel,16*vec3i(u%16,(u/16)%16,u/256)+(p%16),0).r;
}
fn display(c:vec3f)->vec4f{return vec4f(pow(clamp(c,vec3f(0),vec3f(1)),vec3f(.9)),1);}
// Inverse FFT tile: signed displacement and two height derivatives.
fn surfaceWave(p:vec2f)->vec3f{
 let a=(textureSampleLevel(spectral,waveSampler,p/72.,0.).rgb*255.-128.)/127.;
 let q=vec2f(.8*p.x-.6*p.y,.6*p.x+.8*p.y);
 let b=(textureSampleLevel(spectral,waveSampler,q/58.+vec2f(.19,.37),0.).rgb*255.-128.)/127.;
 let grad=vec2f(.8*b.y+.6*b.z,-.6*b.y+.8*b.z);
 return vec3f(.29*a.x+.049*b.x,.245*a.y+.052*grad.x,.245*a.z+.052*grad.y);
}
fn isBank(m:u32)->bool{return m>0u&&(m<16u||m>=256u);}
fn isWater(m:u32)->bool{return m>=16u&&m<256u;}
fn waterFill(m:u32)->f32{return clamp(f32(m-16u)/239.,.004,1.);}
fn stone(m:u32)->vec3f{
 if(m==1u){return vec3f(.28,.32,.35);}
 if(m==2u){return vec3f(.87,.56,.30);}
 if(m==4u){return vec3f(.70,.37,.19);}
 if(m==6u){return vec3f(.22,.27,.32);}
 if(m==8u){return vec3f(.54,.47,.37);}
 if(m==9u){return vec3f(.63,.24,.16);}
 if(m==10u){return vec3f(.33,.65,.73);}
 if(m==11u){return vec3f(.72,.40,.23);}
 if(m==12u){return vec3f(.52,.43,.70);}
 if(m==13u){return vec3f(.47,.73,.82);}
 if(m==14u){return vec3f(.12,.17,.20);}
 if(m==15u){return vec3f(.65,.57,.41);}
 if(m==256u){return vec3f(.079,.055,.115);}
 if(m==257u){return vec3f(.85,.49,.17);}
 if(m==258u){return vec3f(.14,.31,.175);}
 if(m==259u){return vec3f(.42,.30,.22);}
 if(m==260u){return vec3f(.70,.68,.66);}
 if(m==261u){return vec3f(.63,.75,.71);}
 if(m==262u){return vec3f(.15,.38,.67);}
 if(m==7u){return vec3f(.50,.37,.25);}
 return vec3f(.14,.21,.24);
}
fn daylight(d:vec3f)->vec3f{
 let k=clamp(d.y*.95+.32,0.,1.);
 let haze=mix(vec3f(.46,.58,.52),vec3f(.10,.31,.48),k);
 let panel=pow(max(0.,dot(d,normalize(vec3f(-.42,.67,.61)))),36.);
 let fill=pow(max(0.,dot(d,normalize(vec3f(.48,.81,-.26)))),55.);
 return haze+vec3f(1.18,.84,.48)*panel+vec3f(.35,.61,.80)*fill;
}
// Broad fixed room projectors, entirely above the highest water in each set.
const rooms=array<vec3f,2>(vec3f(39.,76.,58.),vec3f(154.,56.,152.));
const aims=array<vec3f,2>(vec3f(.24,-1.,.09),vec3f(-.30,-1.,.18));
const roomsColor=array<vec3f,2>(vec3f(1.0,.69,.43),vec3f(.41,.72,1.0));
fn skyPower()->vec3f{return normalize(vec3f(-.42,.67,.61));}
fn podAxis()->vec3f{return vec3f(v.flight.x,0.,v.flight.y);}
fn podRight()->vec3f{return vec3f(-v.flight.y,0.,v.flight.x);}
fn lampAt(q:vec3f)->vec3f{
 if(v.pod.w<.5||v.flight.z<.5){return vec3f(0);}
 let origin=v.pod.xyz+podAxis()*.70+vec3f(0,.06,0);
 let d=q-origin;
 let r2=dot(d,d);
 if(r2>2100.){return vec3f(0);}
 let r=sqrt(max(r2,.01));
 let angle=dot(d/r,normalize(podAxis()+vec3f(0,-.28,0)));
 let cone=smoothstep(.72,.945,angle);
 return vec3f(.64,.88,1.)*(cone*115./(5.+r2))*exp(-r*.017);
}
fn visibility(p:vec3f,d:vec3f,length:f32)->f32{
 var t=max(.45,length*.025);
 for(var i=0;i<9;i++){
  if(t>=length-.52){break;}
  if(isBank(material(vec3i(floor(p+d*t))))){return 0.;}
  t+=max(.72,t*.42);
 }
 return 1.;
}
fn roomLight(q:vec3f,n:vec3f,volume:bool)->vec3f{
 var c=vec3f(0);
 for(var i=0;i<2;i++){
  let d=rooms[i]+v.origin.xyz-q;
  let d2=dot(d,d);
  if(d2>4400.||d.y<=0.){continue;}
  let r=sqrt(max(.01,d2));let l=d/r;
  let cone=smoothstep(.827,.969,dot(-l,normalize(aims[i])));
  let facing=select(max(0.,dot(n,l)),.60,volume);
  if(cone*facing>.025){
   c+=roomsColor[i]*(1500./(580.+d2))*cone*facing*visibility(q+n*.14,l,r);
  }
 }
 return c;
}
fn nearLights(q:vec3f,n:vec3f)->vec3f{
 var color=roomLight(q,n,false);
 let beam=lampAt(q);
 if(beam.b>.015){
  let d=v.pod.xyz+podAxis()*.70-q;let r=max(.01,length(d));let l=d/r;
  color+=beam*max(.0,dot(n,l))*visibility(q+n*.13,l,r);
 }
 return color;
}
struct PodHit { d:f32, color:vec3f }
fn podHit(origin:vec3f,dir:vec3f)->PodHit{
 var out=PodHit(1.e6,vec3f(0));
 if(v.pod.w<.5||v.pod[u32(v.settings.x)]>=v.settings.y){return out;}
 let q=origin-v.pod.xyz;
 let front=podAxis();let side=podRight();
 let flight=normalize(front*cos(v.pose.y)+vec3f(0,sin(v.pose.y),0));
 let upright=normalize(cross(side,flight));
 let right=side*cos(v.pose.x)+upright*sin(v.pose.x);
 let up=normalize(cross(right,flight));
 let near=-dot(q,dir);
 if(near<-.95||dot(q+dir*max(near,0.),q+dir*max(near,0.))>1.22){return out;}
 let o=vec3f(dot(q,right),dot(q,up),dot(q,flight));
 let r=vec3f(dot(dir,right),dot(dir,up),dot(dir,flight));
 let centers=array<vec3f,6>(vec3f(0),vec3f(0,.23,.10),vec3f(-.60,-.07,-.12),vec3f(.60,-.07,-.12),vec3f(0,.03,.735),vec3f(0,.04,-.67));
 let sizes=array<vec3f,6>(vec3f(.54,.365,.82),vec3f(.38,.29,.405),vec3f(.18,.19,.49),vec3f(.18,.19,.49),vec3f(.23,.155,.13),vec3f(.27,.17,.14));
 let colors=array<vec3f,6>(vec3f(1.,.40,.075),vec3f(.062,.28,.33),vec3f(.09,.13,.16),vec3f(.09,.13,.16),vec3f(.58,.79,.83),vec3f(.32,.11,.04));
 for(var j=0;j<6;j++){
  let scale=sizes[j];let oc=(o-centers[j])/scale;let rr=r/scale;
  let qa=dot(rr,rr);let qb=dot(oc,rr);let cc=dot(oc,oc)-1.;let h=qb*qb-qa*cc;
  if(h<0.){continue;}
  let t=(-qb-sqrt(h))/qa;
  if(t<.015||t>=out.d){continue;}
  let local=o+r*t;let nn=normalize((local-centers[j])/(scale*scale));
  let n=normalize(right*nn.x+up*nn.y+flight*nn.z);
  let sheen=pow(max(0.,dot(reflect(dir,n),skyPower())),28.);
  let hull=select(1.,.30,j==0&&abs(local.y+.08)<.055);
  var c=colors[j]*hull*(.47+.66*max(0.,dot(n,skyPower())))+daylight(reflect(dir,n))*(.15+sheen*.51);
  if(j==4&&v.flight.z>.5){c=vec3f(1.25,1.8,2.1);}
  if(j==5){c+=mix(vec3f(.85,.34,.12),vec3f(.40,1.38,2.3),v.pose.z);}
  c+=vec3f(.54,.10,.035)*v.pose.w;
  if((j==2||j==3)&&local.z<-.43){c+=vec3f(.11,.52,.56);}
  out=PodHit(t,c);
 }
 return out;
}
fn airFog(origin:vec3f,dir:vec3f,start:f32,end:f32)->vec4f{
 let span=max(0.,end-start);
 if(span<.04){return vec4f(0.,0.,0.,1.);}
 var tr=1.;var c=vec3f(0);
 let ds=span/7.;
 for(var i=0;i<7;i++){
  let p=origin+dir*(start+(f32(i)+.5)*ds);
  let ground=exp(-max(0.,p.y-5.)*.075);
  let layer=exp(-abs(p.y-14.-2.4*sin(p.x*.095+p.z*.084))*.30);
  let pulse=.66+.34*sin(p.x*.094+sin(p.z*.11)*1.4+v.extra.y*.14)*cos(p.z*.081);
  let density=v.flight.w*(ground*.0075+layer*.009*pulse);
  let beam=lampAt(p);
  var light=vec3f(.122,.21,.226)+vec3f(.11,.077,.047)*pow(max(0.,dot(dir,skyPower())),4.)
   +roomLight(p,vec3f(0),true)*.52;
  if(beam.b>.035){
   let d=v.pod.xyz+podAxis()*.70-p;let r=max(.01,length(d));
   light+=beam*visibility(p,d/r,r)*.53;
  }
  let transmit=exp(-density*ds);
  c+=tr*light*(1.-transmit);tr*=transmit;
 }
 return vec4f(c,tr);
}
fn reflectedScene(origin:vec3f,dir:vec3f)->vec3f{
 let actor=podHit(origin,dir);
 var t=.42;var last=0.;
 for(var j=0;j<22;j++){
  if(actor.d<t){return actor.color;}
  let q=origin+dir*t;
  if(any(q<vec3f(0))||any(q>=v.size.xyz)){break;}
  var m=material(vec3i(floor(q)));
  if(isBank(m)){
   var a=last;var b=t;
   for(var j2=0;j2<4;j2++){
    let mid=(a+b)*.5;
    if(isBank(material(vec3i(floor(origin+dir*mid))))){b=mid;}else{a=mid;}
   }
   let q1=origin+dir*b;
   m=material(vec3i(floor(q1)));
   let tint=stone(m)*(.72+.15*sin(q1.y*.44+q1.z*.08))+daylight(dir)*.06;
   return mix(tint,daylight(dir),1.-exp(-.006*b));
  }
  last=t;t+=select(.8,1.65,t>10.);
 }
 if(actor.d<70.){return actor.color;}
 return daylight(dir);
}
@fragment fn fs(@builtin(position) fc:vec4f)->@location(0) vec4f {
 let res=vec2f(v.size.w,v.extra.x);
 let uv=vec2f(2.*fc.x-res.x,res.y-2.*fc.y)/res.y;
 var rd=normalize(v.forward.xyz+v.settings.w*(v.right.xyz*uv.x+v.up.xyz*uv.y));
 var rayStart=v.eye.xyz;
 let sky=mix(vec3f(.033,.075,.099),daylight(rd)*.25,clamp(1.-abs(rd.y),0.,1.));
 var sd=select(vec3f(-1),vec3f(1),rd>=vec3f(0))*max(abs(rd),vec3f(.000001));
 var inv=1./sd;
 let a=-v.eye.xyz*inv;let b=(v.size.xyz-v.eye.xyz)*inv;
 let lo=min(a,b);let hi=max(a,b);
 let near=max(max(lo.x,lo.y),max(lo.z,0.));var far=min(min(hi.x,hi.y),hi.z);
 var background=sky;
 if(rd.y<-.001) {
  let g=(-.55-v.eye.y)/rd.y;
  if(g>0.) {
   let q=(v.eye.xyz+rd*g).xz;
   let matte=vec3f(.035,.054,.060)+vec3f(.012,.02,.023)*exp(-length(q-v.size.xz*.5)*.012);
   background=mix(sky,matte,exp(-g*.007));
  }
 }
 if(far<near){return display(background);}
 var t=near+.001;
 var p=vec3i(floor(v.eye.xyz+rd*t));
 var ds=vec3i(sign(sd));
 var delta=abs(inv);
 var side=(vec3f(p)+max(sign(sd),vec3f(0))-v.eye.xyz)*inv;
 var n=vec3f(0,1,0);
 if(near>0.) {
  if(lo.x>=lo.y&&lo.x>=lo.z){n=vec3f(-f32(ds.x),0,0);}
  else if(lo.y>=lo.z){n=vec3f(0,-f32(ds.y),0);}
  else{n=vec3f(0,0,-f32(ds.z));}
 }
 var c=vec3f(0);var tr=vec3f(1);var refracted=false;var wetDepth=0.;
 var airDone=v.air.x>.5;var actor=podHit(rayStart,rd);

 for(var j=0;j<3072;j++){
   if(t>far||max(tr.r,max(tr.g,tr.b))<.014){break;}
   if(v.origin.w>.5&&all(p>=vec3i(0))&&all(p<vec3i(v.size.xyz))){
    let block=p/16;
    let aboveWater=block.y>0&&textureLoad(pages,block-vec3i(0,1,0),0).r!=0u;
    if(textureLoad(pages,block,0).r==0u&&!aboveWater){
     let edge=(vec3f(block)*16.+max(sign(sd),vec3f(0))*16.-rayStart)*inv;
     let at=min(edge.x,min(edge.y,edge.z));
     if(actor.d>at&&at>t+.0002){
      t=at+.0015;
      p=vec3i(floor(rayStart+rd*t));
      side=(vec3f(p)+max(sign(sd),vec3f(0))-rayStart)*inv;
      if(edge.x<=edge.y&&edge.x<=edge.z){n=vec3f(-f32(ds.x),0,0);}
      else if(edge.y<=edge.z){n=vec3f(0,-f32(ds.y),0);}
      else{n=vec3f(0,0,-f32(ds.z));}
      continue;
     }
    }
   }
   let m=material(p);
   let boundary=min(side.x,min(side.y,side.z));
   let actorHere=actor.d>=t-.005&&actor.d<=min(boundary,far)&&!isBank(m);
   let nextT=select(boundary,actor.d,actorHere);
   var below=0u;
   if(m==0u&&v.extra.z>.0&&p.y>0&&rd.y<.30){below=material(p-vec3i(0,1,0));}
   if(m!=0u||(isWater(below)&&below>=215u)) {
     let salt=fract(sin(dot(vec3f(p),vec3f(41.73,91.07,12.13)))*43758.5453);
     let hit=rayStart+rd*t;
     if(isWater(m)||(isWater(below)&&below>=215u)) {
       let raised=m==0u;
       let base=p-vec3i(0,select(0,1,raised),0);
       let surface=raised||material(p+vec3i(0,1,0))==0u;
       let fill=waterFill(select(m,below,raised));
       let coverage=smoothstep(.025,.48,fill);
       let still=f32(base.y)+fill;
       var wave=vec3f(0);var top=still;
       if(surface&&v.extra.z>.0){
        let ydir=select(-max(abs(rd.y),.001),max(abs(rd.y),.001),rd.y>=0.);
        var wt=clamp((still-rayStart.y)/ydir,t,nextT);
        for(var k=0;k<2;k++){
         let xz=(rayStart+rd*wt).xz;
         let uvCell=clamp(xz-vec2f(base.xz),vec2f(0),vec2f(1));
         let damp=min(min(select(1.,uvCell.x,isBank(material(base-vec3i(1,0,0)))),
                          select(1.,1.-uvCell.x,isBank(material(base+vec3i(1,0,0))))),
                      min(select(1.,uvCell.y,isBank(material(base-vec3i(0,0,1)))),
                          select(1.,1.-uvCell.y,isBank(material(base+vec3i(0,0,1))))));
         let footprint=max(.001,wt*v.settings.w/res.y);
         wave=surfaceWave(xz)*smoothstep(0.,.86,damp)*coverage;
         wave=vec3f(wave.x,wave.yz*(1.-.75*smoothstep(.14,.58,footprint)));
         wave.x=max(wave.x,-fill+.005);
         // A low fill cannot leak a detached crest into the next empty cell.
         if(fill<.83){wave.x=min(wave.x,1.-fill);}
         top=still+wave.x;
         wt=clamp((top-rayStart.y)/ydir,t,nextT);
        }
       }
       var enter=t;var leave=nextT;
       if(rd.y<-.0001){enter=max(t,(top-rayStart.y)/rd.y);}
       else if(rd.y>.0001){leave=min(nextT,(top-rayStart.y)/rd.y);}
       else if(hit.y>top){leave=t;}
       if(leave>enter){
        if(!airDone){
         let haze=airFog(rayStart,rd,near,enter);
         c+=tr*haze.rgb;tr*=haze.a;airDone=true;
        }
        let surfN=normalize(vec3f(-wave.y,1.,-wave.z));
        let through=rayStart+rd*enter;
        let atTop=surface&&rd.y<-.04&&abs(through.y-top)<.055;
        if(atTop&&!refracted&&v.extra.z>.0&&coverage>.1){
          let f=.038+.962*pow(1.-clamp(dot(-rd,surfN),0.,1.),4.1);
          let refl=reflect(rd,surfN);
          let foam=smoothstep(.15,.28,wave.x)*smoothstep(.17,.32,length(wave.yz))*.20;
          let fres=clamp(f+.12*foam,0.,.94);
          let lampVector=v.pod.xyz-through;
          let lampLength=max(.01,length(lampVector));
          let glint=pow(max(0.,dot(refl,lampVector/lampLength)),44.)*select(0.,1.,v.pod.w>.5&&v.flight.z>.5);
          let mirror=reflectedScene(through+surfN*.13,refl)+vec3f(.20,.46,.61)*glint;

          // Soft highlight from the room projectors, not a per-cell ripple tint.
          var gloss=vec3f(0);
          for(var i=0;i<2;i++){
           let d=rooms[i]+v.origin.xyz-through;let r=max(.01,length(d));let l=d/r;
           let cone=smoothstep(.827,.969,dot(-l,normalize(aims[i])));
           let lobe=pow(max(0.,dot(refl,l)),15.);
           if(cone*lobe>.012&&r<66.){
            gloss+=roomsColor[i]*(500./(580.+r*r))*cone*lobe*visibility(through+surfN*.16,l,r);
           }
          }
          c+=tr*coverage*(mirror*fres+gloss+vec3f(.64,.85,.77)*foam*.65);
          tr*=1.-coverage*(fres+foam*.18);
          rd=normalize(mix(rd,refract(rd,surfN,1./1.333),.88*coverage));
          rayStart=through+rd*.008;
          sd=select(vec3f(-1),vec3f(1),rd>=vec3f(0))*max(abs(rd),vec3f(.000001));
          inv=1./sd; ds=vec3i(sign(sd));delta=abs(inv);
          let bounds=max(-rayStart*inv,(v.size.xyz-rayStart)*inv);
          far=min(bounds.x,min(bounds.y,bounds.z));
          p=vec3i(floor(rayStart));side=(vec3f(p)+max(sign(sd),vec3f(0))-rayStart)*inv;
          t=0.;refracted=true;actor=podHit(rayStart,rd);continue;
        }
        let depth=leave-enter;
        let extinction=select(vec3f(.128),vec3f(.235,.067,.047),v.extra.z>.0)*v.flight.w;
        let transmission=exp(-depth*extinction);
        let point=rayStart+rd*((enter+leave)*.5);
        let beam=lampAt(point)*exp(-length(point-v.pod.xyz)*.045);
        let scatter=mix(vec3f(.012,.068,.099),vec3f(.038,.233,.273),exp(-wetDepth*.15))+beam*.34;
        c+=tr*scatter*(1.-transmission);tr*=transmission;wetDepth+=depth;
       }
     } else if(m==10u||m==257u){
       let amber=m==257u;
       let sheen=.023+.064*pow(1.-clamp(abs(dot(n,rd)),0.,1.),3.);
       c+=tr*select(vec3f(.40,.69,.75),vec3f(.81,.52,.21),amber)*sheen;
       tr*=exp(-max(.004,nextT-t)*select(vec3f(.16,.048,.027),vec3f(.027,.086,.24),amber));
     } else {
       var tint=stone(m);
       tint*=((.45+.65*max(dot(n,normalize(vec3f(-.4,1.,.48))),0.))*
           (.93+.07*sin(f32(p.y)*.65+f32(p.x)*.082+f32(p.z)*.048))*(.94+.12*salt));
       if(m==260u){
        let drift=hit.y*.33+hit.x*.18+sin(hit.z*.105+sin(hit.x*.071))*.8;
        tint*=1.-.22*pow(.5+.5*sin(drift*4.3),9.);
       }
       let ax=u32(v.settings.x);
       if(p[ax]==i32(v.settings.y)-1&&n[ax]>.5){tint=mix(tint,vec3f(.66,.81,.75),.17);}
       if(v.cursor.x>=0.&&distance(vec3f(p)+.5,v.cursor.xyz)<=v.settings.z+.5){tint=mix(tint,vec3f(.78,1.,.66),.55);}
       let sideLit=vec3f(.073,.15,.19)*max(0.,dot(n,normalize(vec3f(.75,.32,-.57))));
       tint+=stone(m)*(sideLit+nearLights(hit,n));
       if(m==11u||m==12u||m==13u||m==256u||m==260u||m==262u){
        let polish=pow(max(0.,dot(reflect(rd,n),skyPower())),select(18.,31.,m==11u));
        tint+=daylight(reflect(rd,n))*polish*select(.24,.37,m==11u);
       }
       if(!airDone){let haze=airFog(rayStart,rd,near,t);c+=tr*haze.rgb;tr*=haze.a;airDone=true;}
       c+=tint*tr;tr=vec3f(0);break;
     }
   }
   if(actorHere){
    if(!airDone){let haze=airFog(rayStart,rd,near,actor.d);c+=tr*haze.rgb;tr*=haze.a;}
    return display(c+tr*actor.color);
   }
   if(side.x<side.y&&side.x<side.z){t=side.x;side.x+=delta.x;p.x+=ds.x;n=vec3f(-f32(ds.x),0,0);}
   else if(side.y<side.z){t=side.y;side.y+=delta.y;p.y+=ds.y;n=vec3f(0,-f32(ds.y),0);}
   else{t=side.z;side.z+=delta.z;p.z+=ds.z;n=vec3f(0,0,-f32(ds.z));}
 }
 if(!airDone&&wetDepth==0.){let haze=airFog(rayStart,rd,near,far);c+=tr*haze.rgb;tr*=haze.a;}
 return display(c+background*tr);
}`;
export async function makeGpuRenderer(canvas,onLoss){
 if(!navigator.gpu)throw new Error('WebGPU unavailable');
 const adapter=await navigator.gpu.requestAdapter();
 if(!adapter)throw new Error('WebGPU adapter unavailable');
 const device=await adapter.requestDevice();
 device.lost.then(info=>onLoss(info.message||'WebGPU device lost. Reload with ?gpu=off to use WebGL 2.'));
 const fmt=navigator.gpu.getPreferredCanvasFormat();
 const module=device.createShaderModule({code});
 const compilation=await module.getCompilationInfo();
 const issues=compilation.messages.filter(m=>m.type==='error');
 if(issues.length)throw new Error(issues.map(m=>m.message).join('; '));
 const pipeline=await device.createRenderPipelineAsync({layout:'auto',
   vertex:{module,entryPoint:'vs'},fragment:{module,entryPoint:'fs',targets:[{format:fmt}]}});
 const context=canvas.getContext('webgpu');
 if(!context)throw new Error('WebGPU canvas unavailable');
 context.configure({device,format:fmt,alphaMode:'opaque'});
 const layout=brickAtlas();
 const tex=device.createTexture({dimension:'3d',size:CLASSIC?[W,H,D]:ATLAS,format:CLASSIC?'r8uint':'r16uint',
   usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});
 const pageTex=device.createTexture({dimension:'3d',size:CLASSIC?[1,1,1]:layout.dims,format:'r32uint',
   usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});
 const field=makeWaveSpectrum(),wave=device.createTexture({size:[WAVE_SIDE,WAVE_SIDE],format:'rgba8unorm',
   usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});
 const sampler=device.createSampler({magFilter:'linear',minFilter:'linear',addressModeU:'repeat',addressModeV:'repeat'});
 const uniform=device.createBuffer({size:208,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
 const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[
   {binding:0,resource:{buffer:uniform}},{binding:1,resource:tex.createView({dimension:'3d'})},
   {binding:2,resource:wave.createView()},{binding:3,resource:sampler},{binding:4,resource:pageTex.createView({dimension:"3d"})}]});
 const values=new Float32Array(52);
 let pending=null,busy=false,lastWave=-1;
 return {upload(a){pending=a;},uploadBricks(packets,reset){
  const changed=layout.change(packets,reset,(origin,bytes)=>device.queue.writeTexture({texture:tex,origin},bytes,{bytesPerRow:32,rowsPerImage:16},[16,16,16]));
  if(changed)device.queue.writeTexture({texture:pageTex},layout.pages,{bytesPerRow:layout.dims[0]*4,rowsPerImage:layout.dims[1]},layout.dims);
 },
 draw(cam,axis,slice,cursor,brush,time,optics=true,scene={}){
  if(busy)return false;
  if(optics&&(lastWave<0||Math.abs(time-lastWave)>=1/30)){
   device.queue.writeTexture({texture:wave},field.sample(time),{bytesPerRow:4*WAVE_SIDE},[WAVE_SIDE,WAVE_SIDE]);
   lastWave=time;
  }
  if(pending){
   device.queue.writeTexture({texture:tex},pending,{bytesPerRow:W,rowsPerImage:H},[W,H,D]);
   pending=null;
  }
  const r=canvas.getBoundingClientRect(),f=Math.min(devicePixelRatio,1.25,900/r.width);
  const w=Math.max(1,Math.round(r.width*f)),h=Math.max(1,Math.round(r.height*f));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  values.set([W,H,D,w]);values.set(cam.eye,4);values.set(cam.right,8);values.set(cam.up,12);values.set(cam.forward,16);
  values.set(cursor?cursor.map(q=>q+.5):[-1,-1,-1],20);values.set([axis,slice,brush,cam.zoom],24);values.set([h,time,optics?1:0],28);
  const pod=scene.pod;
  values.set(pod?[...pod.pos,1]:[0,0,0,0],32);
  values.set([pod?.heading[0]??0,pod?.heading[1]??-1,scene.lamp?1:0,scene.fog??1.65],36);
  values[40]=scene.submerged?1:0;
  values.set([...ORIGIN,CLASSIC?0:1],44);
  values.set([pod?.roll??0,pod?.pitch??0,pod?.boosting?1:0,pod?.hit??0],48);
  device.queue.writeBuffer(uniform,0,values);
  const cmd=device.createCommandEncoder();
  const pass=cmd.beginRenderPass({colorAttachments:[{view:context.getCurrentTexture().createView(),
    clearValue:[0,0,0,1],loadOp:'clear',storeOp:'store'}]});
  pass.setPipeline(pipeline);pass.setBindGroup(0,bind);pass.draw(3);pass.end();
  busy=true;device.queue.submit([cmd.finish()]);
  device.queue.onSubmittedWorkDone().then(()=>{busy=false;},()=>{busy=false;});
  return true;
 }};
}
