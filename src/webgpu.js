import {WAVE_SIDE,makeWaveSpectrum} from './spectrum.js';

import {W,H,D} from './sim.js';
const code=`
struct View {
 size:vec4f, eye:vec4f, right:vec4f, up:vec4f, forward:vec4f,
 cursor:vec4f, settings:vec4f, extra:vec4f
}
@group(0) @binding(0) var<uniform> v:View;
@group(0) @binding(1) var voxel:texture_3d<u32>;
@group(0) @binding(2) var spectral:texture_2d<f32>;
@group(0) @binding(3) var waveSampler:sampler;
@vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f {
 let vtx=array<vec2f,3>(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3));
 return vec4f(vtx[i],0,1);
}
fn material(p:vec3i)->u32 {
 let extent=vec3i(v.size.xyz);
 if(any(p<vec3i(0))||any(p>=extent)){return 0u;}
 if(p[u32(v.settings.x)]>=i32(v.settings.y)){return 0u;}
 return textureLoad(voxel,p,0).r;
}
fn display(c:vec3f)->vec4f{return vec4f(pow(clamp(c,vec3f(0),vec3f(1)),vec3f(.9)),1);}
// Inverse FFT tile: signed displacement and two height derivatives.
fn surfaceWave(p:vec2f)->vec3f{
 let t=textureSampleLevel(spectral,waveSampler,p/72.,0.).rgb;
 return (t*255.-128.)/127.*vec3f(.84,.42,.42);
}
fn isBank(m:u32)->bool{return m>0u&&m<16u;}
fn waterFill(m:u32)->f32{return clamp(f32(m-16u)/239.,.004,1.);}
fn stone(m:u32)->vec3f{
 if(m==1u){return vec3f(.28,.32,.35);}
 if(m==2u){return vec3f(.87,.56,.30);}
 if(m==4u){return vec3f(.70,.37,.19);}
 if(m==6u){return vec3f(.22,.27,.32);}
 if(m==7u){return vec3f(.50,.37,.25);}
 return vec3f(.14,.21,.24);
}
fn daylight(d:vec3f)->vec3f{
 let k=clamp(d.y*.95+.32,0.,1.);
 let haze=mix(vec3f(.46,.58,.52),vec3f(.10,.31,.48),k);
 let light=normalize(vec3f(-.42,.67,.61));
 let glint=pow(max(0.,dot(d,light)),110.);
 let bands=smoothstep(.28,.80,sin(d.x*8.+d.y*23.)*.55+sin(d.z*17.-d.y*14.)*.45);
 return haze+vec3f(.23,.25,.20)*bands*(1.-k)+glint*vec3f(1.4,1.09,.72);
}
fn reflectedScene(origin:vec3f,dir:vec3f)->vec3f{
 var t=.42;var last=0.;
 for(var j=0;j<22;j++){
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
   let tint=stone(m)*(.66+.21*sin(q1.y*1.3+q1.z*.07));
   return mix(tint,daylight(dir),1.-exp(-.006*b));
  }
  last=t;t+=select(.8,1.65,t>10.);
 }
 return daylight(dir);
}
@fragment fn fs(@builtin(position) fc:vec4f)->@location(0) vec4f {
 let res=vec2f(v.size.w,v.extra.x);
 let uv=vec2f(2.*fc.x-res.x,res.y-2.*fc.y)/res.y;
 var rd=normalize(v.forward.xyz+v.settings.w*(v.right.xyz*uv.x+v.up.xyz*uv.y));
 var rayStart=v.eye.xyz;
 let sky=mix(vec3f(.045,.072,.092),vec3f(.013,.020,.031),clamp(uv.y*.5+.53,0.,1.));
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
   let edge=abs(fract(q/8.-.5)-.5);
   let line=1.-smoothstep(.004,.025,min(edge.x,edge.y));
   background=mix(sky,vec3f(.028,.048,.057)+line*vec3f(.025,.045,.05),exp(-g*.007));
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
 for(var j=0;j<560;j++){
   if(t>far||max(tr.r,max(tr.g,tr.b))<.014){break;}
   let m=material(p);
   let nextT=min(side.x,min(side.y,side.z));
   var below=0u;
   if(m==0u&&v.extra.z>.0&&p.y>0&&rd.y<.30){below=material(p-vec3i(0,1,0));}
   if(m!=0u||below>=215u) {
     let salt=fract(sin(dot(vec3f(p),vec3f(41.73,91.07,12.13)))*43758.5453);
     let hit=rayStart+rd*t;
     if(m>=16u||below>=215u) {
       let raised=m==0u;
       let base=p-vec3i(0,select(0,1,raised),0);
       let surface=raised||material(p+vec3i(0,1,0))==0u;
       let bank=isBank(material(base+vec3i(1,0,0)))||isBank(material(base+vec3i(-1,0,0)))||
         isBank(material(base+vec3i(0,0,1)))||isBank(material(base+vec3i(0,0,-1)));
       let fill=waterFill(select(m,below,raised));
       let coverage=smoothstep(.025,.48,fill);
       let still=f32(base.y)+fill;
       var wave=vec3f(0);var top=still;
       if(surface&&v.extra.z>.0){
        let ydir=select(-max(abs(rd.y),.001),max(abs(rd.y),.001),rd.y>=0.);
        var wt=clamp((still-rayStart.y)/ydir,t,nextT);
        for(var k=0;k<2;k++){
         let xz=(rayStart+rd*wt).xz;
         wave=surfaceWave(xz)*select(1.,.15,bank)*coverage;
         wave.x=max(wave.x,-fill+.005);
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
        let surfN=normalize(vec3f(-wave.y,1.,-wave.z));
        let through=rayStart+rd*enter;
        let atTop=surface&&rd.y<-.04&&abs(through.y-top)<.055;
        if(atTop&&!refracted&&v.extra.z>.0&&coverage>.1){
          let f=.0204+.9796*pow(1.-clamp(dot(-rd,surfN),0.,1.),5.);
          let refl=reflect(rd,surfN);
          let foam=smoothstep(.20,.55,wave.x)*smoothstep(.11,.34,length(wave.yz))*.36;
          let fres=clamp(f+.12*foam,0.,.94);
          let mirror=reflectedScene(through+surfN*.13,refl);
          c+=tr*coverage*(mirror*fres+vec3f(.64,.85,.77)*foam*.65);
          tr*=1.-coverage*(fres+foam*.18);
          rd=normalize(mix(rd,refract(rd,surfN,1./1.333),.88*coverage));
          rayStart=through+rd*.008;
          sd=select(vec3f(-1),vec3f(1),rd>=vec3f(0))*max(abs(rd),vec3f(.000001));
          inv=1./sd; ds=vec3i(sign(sd));delta=abs(inv);
          let bounds=max(-rayStart*inv,(v.size.xyz-rayStart)*inv);
          far=min(bounds.x,min(bounds.y,bounds.z));
          p=vec3i(floor(rayStart));side=(vec3f(p)+max(sign(sd),vec3f(0))-rayStart)*inv;
          t=0.;refracted=true;continue;
        }
        let depth=leave-enter;
        let extinction=select(vec3f(.128),vec3f(.30,.090,.059),v.extra.z>.0);
        let transmission=exp(-depth*extinction);
        let shafts=.79+.21*exp(-wetDepth*.22)*sin(hit.x*.41+hit.z*.31+v.extra.y*.74);
        let scatter=mix(vec3f(.015,.14,.18),vec3f(.048,.41,.40),exp(-wetDepth*.13))*shafts;
        c+=tr*scatter*(1.-transmission);tr*=transmission;wetDepth+=depth;
       }
     } else {
       var tint=stone(m);
       tint*=((.45+.65*max(dot(n,normalize(vec3f(-.4,1.,.48))),0.))*
           (.8+.2*sin(f32(p.y)*1.29+f32(p.x)*.11+f32(p.z)*.07))*(.84+.31*salt));
       let ax=u32(v.settings.x);
       if(p[ax]==i32(v.settings.y)-1&&n[ax]>.5){tint=mix(tint,vec3f(.66,.81,.75),.17);}
       if(v.cursor.x>=0.&&distance(vec3f(p)+.5,v.cursor.xyz)<=v.settings.z+.5){tint=mix(tint,vec3f(.78,1.,.66),.55);}
       if(wetDepth>0.&&v.extra.z>.0){
        let u=hit.xz*.44;
        let q=u+vec2f(sin(u.y*.62+v.extra.y*.29),cos(u.x*.71-v.extra.y*.31))*.71;
        let p0=sin(q.x*1.84+q.y*1.31+v.extra.y*.52)+.39*sin(q.y*2.33-v.extra.y*.48);
        let p1=cos(q.y*2.17-q.x*.81-v.extra.y*.64)+.32*cos(q.x*2.74+v.extra.y*.56);
        let caustic=pow(max(0.,1.-abs(p0*p1)),7.)*exp(-wetDepth*.085);
        tint+=vec3f(.045,.14,.105)*caustic;
       }
       c+=tint*tr;tr=vec3f(0);break;
     }
   }
   if(side.x<side.y&&side.x<side.z){t=side.x;side.x+=delta.x;p.x+=ds.x;n=vec3f(-f32(ds.x),0,0);}
   else if(side.y<side.z){t=side.y;side.y+=delta.y;p.y+=ds.y;n=vec3f(0,-f32(ds.y),0);}
   else{t=side.z;side.z+=delta.z;p.z+=ds.z;n=vec3f(0,0,-f32(ds.z));}
 }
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
 const tex=device.createTexture({dimension:'3d',size:[W,H,D],format:'r8uint',
   usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});
 const field=makeWaveSpectrum(),wave=device.createTexture({size:[WAVE_SIDE,WAVE_SIDE],format:'rgba8unorm',
   usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});
 const sampler=device.createSampler({magFilter:'linear',minFilter:'linear',addressModeU:'repeat',addressModeV:'repeat'});
 const uniform=device.createBuffer({size:128,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
 const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[
   {binding:0,resource:{buffer:uniform}},{binding:1,resource:tex.createView({dimension:'3d'})},
   {binding:2,resource:wave.createView()},{binding:3,resource:sampler}]});
 const values=new Float32Array(32);
 let pending=null,busy=false,lastWave=-1;
 return {upload(a){pending=a;},
 draw(cam,axis,slice,cursor,brush,time,optics=true){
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
