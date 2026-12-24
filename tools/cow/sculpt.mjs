// Grows an animal's body: cross-sections and muscle shapes, all distance fields, melted into one surface (surface nets on a
// grid that can be finer where it matters). Every vertex keeps how shut-in it is, which way the hair lies there, what it is
// made of, and its bones. Only her right half is worked out; beast.js mirrors it.
// +x forward, +y up, +z her right, metres, feet at 0.
import {writeFileSync,readFileSync} from 'node:fs';
export const rigOf=name=>import('data:text/javascript;base64,'+readFileSync(new URL('../../'+name,import.meta.url)).toString('base64'));

const {abs,sqrt,min,max,hypot,exp,floor,ceil,cos,sin,PI,sign}=Math;
const clamp=(x,a=0,b=1)=>max(a,min(b,x)),mix=(a,b,t)=>a+(b-a)*t,ramp=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const unit=v=>{const l=hypot(...v)||1;return v.map(q=>q/l);},dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

export {clamp,mix,ramp,unit,dot,cross};

export function sculptor({BONES,H,EYE}) {
const names=Object.keys(BONES),slot=Object.fromEntries(names.map((n,i)=>[n,i])),NB=names.length;

// ── shapes ──
// A smooth curve through [x,y] knots that never overshoots them, kept as a table.
function curve(knots) {
  const n=knots.length,X=knots.map(k=>k[0]),Y=knots.map(k=>k[1]),slope=[],m=[];
  for(let i=0;i<n-1;i++)slope.push((Y[i+1]-Y[i])/(X[i+1]-X[i]));
  for(let i=0;i<n;i++){const a=slope[i-1],b=slope[i];m.push(a===undefined?b:b===undefined?a:a*b<=0?0:2*a*b/(a+b));}
  const N=400,table=new Float64Array(N+2),lo=X[0],hi=X[n-1];
  for(let q=0,i=0;q<=N;q++) {
    const x=lo+(hi-lo)*q/N;while(i<n-2 && x>X[i+1])i++;
    const w=X[i+1]-X[i],t=(x-X[i])/w,t2=t*t,t3=t2*t;
    table[q]=(2*t3-3*t2+1)*Y[i]+(t3-2*t2+t)*w*m[i]+(3*t2-2*t3)*Y[i+1]+(t3-t2)*w*m[i+1];
  }
  table[N+1]=table[N];
  return x=>{const u=clamp((x-lo)/(hi-lo))*N,i=u|0;return table[i]+(table[i+1]-table[i])*(u-i);};
}
const shapes=[];
const add=(d,{k=.03,bone,flow=[0,-1,0],stuff=0,sub=false,bones,near=Infinity}={})=>{shapes.push({d,k,flow:unit(flow),stuff,sub,near,bones:bones??((x,y,z,w,q)=>{w[slot[bone]]+=q;})});};
// Cross-sections strung on a line. rows: [how far along 0..1, up, down, where it is widest, half width, roundness up, roundness down]
function loft({line,rows,ends:[capA,capB],stops,...o}) {
  const seg=[];let total=0;
  if(line.length>2)line=line.slice(0,-1).flatMap((b,i)=>{const a=line[max(0,i-1)],c=line[i+1],d=line[min(line.length-1,i+2)];return [0,1,2,3,4,5].map(q=>{const t=q/6;return [0,1].map(j=>b[j]+.5*t*(c[j]-a[j]+t*(2*a[j]-5*b[j]+4*c[j]-d[j]+t*(3*(b[j]-c[j])+d[j]-a[j]))));});}).concat([line.at(-1)]);
  for(let i=0;i<line.length-1;i++){const [a,b]=line[i],[c,d]=line[i+1],l=hypot(c-a,d-b);seg.push([a,b,(c-a)/l,(d-b)/l,l,total]);total+=l;}
  const [up,down,wide,half,ru,rd]=[1,2,3,4,5,6].map(j=>curve(rows.map(r=>[r[0],r[j]])));
  let S=0,V=0,E=0;
  const at=(x,y)=>{
    let best=1e9;
    seg.forEach(([a,b,u,w,l,s],i)=>{
      const p=x-a,q=y-b,t=p*u+q*w,c=clamp(t,0,l),v=q*u-p*w,e=t-c,d=e*e+v*v;
      if(d<best){best=d;S=(s+c)/total;const end=(i===0 && t<0)||(i===seg.length-1 && t>l);E=end?e:0;V=end?v:(v<0?-1:1)*sqrt(d);}
    });
  };
  add((x,y,z)=>{
    at(x,y);
    const c=wide(S),v=V-c,h=v>0?up(S)-c:c-down(S),w=half(S),n=v>0?ru(S):rd(S),a=abs(v)/h,b=abs(z)/w;
    let r=(a**n+b**n)**(1/n);const cap=E<0?capA:capB,R=sqrt(r*r+(E/cap)**2);
    if(R<.08)return -.9*min(h,w);
    const ga=r?(a/r)**(n-1)/h:0,gb=r?(b/r)**(n-1)/w:0;
    return (R-1)*R/max(1e-6,hypot(r*ga,r*gb,E/(cap*cap)));
  },{...o,bones:(x,y,z,w,q)=>{
    at(x,y);let i=0;while(i<stops.length-1 && S>stops[i+1][0])i++;
    if(S<=stops[0][0] || i===stops.length-1){w[slot[stops[S<=stops[0][0]?0:i][1]]]+=q;return;}
    const f=ramp(stops[i][0],stops[i+1][0],S);w[slot[stops[i][1]]]+=q*(1-f);w[slot[stops[i+1][1]]]+=q*f;
  }});
}
// An egg with its long axis, the way its second axis faces, and its three radii.
function egg(c,r,{axis=[1,0,0],face=[0,1,0],...o}) {
  const A=unit(axis),k=dot(A,face),B=unit(face.map((q,i)=>q-A[i]*k)),C=cross(A,B),small=min(...r);
  add((x,y,z)=>{
    const p=[x-c[0],y-c[1],z-c[2]],a=dot(p,A)/r[0],b=dot(p,B)/r[1],e=dot(p,C)/r[2],q=hypot(a,b,e);
    return q<.01?-small:max(-small,q*(q-1)/hypot(a/r[0],b/r[1],e/r[2]));
  },o);
}
// A limb: a cone with round ends.
function limb(a,b,ra,rb,o) {
  const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],L=hypot(...d),u=d.map(q=>q/L),s=(ra-rb)/L,c=sqrt(1-s*s);
  add((x,y,z)=>{
    const p=[x-a[0],y-a[1],z-a[2]],t=dot(p,u),r=hypot(p[0]-u[0]*t,p[1]-u[1]*t,p[2]-u[2]*t),q=t*c-r*s;   // along the slanted side
    if(q<=0)return hypot(r,t)-ra;if(q>=L*c)return hypot(r,t-L)-rb;
    return r*c+t*s-ra;
  },{flow:d,...o});
}
// One claw of a cloven hoof: long, flat-soled, sloping back up to the hairline.
function claw(toe,z,lean,bone,{high:CLAW=.078,long=1,k=.006}={}) {
  add((x,y,w)=>{
    const h=clamp(y/CLAW,-.3,1.3),zc=z-lean*.007*long*(1-h),cx=toe-(.060+.040*h)*long,a=(.060-.019*h)*long,b=(.0265-.0035*h)*long,p=(x-cx)/a,q=(w-zc)/b;
    const n=p>0?1.75:2.5,r=(abs(p)**n+abs(q)**n)**(1/n);
    const side=r<.06?-b:(r-1)*b*sqrt(1+(a*a/b/b-1)*clamp(abs(p)/max(r,1e-6))**4*.8),flat=max(-y,y-CLAW),e=.006,s=side+e,f=flat+e;
    return min(max(s,f),0)+hypot(max(s,0),max(f,0))-e;
  },{k,bone,stuff:1});
}

function joint(a,b,hi,lo){return (x,y,z,w,q)=>{const f=ramp(hi,lo,y);w[slot[a]]+=q*(1-f);w[slot[b]]+=q*f;};}

// surface: the last word on the skin. grid: where the points go. slack: how far the bones' shares spread through the skin there.
function grow({file,surface=(x,y,z,d)=>d,grid,slack,coarse=false}) {
const solid=shapes.filter(s=>!s.sub),holes=shapes.filter(s=>s.sub);shapes.length=0;shapes.push(...solid,...holes);const SOLID=solid.length;
function field(x,y,z,list) {
  z=abs(z);let r=1e3;
  for(const i of list) {
    const s=shapes[i],d=s.d(x,y,z),k=s.k;
    if(!s.sub){const q=max(k-abs(r-d),0);r=min(r,d)-q*q/(4*k);}else{const q=max(k-abs(r+d),0);r=max(r,-d)+q*q/(4*k);}
  }
  return surface(x,y,z,r);
}

// ── the surface ──
const G=coarse?1.7:1;
const steps=(from,...runs)=>{const a=[from];for(const [to,s] of runs)while(a.at(-1)<to-1e-9)a.push(a.at(-1)+s*G);return Float64Array.from(a);};
const {X,Y,Z}=grid(steps,G);
const nx=X.length,ny=Y.length,nz=Z.length,at=(i,j,k)=>i+nx*(j+ny*k),F=new Float32Array(nx*ny*nz).fill(1);
const B=6,bx=ceil(nx/B),by=ceil(ny/B),bz=ceil(nz/B),lists=new Array(bx*by*bz);
for(let c=0;c<bz;c++)for(let b=0;b<by;b++)for(let a=0;a<bx;a++) {
  const i0=a*B,j0=b*B,k0=c*B,i1=min(nx-1,i0+B),j1=min(ny-1,j0+B),k1=min(nz-1,k0+B);
  const x=(X[i0]+X[i1])/2,y=(Y[j0]+Y[j1])/2,z=max(0,(Z[k0]+Z[k1])/2),R=hypot(X[i1]-X[i0],Y[j1]-Y[j0],Z[k1]-Z[k0])/2,list=[];
  for(let s=0;s<shapes.length;s++)if(shapes[s].d(x,y,z)<R*3+.20)list.push(s);
  if(!list.some(s=>s<SOLID))continue;
  lists[a+bx*(b+by*c)]=list;
  for(let k=k0;k<min(nz,k0+B);k++)for(let j=j0;j<min(ny,j0+B);j++)for(let i=i0;i<min(nx,i0+B);i++)F[at(i,j,k)]=field(X[i],Y[j],Z[k],list);
}
const P=[],near=[],cell=new Int32Array(nx*ny*nz).fill(-1);
for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++) {
  let inside=0;const f=[];
  for(let c=0;c<8;c++){f[c]=F[at(i+(c&1),j+(c>>1&1),k+(c>>2))];if(f[c]<0)inside++;}
  if(!inside || inside===8)continue;
  let a=0,b=0,c=0,n=0;
  for(let p=0;p<8;p++)for(const bit of [1,2,4]){const q=p|bit;if(q===p || f[p]<0===f[q]<0)continue;const t=f[p]/(f[p]-f[q]);a+=(p&1)+(bit===1?t:0);b+=(p>>1&1)+(bit===2?t:0);c+=(p>>2)+(bit===4?t:0);n++;}
  cell[at(i,j,k)]=P.length;
  P.push([X[i]+(X[i+1]-X[i])*a/n,Y[j]+(Y[j+1]-Y[j])*b/n,k?Z[k]+(Z[k+1]-Z[k])*c/n:0]);
  near.push([...new Set([0,1].flatMap(u=>[0,1].flatMap(v=>[0,1].flatMap(w=>lists[floor((i+u)/B)+bx*(floor((j+v)/B)+by*floor((k+w)/B))]??[]))))].sort((p,q)=>p-q));
}
const tris=[];
function quad(a,b,c,d,flip) {
  if(min(a,b,c,d)<0)throw new Error('hole in the surface');
  const l=(p,q)=>hypot(P[p][0]-P[q][0],P[p][1]-P[q][1],P[p][2]-P[q][2]),t=l(a,c)<l(b,d)?[a,b,c,a,c,d]:[a,b,d,b,c,d];
  if(flip)for(const i of [0,3])[t[i+1],t[i+2]]=[t[i+2],t[i+1]];
  tris.push(...t);
}
for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++) {
  const s=F[at(i,j,k)]<0,c=(a,b,e)=>cell[at(i-a,j-b,k-e)];
  if(s!==F[at(i+1,j,k)]<0)quad(c(0,1,1),c(0,0,1),c(0,0,0),c(0,1,0),!s);
  if(s!==F[at(i,j+1,k)]<0)quad(c(1,0,1),c(1,0,0),c(0,0,0),c(0,0,1),!s);
  if(s!==F[at(i,j,k+1)]<0)quad(c(1,1,0),c(0,1,0),c(0,0,0),c(1,0,0),!s);
}
// points on the middle line that no triangle uses go: they have no bones, and the lighter versions (thin.js) could pick one
{const used=new Uint8Array(P.length),to=[];for(const v of tris)used[v]=1;let n=0;for(let v=0;v<P.length;v++)if(used[v]){to[v]=n;P[n]=P[v];near[n++]=near[v];}P.length=near.length=n;for(let i=0;i<tris.length;i++)tris[i]=to[tris[i]];}
// pull every point onto the true surface, then read off what is there
const N=P.length,nor=[],flow=[],mask=[],W=new Float32Array(N*NB),g=[0,0,0];
const grad=(x,y,z,l,e)=>{g[0]=field(x+e,y,z,l)-field(x-e,y,z,l);g[1]=field(x,y+e,z,l)-field(x,y-e,z,l);g[2]=field(x,y,z+e,l)-field(x,y,z-e,l);const q=hypot(...g)||1e-9;g[0]/=q;g[1]/=q;g[2]/=q;return q/(2*e);};
for(let v=0;v<N;v++) {
  const p=P[v],l=near[v],mid=p[2]===0;
  for(let n=0;n<3;n++){const s=grad(...p,l,.0022),d=clamp(field(...p,l)/max(s,.35),-.004,.004);for(let i=0;i<3;i++)p[i]-=g[i]*d;p[2]=mid?0:max(p[2],2e-4);}
  grad(...p,l,.0032);if(mid){g[2]=0;const q=hypot(g[0],g[1])||1;g[0]/=q;g[1]/=q;}
  const n=[...g];nor.push(n);
  let shut=0;for(const [r,w] of [[.014,.30],[.04,.36],[.10,.34]])shut+=w*clamp(1-field(p[0]+n[0]*r,p[1]+n[1]*r,p[2]+n[2]*r,l)/r);
  const w=new Float64Array(NB),f=[0,0,0],D=[];let lo=1e3,sum=0,horn=1e3,rest=1e3,bare=0;
  for(const i of l)if(i<SOLID){const d=shapes[i].d(...p);D.push([i,d]);lo=min(lo,d);if(shapes[i].stuff===1)horn=min(horn,d);else rest=min(rest,d);}
  for(const [i,d] of D){const q=exp((lo-d)/.017);if(q<.002)continue;const s=shapes[i];s.bones(...p,w,q);sum+=q;for(let a=0;a<3;a++)f[a]+=s.flow[a]*q;if(s.stuff===3)bare+=q;}
  for(let b=0;b<NB;b++)W[v*NB+b]=w[b]/sum;
  const lie=dot(f,n);for(let a=0;a<3;a++)f[a]-=n[a]*lie;flow.push(unit(f));
  mask.push([horn<.03?clamp(.5+(rest-horn)/.005):0,1-shut,bare/sum,0]);
}
// let the bones' shares spread through the skin, so nothing creases
const ring=Array.from({length:N},()=>new Set());for(let t=0;t<tris.length;t+=3)for(const [a,b] of [[0,1],[1,2],[2,0]]){ring[tris[t+a]].add(tris[t+b]);ring[tris[t+b]].add(tris[t+a]);}
const ease=P.map((p,v)=>mask[v][0]>.5?0:slack(p));
for(let n=0;n<(G>1?6:11);n++) {
  const next=W.slice();
  for(let v=0;v<N;v++){const r=ring[v],s=ease[v]*.85;if(!s)continue;for(let b=0;b<NB;b++){let q=0;for(const u of r)q+=W[u*NB+b];next[v*NB+b]=W[v*NB+b]*(1-s)+q/r.size*s;}}
  W.set(next);
}
// eyes, and lids that can shut over them
const [ex,ey,ez]=H.at(EYE.u,EYE.v,EYE.z);
function ball(r,rows,cols,arc,bone,code) {
  const from=P.length,{c,u,up}=EYE.axes;
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++) {
    // rows run from the front pole of the eye outward; a lid is the upper part of a shell
    const a=arc?-PI*.62+PI*1.24*j/cols:2*PI*j/cols,b=arc?mix(.05,1.45,i/rows):PI*.62*i/rows;
    const q=arc?[sin(a)*cos(b),sin(b),cos(a)*cos(b)]:[sin(b)*cos(a),sin(b)*sin(a),cos(b)],n=[0,1,2].map(e=>u[e]*q[0]+up[e]*q[1]+c[e]*q[2]);
    P.push([ex+n[0]*r,ey+n[1]*r,ez+n[2]*r]);nor.push(n);flow.push(unit(up));mask.push([0,arc?mix(.75,1,i/rows):1,0,code]);
  }
  const w=new Float32Array(NB);w[slot[bone]]=1;extra.push([from,P.length,w]);
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const a=from+i*(cols+1)+j,b=a+1,d=a+cols+1,e=d+1;
    for(const t of [[a,b,d],[b,e,d]]){const q=cross([0,1,2].map(i=>P[t[1]][i]-P[t[0]][i]),[0,1,2].map(i=>P[t[2]][i]-P[t[0]][i]));if(hypot(...q)<1e-12)continue;if(dot(q,nor[t[0]])+dot(q,nor[t[1]])<0)[t[1],t[2]]=[t[2],t[1]];tris.push(...t);}}
}
const extra=[];
ball(EYE.r,10,22,false,'head',1);ball(EYE.r*1.07,7,16,true,'lid',.5);

// ── to disc ──  header, then the half: position, normal, hair, what it is, bones, triangles
const M=P.length,weights=v=>{const e=extra.find(q=>v>=q[0] && v<q[1]);return e?e[2]:W.subarray(v*NB,v*NB+NB);};
if(M*2-P.filter(p=>p[2]===0).length>65535)throw new Error(`${M} points a side: too many for short indices once she is mirrored`);
const pos=new Int16Array(M*3),n8=new Int8Array(M*4),f8=new Int8Array(M*4),m8=new Uint8Array(M*4),si=new Uint8Array(M*4),sw=new Uint8Array(M*4),ix=Uint16Array.from(tris);
for(let v=0;v<M;v++) {
  for(let i=0;i<3;i++){pos[v*3+i]=Math.round(P[v][i]*16000);n8[v*4+i]=Math.round(nor[v][i]*127);f8[v*4+i]=Math.round(flow[v][i]*127);}
  for(let i=0;i<4;i++)m8[v*4+i]=Math.round(clamp(mask[v][i])*255);
  const top=[...weights(v)].map((q,b)=>[q,b]).filter(q=>q[0]>.004).sort((a,b)=>b[0]-a[0]).slice(0,4),s=top.reduce((a,q)=>a+q[0],0);let left=255;
  top.forEach(([q,b],i)=>{const u=i===top.length-1?left:Math.round(q/s*255);left-=u;si[v*4+i]=b;sw[v*4+i]=u;});
}
const head=new Uint32Array([0x31574f43,M,ix.length,0]),out=Buffer.concat([head,n8,f8,m8,si,sw,pos,ix].map(a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)));
writeFileSync(file,out);
const lowest=min(...P.map(p=>p[1])),box=[0,1,2].map(i=>[min(...P.map(p=>p[i])),max(...P.map(p=>p[i]))].map(q=>q.toFixed(3)));
console.log(`half: ${M} points, ${ix.length/3} triangles, ${(out.length/1024).toFixed(0)} KB; box ${JSON.stringify(box)}; lowest ${lowest.toFixed(4)}`);
}
return {loft,egg,limb,claw,joint,add,curve,shapes,slot,grow};
}
