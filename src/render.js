
import {W,H,D,CLASSIC,ATLAS,brickAtlas,cellAt,ORIGIN} from './world-size.js';
const AIR=0;
const vsrc=`#version 300 es
const vec2 pts[3]=vec2[3](vec2(-1,-1),vec2(3,-1),vec2(-1,3));
void main(){gl_Position=vec4(pts[gl_VertexID],0,1);}`;
const fsrc=`#version 300 es
precision highp float;
precision highp int;
precision highp usampler3D;
out vec4 outColor;
uniform usampler3D Vox,Pages;
uniform vec4 Origin;
uniform vec2 Res;
uniform vec3 Eye,Right,Up,Forward,Cursor;
uniform vec3 Size;
uniform int Axis,Slice;
uniform float Brush,Time,Zoom,Optics;
uniform vec4 Pod,Flight,Pose;
float noise(ivec3 p){return fract(sin(dot(vec3(p),vec3(41.73,91.07,12.13)))*43758.5453);}
bool inside(ivec3 p){
 if(any(lessThan(p,ivec3(0)))||any(greaterThanEqual(vec3(p),Size)))return false;
 return Axis==0?p.x<Slice:Axis==1?p.y<Slice:p.z<Slice;
}
uint material(ivec3 p){
 if(!inside(p))return 0u;
 if(Origin.w<.5)return texelFetch(Vox,p,0).r;
 uint page=texelFetch(Pages,p/16,0).r;
 if(page==0u)return 0u;
 int q=int(page-1u);
 return texelFetch(Vox,16*ivec3(q%16,(q/16)%16,q/256)+(p%16),0).r;
}
vec3 roomLight(vec3 p,vec3 n,bool volume){
 const vec3 rooms[2]=vec3[2](vec3(39,76,58),vec3(154,56,152));
 const vec3 aims[2]=vec3[2](vec3(.24,-1.,.09),vec3(-.30,-1.,.18));
 const vec3 hues[2]=vec3[2](vec3(1.,.69,.43),vec3(.41,.72,1.));
 vec3 c=vec3(0.);
 for(int i=0;i<2;i++){
  vec3 d=rooms[i]+Origin.xyz-p;float d2=max(.01,dot(d,d));vec3 l=d*inversesqrt(d2);
  if(d.y>0.&&d2<4400.)c+=hues[i]*(1500./(580.+d2))*smoothstep(.827,.969,dot(-l,normalize(aims[i])))*(volume?.6:max(0.,dot(n,l)));
 }
 return c;
}
bool isWater(uint m){return m>=16u&&m<256u;}
float podRay(vec3 eye,vec3 rd){
 if(Pod.w<.5||(Axis==0?Pod.x:Axis==1?Pod.y:Pod.z)>=float(Slice))return 1e6;
 vec3 q=eye-Pod.xyz,right=vec3(-Flight.y,0.,Flight.x),ahead=vec3(Flight.x,0.,Flight.y);
 ahead=normalize(ahead*cos(Pose.y)+vec3(0,sin(Pose.y),0));
 vec3 vertical=normalize(cross(right,ahead));
 right=right*cos(Pose.x)+vertical*sin(Pose.x);
 vertical=normalize(cross(right,ahead));
 vec3 o=vec3(dot(q,right),dot(q,vertical),dot(q,ahead))/vec3(.74,.38,.82);
 vec3 d=vec3(dot(rd,right),dot(rd,vertical),dot(rd,ahead))/vec3(.74,.38,.82);
 float b=dot(o,d),a=dot(d,d),det=b*b-a*(dot(o,o)-1.);
 return det>0.?max(0.,(-b-sqrt(det))/a):1e6;
}
vec3 podLamp(vec3 q){
 if(Pod.w<.5||Flight.z<.5)return vec3(0.);
 vec3 ahead=vec3(Flight.x,0.,Flight.y);
 vec3 d=q-Pod.xyz-ahead*.7;
 float d2=max(.02,dot(d,d)),s=smoothstep(.72,.945,dot(d*inversesqrt(d2),normalize(ahead+vec3(0.,-.28,0.))));
 return vec3(.64,.88,1.)*115./(5.+d2)*s*exp(-sqrt(d2)*.035);
}
void main(){
 vec2 uv=(gl_FragCoord.xy*2.-Res)/Res.y;
 vec3 rd=normalize(Forward+Zoom*(Right*uv.x+Up*uv.y));
 vec3 sky=mix(vec3(.045,.072,.092),vec3(.013,.020,.031),clamp(uv.y*.5+.53,0.,1.));
 vec3 srd=sign(rd+vec3(1e-7))*max(abs(rd),vec3(1e-6));
 vec3 inv=1./srd;
 vec3 a=-Eye*inv,b=(Size-Eye)*inv,lo=min(a,b),hi=max(a,b);
 float near=max(max(lo.x,lo.y),max(lo.z,0.)), far=min(min(hi.x,hi.y),hi.z);
 vec3 floorColor=sky;
 if(rd.y<-.001){
   float g=(-.55-Eye.y)/rd.y;
   if(g>0.){
     vec2 q=(Eye+rd*g).xz;
     float fog=exp(-g*.007);
     floorColor=mix(sky,vec3(.035,.054,.060)+vec3(.012,.02,.023)*exp(-length(q-Size.xz*.5)*.012),fog);
   }
 }
 if(far<near){outColor=vec4(pow(clamp(floorColor,0.,1.),vec3(.90)),1);return;}
 float t=near+.001;
 vec3 pos=Eye+rd*t;
 ivec3 p=ivec3(floor(pos));
 ivec3 stepDir=ivec3(sign(srd));
 vec3 delta=abs(inv);
 vec3 side=(vec3(p)+max(sign(srd),0.)-Eye)*inv;
 vec3 n=vec3(0,1,0);
 if(near>0.){
   if(lo.x>=lo.y&&lo.x>=lo.z)n=vec3(-stepDir.x,0,0);
   else if(lo.y>=lo.z)n=vec3(0,-stepDir.y,0);
   else n=vec3(0,0,-stepDir.z);
 }
 vec3 col=vec3(0);float tr=1.;float actor=podRay(Eye,rd),end=far;
 for(int j=0;j<3072;j++){
   if(t>far||tr<.015)break;
   if(Origin.w>.5&&all(greaterThanEqual(p,ivec3(0)))&&all(lessThan(vec3(p),Size))&&texelFetch(Pages,p/16,0).r==0u){
     vec3 edges=(vec3(p/16)*16.+max(sign(srd),0.)*16.-Eye)*inv;
     float jump=min(edges.x,min(edges.y,edges.z));
     if(actor>jump&&jump>t+.0002){
      t=jump+.0015;p=ivec3(floor(Eye+rd*t));
      side=(vec3(p)+max(sign(srd),0.)-Eye)*inv;
      if(edges.x<=edges.y&&edges.x<=edges.z)n=vec3(-stepDir.x,0,0);
      else if(edges.y<=edges.z)n=vec3(0,-stepDir.y,0);
      else n=vec3(0,0,-stepDir.z);
      continue;
     }
   }
   uint m=material(p);
   float edge=min(side.x,min(side.y,side.z));
   bool podHere=actor>=t-.003&&actor<=min(edge,far)&&(m==0u||isWater(m));
   float nextT=podHere?actor:edge;
   if(m!=0u){
     float grain=noise(p);
     vec3 shade=m==1u?vec3(.28,.32,.35):m==2u?vec3(.87,.56,.30):m==4u?vec3(.70,.37,.19):m==6u?vec3(.22,.27,.32):m==7u?vec3(.50,.37,.25):vec3(.14,.21,.24);
     float stripe=.93+.07*sin(float(p.y)*.65+float(p.x)*.082+float(p.z)*.048);
     float light=.45+.65*max(dot(n,normalize(vec3(-.4,1.,.48))),0.);
     vec3 hit=Eye+rd*t;
     vec3 edges=abs(fract(hit)-.5);
     float bevel=1.-smoothstep(.39,.5,min(max(edges.x,edges.y),min(max(edges.y,edges.z),max(edges.x,edges.z))));
     bool cut=(Axis==0&&p.x==Slice-1&&n.x>.5)||(Axis==1&&p.y==Slice-1&&n.y>.5)||(Axis==2&&p.z==Slice-1&&n.z>.5);
     shade*=light*stripe*(.94+.12*grain);
     if(m==8u)shade=vec3(.54,.47,.37)*light;
     if(m==9u)shade=vec3(.63,.24,.16)*light;
     if(m==10u)shade=vec3(.33,.65,.73);
     if(m==11u)shade=vec3(.72,.40,.23)*light;
     if(m==12u)shade=vec3(.52,.43,.70)*light;
     if(m==13u)shade=vec3(.47,.73,.82)*light;
     if(m==14u)shade=vec3(.12,.17,.20)*light;
     if(m==15u)shade=vec3(.65,.57,.41)*light;
     if(m==256u)shade=vec3(.079,.055,.115)*light;
     if(m==257u)shade=vec3(.81,.52,.21)*light;
     if(m==258u)shade=vec3(.14,.31,.175)*light;
     if(m==259u)shade=vec3(.42,.30,.22)*light;
     if(m==260u)shade=vec3(.70,.68,.66)*light*(1.-.22*pow(.5+.5*sin((hit.y*.33+hit.x*.18+sin(hit.z*.105)) *4.3),9.));
     if(m==261u)shade=vec3(.63,.75,.71)*light;
     if(m==262u)shade=vec3(.15,.38,.67)*light;
     shade+=shade*(podLamp(hit)+roomLight(hit,n,false));
     if(cut)shade=mix(shade,vec3(.66,.81,.75),.15+bevel*.08);
     if(isWater(m)){
       float top=float(p.y)+clamp(float(m-16u)/239.,.004,1.);
       float enter=t,leave=nextT;
       if(rd.y<-.0001)enter=max(t,(top-Eye.y)/rd.y);
       else if(rd.y>.0001)leave=min(nextT,(top-Eye.y)/rd.y);
       else if(hit.y>top)leave=t;
       if(leave>enter){
        float surface=material(p+ivec3(0,1,0))==0u?1.:0.;
        vec3 water=mix(vec3(.012,.17,.238),vec3(.064,.39,.41),surface*.46);
        water+=roomLight(hit,vec3(0,1,0),false)*.13*surface;
        water+=podLamp(hit)*.27;
        float alpha=1.-exp(-(leave-enter)*.109*Flight.w-surface*.1);
        col+=water*tr*alpha;tr*=1.-alpha;
       }
     }else if(m==10u||m==257u){
       float a=1.-exp(-max(.004,nextT-t)*.082);
       col+=shade*tr*a;tr*=1.-a;
     }else{
       if(Cursor.x>=0.&&length(vec3(p)+.5-Cursor)<=Brush+.5)shade=mix(shade,vec3(.78,1.,.66),.55);
       col+=shade*tr;tr=0.;end=t;break;
     }
   }
   if(podHere){
     vec3 hit=Eye+rd*actor,norm=normalize(hit-Pod.xyz),fwd=vec3(Flight.x,0.,Flight.y);
     vec3 paint=norm.y>.45?vec3(.052,.25,.30):vec3(.95,.38,.088);
     if(dot(norm,fwd)>.68&&Flight.z>.5)paint=vec3(1.,1.5,1.68);
     if(dot(norm,fwd)<-.65)paint+=vec3(.22,.82,1.25)*Pose.z;
     paint+=vec3(.54,.10,.035)*Pose.w;
     col+=tr*paint*(.53+.66*max(0.,dot(norm,normalize(vec3(-.42,.67,.61)))));
     tr=0.;end=actor;break;
   }
   if(side.x<side.y&&side.x<side.z){t=side.x;side.x+=delta.x;p.x+=stepDir.x;n=vec3(-stepDir.x,0,0);}
   else if(side.y<side.z){t=side.y;side.y+=delta.y;p.y+=stepDir.y;n=vec3(0,-stepDir.y,0);}
   else{t=side.z;side.z+=delta.z;p.z+=stepDir.z;n=vec3(0,0,-stepDir.z);}
 }
 col+=floorColor*tr;
 float span=max(0.,end-near);
 vec3 mid=Eye+rd*(near+span*.5);
 float fog=1.-exp(-span*Flight.w*.010*exp(-max(0.,mid.y-8.)*.08));
 col=mix(col,vec3(.12,.20,.22)+podLamp(mid)*.42+roomLight(mid,vec3(0),true)*.38,fog);

 outColor=vec4(pow(clamp(col,0.,1.),vec3(.90)),1);
}`;
const add=(a,b)=>a.map((q,i)=>q+b[i]);
const scale=(a,s)=>a.map(x=>x*s);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=(a)=>scale(a,1/Math.hypot(...a));
export function camera(yaw,pitch,distance,center=[W*.46,24,D*.46]){
 const eye=add(center,scale([Math.cos(pitch)*Math.sin(yaw),Math.sin(pitch),Math.cos(pitch)*Math.cos(yaw)],distance));
 const forward=unit(add(center,scale(eye,-1))),right=unit(cross(forward,[0,1,0])),up=cross(right,forward);
 return {eye,right,up,forward,zoom:.49,center,distance};
}
export function pick(cells,cam,nx,ny,width,height,axis,slice){
 const u=(2*nx-width)/height,v=(height-2*ny)/height;
 const d=unit(add(cam.forward,add(scale(cam.right,u*cam.zoom),scale(cam.up,v*cam.zoom))));
 const size=[W,H,D];
 let lo=0,hi=Infinity;
 for(let a=0;a<3;a++){
  const end=a===axis?slice:size[a];
  if(Math.abs(d[a])<1e-8){if(cam.eye[a]<0||cam.eye[a]>=end)return null;continue;}
  const t0=-cam.eye[a]/d[a],t1=(end-cam.eye[a])/d[a];
  lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));
 }
 let last;
 for(let t=lo+.005;t<hi;t+=.24){
   const p=add(cam.eye,scale(d,t)).map(Math.floor);
   if(p.some((q,a)=>q<0||q>=(a===axis?slice:size[a])))continue;
   if(cellAt(cells,p[0],p[1],p[2])!==AIR)return {p,last};
   last=p;
 }
 return null;
}
export function makeRenderer(canvas){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false});
 if(!gl)throw new Error('This prototype needs WebGL 2.');
 const program=gl.createProgram();
 for(const [type,src] of [[gl.VERTEX_SHADER,vsrc],[gl.FRAGMENT_SHADER,fsrc]]){
   const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));
   gl.attachShader(program,s);gl.deleteShader(s);
 }
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 const u={};for(const n of ['Vox','Pages','Origin','Res','Eye','Right','Up','Forward','Size','Cursor','Axis','Slice','Brush','Time','Zoom','Optics','Pod','Flight','Pose'])u[n]=gl.getUniformLocation(program,n);
 const layout=brickAtlas(),tex=gl.createTexture(),pageTex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_3D,tex);
 gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
 gl.texStorage3D(gl.TEXTURE_3D,1,CLASSIC?gl.R8UI:gl.R16UI,...(CLASSIC?[W,H,D]:ATLAS));
 for(const f of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_3D,f,gl.NEAREST);
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_3D,pageTex);
 gl.texStorage3D(gl.TEXTURE_3D,1,gl.R32UI,...(CLASSIC?[1,1,1]:layout.dims));
 for(const f of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_3D,f,gl.NEAREST);
 gl.uniform1i(u.Vox,0);gl.uniform1i(u.Pages,1);gl.uniform4f(u.Origin,...ORIGIN,CLASSIC?0:1);gl.uniform3f(u.Size,W,H,D);
 gl.activeTexture(gl.TEXTURE0);
 return {
  upload(a){gl.texSubImage3D(gl.TEXTURE_3D,0,0,0,0,W,H,D,gl.RED_INTEGER,gl.UNSIGNED_BYTE,a);},
  uploadBricks(packets,reset){
   gl.activeTexture(gl.TEXTURE0);
   const table=layout.change(packets,reset,(origin,bytes)=>gl.texSubImage3D(gl.TEXTURE_3D,0,...origin,16,16,16,gl.RED_INTEGER,gl.UNSIGNED_SHORT,bytes));
   if(table){gl.activeTexture(gl.TEXTURE1);gl.texSubImage3D(gl.TEXTURE_3D,0,0,0,0,...layout.dims,gl.RED_INTEGER,gl.UNSIGNED_INT,layout.pages);gl.activeTexture(gl.TEXTURE0);}
  },
  draw(cam,axis,slice,cursor,brush,time,optics=true,scene={}){
   const rect=canvas.getBoundingClientRect(),density=Math.min(devicePixelRatio,1.25,900/rect.width);
   const w=Math.max(1,Math.round(rect.width*density)),h=Math.max(1,Math.round(rect.height*density));
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
   gl.viewport(0,0,w,h);
   gl.uniform2f(u.Res,w,h);
   for(const k of ['eye','right','up','forward'])gl.uniform3fv(u[k[0].toUpperCase()+k.slice(1)],cam[k]);
   gl.uniform3fv(u.Cursor,cursor?cursor.map(x=>x+.5):[-1,-1,-1]);
   gl.uniform1i(u.Axis,axis);gl.uniform1i(u.Slice,slice);gl.uniform1f(u.Brush,brush);gl.uniform1f(u.Time,time);gl.uniform1f(u.Zoom,cam.zoom);gl.uniform1f(u.Optics,optics?1:0);
   const p=scene.pod;
   gl.uniform4fv(u.Pod,p?[...p.pos,1]:[0,0,0,0]);
   gl.uniform4f(u.Pose,p?.roll??0,p?.pitch??0,p?.boosting?1:0,p?.hit??0);
   gl.uniform4f(u.Flight,p?.heading[0]??0,p?.heading[1]??-1,scene.lamp?1:0,scene.fog??1.65);
   gl.drawArrays(gl.TRIANGLES,0,3);
  }
 };
}
