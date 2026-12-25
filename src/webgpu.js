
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
@fragment fn fs(@builtin(position) fc:vec4f)->@location(0) vec4f {
 let res=vec2f(v.size.w,v.extra.x);
 let uv=vec2f(2.*fc.x-res.x,res.y-2.*fc.y)/res.y;
 let rd=normalize(v.forward.xyz+v.settings.w*(v.right.xyz*uv.x+v.up.xyz*uv.y));
 let sky=mix(vec3f(.045,.072,.092),vec3f(.013,.020,.031),clamp(uv.y*.5+.53,0.,1.));
 let sd=select(vec3f(-1),vec3f(1),rd>=vec3f(0))*max(abs(rd),vec3f(.000001));
 let inv=1./sd;
 let a=-v.eye.xyz*inv;let b=(v.size.xyz-v.eye.xyz)*inv;
 let lo=min(a,b);let hi=max(a,b);
 let near=max(max(lo.x,lo.y),max(lo.z,0.));let far=min(min(hi.x,hi.y),hi.z);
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
 let ds=vec3i(sign(sd));
 let delta=abs(inv);
 var side=(vec3f(p)+max(sign(sd),vec3f(0))-v.eye.xyz)*inv;
 var n=vec3f(0,1,0);
 if(near>0.) {
  if(lo.x>=lo.y&&lo.x>=lo.z){n=vec3f(-f32(ds.x),0,0);}
  else if(lo.y>=lo.z){n=vec3f(0,-f32(ds.y),0);}
  else{n=vec3f(0,0,-f32(ds.z));}
 }
 var c=vec3f(0);var tr=1.;
 for(var j=0;j<240;j++){
   if(t>far||tr<.015){break;}
   let m=material(p);
   let nextT=min(side.x,min(side.y,side.z));
   if(m!=0u) {
     let salt=fract(sin(dot(vec3f(p),vec3f(41.73,91.07,12.13)))*43758.5453);
     let hit=v.eye.xyz+rd*t;
     if(m==3u) {
       let top=select(0.,1.,material(p+vec3i(0,1,0))!=3u);
       let ripple=max(sin((hit.x+hit.z)*.79+v.extra.y*3.+salt*2.)*.05,0.);
       let water=mix(vec3f(.02,.33,.44),vec3f(.25,.85,.83),top*.50+ripple*3.);
       let alpha=1.-exp(-max(nextT-t,.08)*.24-top*.13);
       c+=water*tr*alpha;tr*=1.-alpha;
     } else {
       var tint=vec3f(.18,.24,.26);
       if(m==1u){tint=vec3f(.29,.34,.34);}
       else if(m==2u){tint=vec3f(.91,.59,.27);}
       else if(m==4u){tint=vec3f(.66,.36,.16);}
       tint*=((.45+.65*max(dot(n,normalize(vec3f(-.4,1.,.48))),0.))*
           (.8+.2*sin(f32(p.y)*1.29+f32(p.x)*.11+f32(p.z)*.07))*(.84+.31*salt));
       let ax=u32(v.settings.x);
       if(p[ax]==i32(v.settings.y)-1&&n[ax]>.5){tint=mix(tint,vec3f(.66,.81,.75),.17);}
       if(v.cursor.x>=0.&&distance(vec3f(p)+.5,v.cursor.xyz)<=v.settings.z+.5){tint=mix(tint,vec3f(.78,1.,.66),.55);}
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
 return {upload(a){device.queue.writeTexture({texture:tex},a,{bytesPerRow:W,rowsPerImage:H},[W,H,D]);},
 draw(cam,axis,slice,cursor,brush,time){
  const r=canvas.getBoundingClientRect(),f=Math.min(devicePixelRatio,1.25,900/r.width);
  const w=Math.max(1,Math.round(r.width*f)),h=Math.max(1,Math.round(r.height*f));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  values.set([W,H,D,w]);values.set(cam.eye,4);values.set(cam.right,8);values.set(cam.up,12);values.set(cam.forward,16);
  values.set(cursor?cursor.map(q=>q+.5):[-1,-1,-1],20);values.set([axis,slice,brush,cam.zoom],24);values.set([h,time],28);
  device.queue.writeBuffer(uniform,0,values);
  const cmd=device.createCommandEncoder();
  const pass=cmd.beginRenderPass({colorAttachments:[{view:context.getCurrentTexture().createView(),
    clearValue:[0,0,0,1],loadOp:'clear',storeOp:'store'}]});
  pass.setPipeline(pipeline);pass.setBindGroup(0,bind);pass.draw(3);pass.end();device.queue.submit([cmd.finish()]);
 }};
}
