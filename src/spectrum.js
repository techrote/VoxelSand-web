// Deterministic, time-evolved deep-water spectrum in world coordinates.
export const WAVE_SIDE=64;
const N=WAVE_SIDE, PERIOD=72, TAU=2*Math.PI, M=N*N;
const rev=Uint8Array.from({length:N},(_,i)=>{let out=0;for(let j=1;j<N;j*=2){out=out*2+(i&1);i>>=1;}return out;});
const tw=Array.from({length:N/2},(_,i)=>[Math.cos(TAU*i/N),Math.sin(TAU*i/N)]);
function inverse(r,i,offset,stride){
 for(let a=0;a<N;a++)if(rev[a]>a){
  const x=offset+a*stride,y=offset+rev[a]*stride;
  let t=r[x];r[x]=r[y];r[y]=t;t=i[x];i[x]=i[y];i[y]=t;
 }
 for(let span=2;span<=N;span*=2)for(let b=0;b<N;b+=span)for(let j=0;j<span/2;j++){
  const x=offset+(b+j)*stride,y=x+span/2*stride,[c,s]=tw[j*N/span];
  const u=r[y]*c-i[y]*s,v=r[y]*s+i[y]*c;
  r[y]=r[x]-u;i[y]=i[x]-v;r[x]+=u;i[x]+=v;
 }
}
export function makeWaveSpectrum(seed=0x5c44a291){
 const a=new Float32Array(M),b=new Float32Array(M),omega=new Float32Array(M);
 const r=new Float32Array(M),im=new Float32Array(M),pixels=new Uint8Array(4*M);
 function random(){
  seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
  return ((seed>>>0)+1)/4294967297;
 }
 if(!seed)seed=1;
 let energy=0;
 for(let z=0;z<N;z++)for(let x=0;x<N;x++){
  const kx=(x<N/2?x:x-N)*TAU/PERIOD,kz=(z<N/2?z:z-N)*TAU/PERIOD;
  const k=Math.hypot(kx,kz),j=z*N+x;
  if(!k||x===N/2||z===N/2)continue;
  const wind=(kx*.83+kz*.558)/k;
  const weight=Math.sqrt(.12+Math.max(0,wind)**4)*Math.exp(-.5*(.34/k)**2-(k*.65)**2)/k**1.55;
  const gauss=Math.sqrt(-2*Math.log(random()))*weight,phase=TAU*random();
  a[j]=gauss*Math.cos(phase);b[j]=gauss*Math.sin(phase);omega[j]=Math.sqrt(5.6*k);
  energy+=a[j]**2+b[j]**2;
 }
 const gain=.20/Math.sqrt(2*energy),dx=gain*N/(2*PERIOD),mask=N-1;
 const encode=(v,span)=>Math.round(128+127*Math.max(-1,Math.min(1,v/span)));
 return {sample(t){
  for(let z=0;z<N;z++)for(let x=0;x<N;x++){
   const j=z*N+x,k=((N-z)%N)*N+(N-x)%N,c=Math.cos(omega[j]*t),s=Math.sin(omega[j]*t);
   r[j]=(a[j]+a[k])*c-(b[j]+b[k])*s;
   im[j]=(a[j]-a[k])*s+(b[j]-b[k])*c;
  }
  for(let j=0;j<N;j++)inverse(r,im,j*N,1);
  for(let j=0;j<N;j++)inverse(r,im,j,N);
  for(let z=0;z<N;z++)for(let x=0;x<N;x++){
   const q=(z*N+x)*4;
   pixels[q]=encode(r[z*N+x]*gain,.84);
   pixels[q+1]=encode((r[z*N+((x+1)&mask)]-r[z*N+((x-1)&mask)])*dx,.42);
   pixels[q+2]=encode((r[((z+1)&mask)*N+x]-r[((z-1)&mask)*N+x])*dx,.42);
   pixels[q+3]=255;
  }
  return pixels;
 }};
}

