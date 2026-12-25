
import {W,H,D} from './sim.js';
const code=`
struct View {
 size:vec4f, eye:vec4f, right:vec4f, up:vec4f, forward:vec4f,
 cursor:vec4f, settings:vec4f, extra:vec4f
}
@group(0) @binding(0) var<uniform> v:View;
@group(0) @binding(1) var voxel:texture_3d<u32>;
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
// Mimir's shoreline envelope, wave-normal and dispersive glint roles are
// adapted to local voxel banks. This finite spectrum has no FFT dependency.
fn surfaceWave(p:vec2f,t:f32)->vec3f{
 var s=vec3f(0);
 for(var i=0;i<6;i++){
  let k=f32(i);
  let dir=vec2f(cos(.43+k*2.39996),sin(.43+k*2.39996));
  let freq=.36*pow(1.42,k);
  let amp=.060*pow(.65,k);
  let phase=dot(p,dir)*freq-t*sqrt(freq)*1.75+k*k*.64;
  s+=vec3f(amp*sin(phase),amp*freq*cos(phase)*dir);
 }
 return s;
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
 var c=vec3f(0);var tr=1.;var refracted=false;
 for(var j=0;j<448;j++){
   if(t>far||tr<.015){break;}
   let m=material(p);
   let nextT=min(side.x,min(side.y,side.z));
   if(m!=0u) {
     let salt=fract(sin(dot(vec3f(p),vec3f(41.73,91.07,12.13)))*43758.5453);
     let hit=rayStart+rd*t;
     if(m>=16u) {
       let over=material(p+vec3i(0,1,0));
       let surface=over==0u;
       let bank=isBank(material(p+vec3i(1,0,0)))||isBank(material(p+vec3i(-1,0,0)))||
         isBank(material(p+vec3i(0,0,1)))||isBank(material(p+vec3i(0,0,-1)));
       let calmBank=select(1.,.16,bank);
       let fill=waterFill(m);
       let planeT=select(t,(f32(p.y)+fill-rayStart.y)/select(.0001,rd.y,abs(rd.y)>.0001),abs(rd.y)>.0001);
       let wavePoint=(rayStart+rd*clamp(planeT,t,nextT)).xz;
       let coverage=smoothstep(.035,.27,fill);
       let wave=surfaceWave(wavePoint,v.extra.y)*calmBank*v.extra.z*coverage;
       let top=f32(p.y)+select(fill,clamp(fill-.03+wave.x,.005,.998),surface);
       var enter=t;var leave=nextT;
       if(rd.y<-.0001){enter=max(t,(top-rayStart.y)/rd.y);}
       else if(rd.y>.0001){leave=min(nextT,(top-rayStart.y)/rd.y);}
       else if(hit.y>top){leave=t;}
       if(leave>enter){
        let surfN=normalize(vec3f(-wave.y,1.,-wave.z));
        let through=rayStart+rd*enter;
        let atTop=surface&&rd.y<-.04&&abs(through.y-top)<.055;
        if(atTop&&!refracted&&v.extra.z>.0&&coverage>.1){
          let fres=pow(1.-clamp(dot(-rd,surfN),0.,1.),4.);
          let refl=reflect(rd,surfN);
          let sheen=pow(max(0.,dot(refl,normalize(vec3f(-.28,.79,.55)))),30.);
          let foam=smoothstep(.036,.088,wave.x)*smoothstep(.035,.115,length(wave.yz))*.30;
          let skyTint=mix(vec3f(.060,.20,.27),vec3f(.44,.78,.80),clamp(refl.y*.6+.38,0.,1.));
          c+=tr*coverage*(skyTint*(.050+fres*.35)+vec3f(.93,.70,.37)*sheen*.62+vec3f(.63,.91,.86)*foam*.76);
          tr*=1.-coverage*(.08+fres*.32+foam*.12);
          rd=normalize(mix(rd,refract(rd,surfN,1./1.333),.55*coverage));
          rayStart=through+rd*.008;
          sd=select(vec3f(-1),vec3f(1),rd>=vec3f(0))*max(abs(rd),vec3f(.000001));
          inv=1./sd; ds=vec3i(sign(sd));delta=abs(inv);
          let bounds=max(-rayStart*inv,(v.size.xyz-rayStart)*inv);
          far=min(bounds.x,min(bounds.y,bounds.z));
          p=vec3i(floor(rayStart));side=(vec3f(p)+max(sign(sd),vec3f(0))-rayStart)*inv;
          t=0.;refracted=true;continue;
        }
        let alpha=1.-exp(-(leave-enter)*.124);
        let depthTint=mix(vec3f(.018,.24,.32),vec3f(.12,.56,.54),clamp(fill*.55,0.,1.));
        c+=tr*depthTint*alpha;tr*=1.-alpha;
       }
     } else {
       var tint=stone(m);
       tint*=((.45+.65*max(dot(n,normalize(vec3f(-.4,1.,.48))),0.))*
           (.8+.2*sin(f32(p.y)*1.29+f32(p.x)*.11+f32(p.z)*.07))*(.84+.31*salt));
       let ax=u32(v.settings.x);
       if(p[ax]==i32(v.settings.y)-1&&n[ax]>.5){tint=mix(tint,vec3f(.66,.81,.75),.17);}
       if(v.cursor.x>=0.&&distance(vec3f(p)+.5,v.cursor.xyz)<=v.settings.z+.5){tint=mix(tint,vec3f(.78,1.,.66),.55);}
       if(refracted&&v.extra.z>.0){
        let u=hit.xz*.44;
        let q=u+vec2f(sin(u.y*.62+v.extra.y*.29),cos(u.x*.71-v.extra.y*.31))*.71;
        let p0=sin(q.x*1.84+q.y*1.31+v.extra.y*.52)+.39*sin(q.y*2.33-v.extra.y*.48);
        let p1=cos(q.y*2.17-q.x*.81-v.extra.y*.64)+.32*cos(q.x*2.74+v.extra.y*.56);
        let caustic=pow(max(0.,1.-abs(p0*p1)),7.)*exp(-t*.065);
        tint*=vec3f(.78,.94,.95);
        tint+=vec3f(.045,.14,.105)*caustic;
       }
       c+=tint*tr;tr=0.;break;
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
 const uniform=device.createBuffer({size:128,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
 const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[
   {binding:0,resource:{buffer:uniform}},{binding:1,resource:tex.createView({dimension:'3d'})}]});
 const values=new Float32Array(32);
 let pending=null,busy=false;
 return {upload(a){pending=a;},
 draw(cam,axis,slice,cursor,brush,time,optics=true){
  if(busy)return false;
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
