// The Fireship horse. Body, coat and hair by Fireship, from https://www.terminal.dev/
// This is Fireship's work, not ours. It is kept in its own files so that it is credited, and can be taken out, by itself.
// Changed here: the hair is drawn in the horse's own space, strands well clear of him are not checked against his
// body, and the others take turns (share): between turns a strand is held to the last place it touched. How it hangs
// at rest is read from hang.js, not settled each time.
import {HANG} from './hang.js';
import {LinearFilter as Ve, LinearMipmapLinearFilter as si, RepeatWrapping as ps, RedFormat as Ls, Data3DTexture as vs, Vector3 as D, MeshDepthMaterial as ws, Mesh as xe, DoubleSide as Le, MeshStandardMaterial as sn, BufferAttribute as le, BufferGeometry as we, Matrix4 as Xt, Color as zt, FloatType as Je, RGBAFormat as on, DataTexture as pi, Euler as Dn, Quaternion as tn, Vector2 as Et, TubeGeometry as yr, QuadraticBezierCurve3 as ki, MeshPhysicalMaterial as Ts, SphereGeometry as _i, Skeleton as fr, SkinnedMesh as dr, Bone as bs, Vector4 as ee, Group as dn} from 'three';
import {Ai, En, Gr, Ud, ai, bn, gn, ke, ks, nh, nl, rl, th, zs} from './fireship-body.js';
var Se=(i,t=0,e=1)=>Math.max(t,Math.min(e,i));
var Te=(i,t,e)=>i+(t-i)*e;
var He=(i,t,e)=>{let n=Se((e-i)/(t-i));return n*n*(3-2*n)};
var ih=i=>i-Math.floor(i);
var Hs=(i,t,e,n)=>Te(i,t,1-Math.exp(-e*n));
function $i(i){return()=>{i=i+1831565813|0;let t=Math.imul(i^i>>>15,1|i);return t=t+Math.imul(t^t>>>7,61|t)^t,((t^t>>>14)>>>0)/4294967296}}
function Fd(i,t){for(let[e,n]of t){if(!i.includes(e))throw new Error("shader chunk not found: "+e);i=i.replace(e,()=>n)}return i}
function Bn(i,t,e,n,s){return i.onBeforeCompile=r=>{Object.assign(r.uniforms,t),e&&(r.vertexShader=Fd(r.vertexShader,e)),n&&(r.fragmentShader=Fd(r.fragmentShader,n))},i.customProgramCacheKey=()=>s,i}
function Od(i=64){let t=$i(7),e=new Uint8Array(i**3);for(let s=0;s<e.length;s++)e[s]=t()*256;let n=new vs(e,i,i,i);return n.format=Ls,n.wrapS=n.wrapT=n.wrapR=ps,n.minFilter=si,n.magFilter=Ve,n.generateMipmaps=!0,n.unpackAlignment=1,n.needsUpdate=!0,n}
var Ri=`
  uniform highp sampler3D uNoise;
  float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return texture(uNoise, (i + f + 0.5) / 64.0).r; }
  float fbm(vec3 p) { return vn(p)*0.5 + vn(p*2.03+7.1)*0.27 + vn(p*4.1+3.7)*0.15 + vn(p*8.3+1.3)*0.08; }
`;
var li=i=>Number(i).toFixed(5);
function dx(i){let t=()=>({value:new zt});return{uNoise:{value:i},uBreath:{value:0},uTwitch:{value:new ee(0,1,0,0)},uTime:{value:0},cBody:t(),cTop:t(),cBelly:t(),cPoint:t(),cSkin:t(),cHoof:t(),cMane:t(),uPoints:{value:0},uBlaze:{value:0},uDapple:{value:0},uPinto:{value:0},uSocks:{value:new ee}}}
function fx(i){let t=new Ts({roughness:.42,metalness:0,anisotropy:.5,sheen:.35,sheenRoughness:.45,sheenColor:16777215,specularIntensity:1});return Bn(t,i,[["#include <common>",`#include <common>
      attribute vec2 mask; varying vec3 vRest; varying vec3 vFlow; varying vec3 vRestN; varying vec2 vMask;
      uniform float uBreath, uTime; uniform vec4 uTwitch;`],["#include <begin_vertex>",`#include <begin_vertex>
      vRest = position; vRestN = normal; vMask = mask; vFlow = cross(tangent.xyz, normal);
      vec3 rb = (position - vec3(0.02, 1.10, 0.0)) / vec3(0.42, 0.30, 0.5);
      transformed += normal * uBreath * exp(-dot(rb, rb) * 1.6) * smoothstep(0.02, 0.16, abs(position.z));
      vec3 tw = position - uTwitch.xyz;
      transformed += normal * uTwitch.w * exp(-dot(tw, tw) * 60.0) * sin(uTime * 75.0 + position.x * 40.0) * 0.004;`]],[["#include <common>",`#include <common>
      varying vec3 vRest; varying vec3 vFlow; varying vec3 vRestN; varying vec2 vMask;
      uniform vec3 cBody, cTop, cBelly, cPoint, cSkin, cHoof, cMane;
      uniform float uPoints, uBlaze, uDapple, uPinto, uTime; uniform vec4 uSocks;
      ${Ri}
      float hairs(vec3 p, vec3 t) {          // white noise smeared along the lie of the coat
        float s = 0.0;
        for (int i = -3; i <= 3; i++) s += texture(uNoise, p * 13.0 + t * float(i) * 0.0195).r;
        return s / 7.0 - 0.5;
      }
      float cells(vec3 p) {                  // distance to the nearest jittered cell centre
        vec3 i = floor(p), q = fract(p); float d = 8.0;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
          vec3 o = vec3(x, y, z), c = (i + o + 0.5) / 64.0;
          vec3 h = vec3(texture(uNoise, c).r, texture(uNoise, c + 0.31).r, texture(uNoise, c + 0.67).r);
          vec3 r = o + 0.15 + 0.7 * h - q; d = min(d, dot(r, r));
        }
        return sqrt(d);
      }
      float coatHeight; float gMuzzle; float gHoof; float gWet;`],["#include <color_fragment>",`
      {
        vec3 p = vRest; float n1 = fbm(p * 9.0) - 0.5, n2 = fbm(p * 34.0 + 11.0) - 0.5;
        vec2 hp = p.xy - vec2(${li(Gr[0])}, ${li(Gr[1])});
        float hu = dot(hp, vec2(${li(ke[0])}, ${li(ke[1])})), hv = dot(hp, vec2(${li(bn[0])}, ${li(bn[1])}));
        float head = smoothstep(-0.02, 0.05, hu) * smoothstep(-0.215, -0.17, hv) * step(0.9, p.x);
        float leg = 1.0 - smoothstep(0.80, 0.92, p.y);
        float fore = step(0.0, p.x);

        // base coat: darker along the back, paler under the belly and flank
        float back = smoothstep(1.28, 1.60, p.y + n1 * 0.10) * (1.0 - head);
        float under = smoothstep(1.10, 0.86, p.y + n1 * 0.12) * (1.0 - leg * 0.6) + smoothstep(0.2, 0.9, -vRestN.y) * 0.4;
        vec3 col = mix(cBody, cTop, back * 0.8);
        col = mix(col, cBelly, clamp(under, 0.0, 1.0) * 0.6 * (1.0 - head));
        col *= 1.0 + n1 * 0.22 + n2 * 0.12;

        // dapples: pale centres in a darker net
        if (uDapple > 0.01) {
          float region = smoothstep(0.75, 1.0, p.y) * (1.0 - head) * smoothstep(0.30, 0.62, fbm(p * 4.0 + 5.0) + 0.12);
          float c = cells(p * vec3(23.0, 26.0, 23.0) + n1 * 1.6);
          float ring = smoothstep(0.10, 0.74, c + n2 * 0.25);
          col = mix(col, col * mix(1.55, 0.66, ring), uDapple * region * 0.85);
        }

        // points: legs, muzzle, ear rims
        float hi = mix(0.70, 0.60, fore), lo = mix(0.46, 0.40, fore);
        float pts = smoothstep(hi, lo, p.y + n1 * 0.22) ;
        gMuzzle = head * smoothstep(0.425, 0.545, hu - hv * 0.35 + n1 * 0.05);
        float eyeD = length(vec3(hu - ${li(gn.u)}, hv - ${li(gn.v)}, abs(p.z) - ${li(gn.z+.018)}) * vec3(0.85, 1.15, 1.0));
        float ears = smoothstep(2.05, 2.13, p.y + n2 * 0.03);
        col = mix(col, cPoint, clamp(pts + ears * 0.8, 0.0, 1.0) * uPoints);
        col = mix(col, cSkin, gMuzzle * 0.88);
        col = mix(col, cSkin * 0.6, head * smoothstep(0.044, 0.026, eyeD) * 0.9);

        col = mix(col, cMane, smoothstep(-0.795, -0.835, p.x + n2 * 0.03) * smoothstep(1.02, 1.08, p.y) * smoothstep(0.055, 0.040, abs(p.z)));      // dock
        // white markings
        float white = 0.0;
        if (uPinto > 0.5) {
          float w = vn(p * vec3(2.6, 2.3, 2.9) + vec3(3.3, 8.1, 5.7)) + 0.35 * n1 + 0.06 * n2;
          white = smoothstep(0.525, 0.54, w) * (1.0 - head);
        }
        float sock = fore > 0.5 ? (p.z > 0.0 ? uSocks.x : uSocks.y) : (p.z > 0.0 ? uSocks.z : uSocks.w);
        white = max(white, smoothstep(0.008, -0.008, p.y - sock + n1 * 0.10 + n2 * 0.03) * step(0.05, sock));
        if (uBlaze > 0.0) {
          float w = 0.030 * smoothstep(0.075, 0.14, hu) * smoothstep(0.29, 0.17, hu) + mix(0.002, 0.021, uBlaze) * smoothstep(0.09, 0.15, hu) * smoothstep(mix(0.24, 0.60, uBlaze), mix(0.18, 0.55, uBlaze), hu);
          float e = abs(p.z + n1 * 0.016) + n2 * 0.010;
          white = max(white, head * smoothstep(0.002, -0.002, e - w) * smoothstep(-0.045, -0.015, hv) * step(0.004, w));
        }
        vec3 cream = vec3(0.80, 0.765, 0.71) * (1.0 + n2 * 0.10);
        vec3 pink = vec3(0.60, 0.36, 0.30);
        col = mix(col, mix(cream, pink, gMuzzle * 0.65), white);

        // hoof horn: growth rings, paler below a white sock
        gHoof = vMask.x;
        vec3 horn = mix(cHoof, vec3(0.42, 0.33, 0.235), step(0.05, sock) * 0.75 * (1.0 - uPoints * 0.3));
        horn *= 0.82 + 0.22 * vn(vec3(p.y * 210.0 + n2 * 2.0, 3.0, 1.0)) + 0.35 * n2;
        horn *= 0.72 + 0.28 * smoothstep(0.0, 0.03, p.y);
        float band = smoothstep(0.012, 0.0, abs(p.y - 0.086)) ;
        col = mix(col * (1.0 - 0.25 * band * step(p.y, 0.12)), horn, gHoof);

        // individual hairs
        vec3 fl = normalize(vFlow + 1e-5);
        float bare = max(gHoof, gMuzzle * 0.65);
        coatHeight = hairs(p, fl) * (1.0 - bare);
        col *= 1.0 + coatHeight * 1.15;

        // cavities stay dark: nostril, mouth, ear cup
        gWet = head * smoothstep(0.50, 0.12, vMask.y);
        col *= mix(1.0, smoothstep(0.0, 0.62, vMask.y), head * 0.85);
        diffuseColor.rgb = max(col, vec3(0.002));
      }`],["#include <roughnessmap_fragment>",`
      float roughnessFactor = mix(mix(0.415, 0.60, gMuzzle), 0.42, gHoof) - coatHeight * 0.45 + (fbm(vRest * vec3(16.0, 30.0, 16.0)) - 0.5) * 0.22 * (1.0 - gHoof);`],["#include <normal_fragment_maps>",`
      { // lift the fine relief out of the hair pattern; skin gets pores and creases instead
        vec3 q = vRest;
        float relief = coatHeight * 0.0011 + (gMuzzle > 0.01 ? (fbm(q * 260.0) - 0.5) * 0.0016 * gMuzzle : 0.0) + (vn(vec3(q.y * 300.0, q.x * 14.0, q.z * 14.0)) - 0.5) * 0.0005 * gHoof;
        vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
        vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1);
        vec3 gr = sign(det) * (dFdx(relief) * r1 + dFdy(relief) * r2);
        float fade = smoothstep(0.0042, 0.0006, length(dx) + length(dy));
        normal = normalize(abs(det) * normal - gr * fade);
      }`],["#include <lights_physical_fragment>",`#include <lights_physical_fragment>
      material.sheenColor = diffuseColor.rgb * 1.4 + 0.015;
      material.sheenColor *= (1.0 - max(gHoof, gMuzzle)) * 0.35;`],["#include <aomap_fragment>",`
      {
        float ao = vMask.y;
        // the belly and inner legs also see less sky
        ao *= mix(1.0, 0.62, smoothstep(0.1, -0.9, vRestN.y) * smoothstep(0.4, 0.9, vRest.y) * (1.0 - smoothstep(1.35, 1.5, vRest.y)));
        reflectedLight.indirectDiffuse *= ao;
        reflectedLight.indirectSpecular *= ao * ao;
        reflectedLight.directSpecular *= smoothstep(0.15, 0.7, ao);
        reflectedLight.directDiffuse *= mix(1.0, smoothstep(0.0, 0.7, ao), 0.7);
        sheenSpecularIndirect *= ao;
      }`]],"coat")}
function px(){let i=new Ts({roughness:.06,clearcoat:1,clearcoatRoughness:.02,color:16777215});return Bn(i,{},[["#include <common>",`#include <common>
varying vec3 vEye;`],["#include <begin_vertex>",`#include <begin_vertex>
vEye = normalize(position);`]],[["#include <common>",`#include <common>
varying vec3 vEye;`],["#include <color_fragment>",`
      { // horizontally slotted pupil in a deep brown iris
        vec2 e = vEye.xy; float r = length(e);
        float pupil = smoothstep(1.08, 0.92, length(e / vec2(0.44, 0.235)));
        float a = atan(e.y, e.x);
        float fibre = 0.8 + 0.2 * sin(a * 38.0 + sin(a * 11.0) * 3.0);
        vec3 iris = mix(vec3(0.115, 0.045, 0.014), vec3(0.035, 0.014, 0.006), smoothstep(0.25, 0.74, r)) * fibre;
        vec3 c = mix(iris, vec3(0.0035, 0.004, 0.006), pupil);
        c = mix(c, vec3(0.012, 0.007, 0.005), smoothstep(0.68, 0.78, r));
        diffuseColor.rgb = vEye.z < 0.0 ? vec3(0.01) : c;
      }`]],"eye")}
var ol=class{constructor(t,e){this.group=new dn,this.uniforms=dx(e);let n=this.slots=nh();this.rest={},this.bones={};let s=[];for(let h of Ai){let[,d,u,f,_]=ai[h];for(let x of _?["R","L"]:[""]){let g=new bs;g.name=h+x,this.rest[g.name]=new D(d,u,x==="L"?-f:f),this.bones[g.name]=g,s[n[g.name]]=g}}for(let h of Ai)for(let d of ai[h][4]?["R","L"]:[""]){let u=ai[h][0],f=this.bones[h+d];if(!u){this.group.add(f),f.position.copy(this.rest[h]);continue}let _=ai[u][4]?u+d:u;this.bones[_].add(f),f.position.subVectors(this.rest[h+d],this.rest[_])}this.group.updateMatrixWorld(!0);let r=new we,o=t.position.length/3;r.setAttribute("position",new le(t.position,3)),r.setAttribute("normal",new le(t.normal,3)),r.setAttribute("mask",new le(t.mask,2)),r.setAttribute("skinIndex",new le(t.skinIndex,4)),r.setAttribute("skinWeight",new le(t.skinWeight,4)),r.setIndex(new le(t.index,1));let a=new Float32Array(o*4),l=t.normal,c=t.flow;for(let h=0;h<o;h++){let d=h*3,u=l[d+1]*c[d+2]-l[d+2]*c[d+1],f=l[d+2]*c[d]-l[d]*c[d+2],_=l[d]*c[d+1]-l[d+1]*c[d];a.set([u,f,_,1],h*4)}r.setAttribute("tangent",new le(a,4)),this.material=fx(this.uniforms),this.mesh=new dr(r,this.material),this.mesh.castShadow=this.mesh.receiveShadow=!0,this.mesh.frustumCulled=!1,this.group.add(this.mesh),this.skeleton=new fr(s),this.mesh.bind(this.skeleton,new Xt),this.#t()}#t(){let t=new _i(gn.r,48,32),e=px(),n=new _i(gn.r*1.045,32,16,0,Math.PI*2,0,Math.PI*.5);this.lidMaterial=new sn({roughness:.55,side:Le});let s=new sn({color:722951,roughness:.6});this.lids=[];let[r,o]=zs(gn.u,gn.v);for(let a of[1,-1]){let l=new dn;l.position.set(r,o,gn.z*a).sub(this.rest.head);let c=new D(ke[0]*.1+bn[0]*.16,ke[1]*.1+bn[1]*.16,a).normalize(),h=new D(ke[0],ke[1],0).multiplyScalar(a).applyAxisAngle(new D(0,0,1),.18),d=new D().crossVectors(c,h).normalize();h.crossVectors(d,c),l.quaternion.setFromRotationMatrix(new Xt().makeBasis(h,d,c)),l.add(new xe(t,e));let u=new xe(n,this.lidMaterial);l.add(u);let f=new dn;for(let _=0;_<15;_++){let x=(_/14-.5)*1.5,g=gn.r*1.04,m=.006+.004*Math.cos(x)+_%3*.001,b=new D(Math.sin(x)*g,0,Math.cos(x)*g),A=new D(Math.sin(x)*.9,0,Math.cos(x)),E=new ki(b,b.clone().addScaledVector(A,m*.6).add(new D(0,-m*.18,0)),b.clone().addScaledVector(A,m).add(new D(0,-m*.42,0)));f.add(new xe(new yr(E,5,33e-5,4),s))}u.add(f),this.bones.head.add(l),this.lids.push(u)}this.setBlink(0)}setBlink(t){for(let e of this.lids)e.rotation.x=-.38+t*1.1}setCoat(t){let e=this.uniforms;e.cBody.value.set(t.body),e.cTop.value.set(t.top),e.cBelly.value.set(t.belly),e.cPoint.value.set(t.point),e.cSkin.value.set(t.skin),e.cHoof.value.set(t.hoof),e.cMane.value.set(t.mane),e.uPoints.value=t.points,e.uBlaze.value=t.blaze,e.uDapple.value=t.dapple,e.uPinto.value=t.pinto,e.uSocks.value.set(...t.socks),this.lidMaterial.color.set(t.skin).lerp(new zt(t.body),.25)}};
var Tn=Math.PI*2;
var {sin:me,cos:_n,atan2:qr,hypot:Vs,acos:mx,PI:Xr}=Math;
var al=[{v:0,f:.55,d:.66,off:[0,.25,.5,.75],lift:[0,0],flip:[0,0],knee:0,a1:0,a2:0,p2:.1,pitch:0,pp:.12,spine:0,neck:0,head:0,nod1:0,nod2:0,low:0,load:0},{v:1.5,f:.92,d:.62,off:[0,.25,.5,.75],lift:[.055,.05],flip:[1.15,.85],knee:.85,a1:0,a2:.012,p2:.1,pitch:.008,pp:.12,spine:0,neck:-.1,head:.04,nod1:0,nod2:.05,low:.008,load:.12},{v:3.3,f:1.36,d:.41,off:[0,.5,.5,1],lift:[.13,.1],flip:[1.55,1.25],knee:1.25,a1:0,a2:.034,p2:.455,pitch:.01,pp:.12,spine:0,neck:.04,head:-.06,nod1:0,nod2:.012,low:.022,load:.26},{v:5.8,f:1.68,d:.31,off:[0,.3,.3,.58],lift:[.18,.13],flip:[1.7,1.35],knee:1.4,a1:.045,a2:0,p2:.455,pitch:.075,pp:.1,spine:.07,neck:-.1,head:.02,nod1:.09,nod2:0,low:.04,load:.34},{v:11.5,f:2.25,d:.205,off:[0,.4,.11,.52],lift:[.27,.2],flip:[1.9,1.6],knee:1.65,a1:.038,a2:0,p2:.455,pitch:.05,pp:.16,spine:.15,neck:-.34,head:.2,nod1:.11,nod2:0,low:.07,load:.42}];
var Bd=[{i:0,s:"L",hind:!0},{i:1,s:"L",hind:!1},{i:2,s:"R",hind:!0},{i:3,s:"R",hind:!1}];
var sh={stand:0,walk:1.5,trot:3.3,canter:5.8,gallop:11.5};
var ll=i=>qr(i.y,i.x);
var cl=(i,t)=>({x:i.x*_n(t)-i.y*me(t),y:i.x*me(t)+i.y*_n(t)});
var hl=i=>qr(me(i),_n(i));
var ul=class{constructor(t){this.h=t,this.t=0,this.phase=0,this.speed=0,this.target=0,this.scroll=0,this.rear=0,this.rearT=-1,this.graze=0,this.grazing=!1,this.grazeFit=1,this.look=new Et,this.lookGoal=new Et,this.nuzzle=0,this.ears=[0,0],this.earGoal=[0,0],this.earT=0,this.blinkT=2,this.swish=0,this.tailV=0,this.startle=0,this.footfalls=[],this.wasDown=[!0,!0,!0,!0],this.overreach=0,this.toes=Bd.map(()=>new D);let e=t.rest,n=(s,r)=>({x:s.x-r.x,y:s.y-r.y});this.fore={toe:{x:.541,y:0},joint:e.hoofR,fet:e.pasternR},this.hind={toe:{x:-.606,y:0},joint:e.hoofHR,fet:e.pasternHR};for(let s of[this.fore,this.hind])s.toJoint=n(s.joint,s.toe),s.toFet=n(s.fet,s.joint);this.scapV=n(e.humerusR,e.scapulaR),this.humV=n(e.radiusR,e.humerusR),this.radV=n(e.cannonR,e.radiusR),this.canV=n(e.pasternR,e.cannonR),this.femV=n(e.tibiaR,e.femurR),this.tibV=n(e.metatarsR,e.tibiaR),this.metV=n(e.pasternHR,e.metatarsR),this.v=new D,this.q=new tn,this.e=new Dn}doRear(){this.rearT<0&&(this.grazing=!1,this.target=0,this.rearT=0,this.pending=!0)}gait(){let t=0;for(;t<al.length-2&&this.speed>al[t+1].v;)t++;let e=al[t],n=al[t+1],s=Se((this.speed-e.v)/(n.v-e.v)),r={};for(let o in e)r[o]=Array.isArray(e[o])?e[o].map((a,l)=>Te(a,n[o][l],s)):Te(e[o],n[o],s);return r}update(t){let{h:e}=this,n=e.bones,s=e.rest;this.t+=t;let r=this.t,o=this.rearT>=0||this.grazing?0:this.target,a=o-this.speed,l=a>0?2.6+this.speed*.25:3.2+this.speed*.35;this.speed+=Se(a,-l*t,l*t),o===0&&this.speed<.004&&(this.speed=0);let c=this.gait(),h=this.speed,d=He(0,.9,h),u=He(3.6,10,h),f=this.phase=ih(this.phase+c.f*t*(h>0?1:0));if(this.scroll+=h*t,this.run=u,this.rearT>=0&&h<.05){this.rearT+=t;let V=this.rearT;this.rear=He(0,.85,V)*(1-He(2.15,3.05,V)),this.dip=me(Se(V/.35)*Xr)*.04,V>3.05&&(this.rearT=-1,this.rear=0,this.dip=0,this.footfalls.push({leg:1,x:.5,z:-.15,power:1},{leg:3,x:.5,z:.15,power:1}))}this.graze=Hs(this.graze,this.grazing&&h<.1&&this.rearT<0?1:0,2.4,t),this.graze<.001&&(this.graze=0);let _=this.rear,x=He(0,1,this.graze),g=(1-d)*(1-_),m=Te(.2,1,u),b=me(r*Tn*m);e.uniforms.uBreath.value=(.5+.5*b)*Te(.007,.013,u),e.uniforms.uTime.value=r;let A=c.a1*_n(Tn*(f-.9))+c.a2*_n(2*Tn*(f-c.p2)),E=c.pitch*_n(Tn*(f-c.pp))-x*.085+_*.92+_*.03*me(r*5),T=g*me(r*.55)*.01+d*(1-u)*.012*me(Tn*f),M=this.v.set(s.femurR.x-.21*_+g*me(r*.43)*.004,s.femurR.y+A-c.low-.085*_-(this.dip||0)-x*.012,T),p=_n(E),v=me(E),C=s.body.x-s.femurR.x,R=s.body.y-s.femurR.y,L=Te(C-(C*p-R*v),0,_),N=Te(R-(C*v+R*p),0,_);n.body.position.set(M.x+C*p-R*v+L,M.y+C*v+R*p+N,M.z),n.body.rotation.set(T*-.9+d*(1-u)*.018*me(Tn*f+.6),d*(1-u)*.012*_n(Tn*f),E);let P=c.spine*_n(Tn*(f-.88));n.pelvis.rotation.set(d*(1-u)*.03*me(Tn*f),0,P*.8+_*.1),n.chest.rotation.set(0,0,-P*.22+_*.05),this.look.x=Hs(this.look.x,this.lookGoal.x,3.2,t),this.look.y=Hs(this.look.y,this.lookGoal.y,3.2,t),this.nuzzle=Hs(this.nuzzle,0,1.1,t);let F=(1-x)*(1-.75*u)*(1-.7*_),O=this.look.x*F,k=this.look.y*F,H=c.nod1*_n(Tn*(f-.62))+c.nod2*_n(2*Tn*(f-.3)),J=g*(1-x)*(me(r*.37)*.028+me(r*.83+1)*.012)+b*.004,Y=this.nuzzle*me(r*7)*.07,$=c.neck-H-E*.55*(1-_)+J-_*.42,ht=x*me(r*6.2)*.012,K=x*this.grazeFit,st=(V,j,it,rt=0)=>n[V].rotation.set(rt,it,j,"YZX");if(st("neck1",$*.4+k*.18-K*.98,O*.16),st("neck2",$*.32+k*.18-K*.7,O*.2),st("neck3",$*.2+k*.16-K*.28-_*.1,O*.22),st("neck4",$*.08+k*.14-K*.06-_*.12,O*.2+x*me(r*.7)*.1),st("head",c.head+H*.55+k*.34+K*1.42+Y+ht+_*.12,O*.22,O*-.1+Y*.5),this.earT-=t,this.earT<0){this.earT=.7+Math.random()*2.8;let V=Math.random()*3|0,j=(Math.random()-.35)*1.3;V!==1&&(this.earGoal[0]=j),V!==0&&(this.earGoal[1]=j),Math.random()<.35&&(this.earGoal=[0,0])}for(let V of[0,1]){let j=Te(this.earGoal[V],-.15,Se(this.nuzzle*2))*(1-u*.8)+u*.35;this.ears[V]=Hs(this.ears[V],j,9,t);let it=V?-1:1,rt=this.ears[V],pt=u*.55+_*.55;n[V?"earL":"earR"].rotation.set(it*(.05+Math.max(0,rt)*.15),-it*rt*.95,pt+Math.max(0,rt)*.18,"ZYX")}this.blinkT-=t,this.blinkT<-.26&&(this.blinkT=1.6+Math.random()*4.5);let G=this.blinkT<0?me(Se(-this.blinkT/.26)*Xr):0;e.setBlink(Math.max(G,x*.22)),g>.5&&Math.random()<t*.22&&(this.swish=1),this.swish=Math.max(0,this.swish-t*.75);let ut=me(this.swish*11)*He(0,.5,this.swish)*.75,Mt=-(.42*u+.18*He(2,4,h)+.3*_);st("tail1",Mt+me(Tn*f)*.05*d,ut*.5+me(r*.9)*.04),st("tail2",Mt*.6,ut*.8),st("tail3",Mt*.5,ut*.9),n.body.updateWorldMatrix(!0,!1),n.chest.updateWorldMatrix(!1,!1),n.pelvis.updateWorldMatrix(!1,!1),this.overreach=0;let z=h*c.d/c.f;for(let V of Bd)this.#t(V,c,z,d,u,_,x,E);if(e.group.updateMatrixWorld(!0),x>.6){let V=this.v.set(1.448,1.475,0).sub(s.head).applyMatrix4(n.head.matrixWorld);this.muzzleY=V.y,this.grazeFit=Se(this.grazeFit+(V.y-.045)*t*2.5,.7,1.5)}}#t(t,e,n,s,r,o,a,l){let{h:c}=this,h=c.bones,d=c.rest,{s:u,hind:f}=t,_=u==="R"?1:-1,x=f?1:0,g=f?this.hind:this.fore,m=e.d,b=ih(this.phase-e.off[t.i]),A=e.flip[x],E=s*(f?.62:.55),T=f?Te(0,.05,s):Te(0,.04,s)+.05*r,M,p=0,v=0,C=0,R=0,L=b<m||n<.02;if(b<m){let it=b/m;M=n*(.5-it),v=E*He(.7,1,it),R=e.load*me(it*Xr)}else{let it=(b-m)/(1-m),rt=-Math.min(n*(1-m)/m,n*.95),pt=it*it,Pt=pt*it;M=-(2*Pt-3*pt+1)*n/2+(Pt-2*pt+it)*rt+(3*pt-2*Pt)*n/2+(Pt-pt)*rt;let gt=me(Xr*Math.pow(it,f?.85:.8))**2;p=e.lift[x]*me(Xr*Math.pow(it,.85))**1.5,v=it<.26?Te(E,A,He(0,.26,it)):Te(A,0,He(.3,.92,it))-.1*s*He(.6,.86,it)*(1-He(.88,1,it)),C=e.knee*gt}L!==this.wasDown[t.i]&&(L&&s>.3&&this.footfalls.push({leg:t.i,x:g.toe.x+T+M,z:_*d[f?"hoofHR":"hoofR"].z,power:.25+.75*r}),this.wasDown[t.i]=L),f||(M+=a*(_>0?-.16:.3));let N=d[f?"hoofHR":"hoofR"].z*_,P=this.v.set(g.toe.x+T+M,p,N*(1-.3*r-.08*s));this.toes[t.i].copy(P);let F=f?h.pelvis:h.chest,O=f?d.pelvis:d.chest;F.worldToLocal(P);let k=P.x+O.x,H=P.y+O.y,J=P.z,Y=l+F.rotation.z,$=-v-Y,ht=R;if(!f&&o>0){let it=this.t*6.5+(_>0?0:2.4),rt=me(it);k=Te(k,.7+.1*rt,o),H=Te(H,.52+.1*_n(it),o),J=Te(J,N*.95,o),$=Te($,-1.55+.3*rt,o),C=Te(C,1.75-.35*rt,o)}let K=cl(g.toJoint,$),st=cl(g.toFet,$+ht),G=f?d.femurR:d.scapulaR,ut=J-N,Mt=G.y-(H+K.y+st.y),z=qr(ut,Mt),V=k+K.x+st.x,j=G.y-Vs(Mt,ut);if(f){let it={x:this.femV.x+this.metV.x,y:this.femV.y+this.metV.y},rt=this.#e(d.femurR.x,d.femurR.y,V,j,Vs(it.x,it.y),Vs(this.tibV.x,this.tibV.y),1),pt=hl(rt.a-ll(it)),Pt=hl(rt.b-ll(this.tibV));h["femur"+u].rotation.set(-z,0,pt,"XYZ"),h["tibia"+u].rotation.z=Pt-pt,h["metatars"+u].rotation.z=pt-Pt,h["hock"+u].rotation.z=(pt-Pt)/2,h["pasternH"+u].rotation.z=$+ht-pt,h["hoofH"+u].rotation.z=-ht}else{let it=Se((V-this.fore.fet.x)*.3,-.17,.2)+o*.1,rt=cl(this.scapV,it),pt=d.scapulaR.x+rt.x,Pt=d.scapulaR.y+rt.y,gt=cl(this.canV,-C),It={x:this.radV.x+gt.x,y:this.radV.y+gt.y},Ot=this.#e(pt,Pt,V,j,Vs(this.humV.x,this.humV.y),Vs(It.x,It.y),-1),he=hl(Ot.a-ll(this.humV)),Kt=hl(Ot.b-ll(It));h["scapula"+u].rotation.set(-z,0,it,"XYZ"),h["humerus"+u].rotation.z=he-it,h["radius"+u].rotation.z=Kt-he,h["cannon"+u].rotation.z=-C,h["carpus"+u].rotation.z=-C/2,h["pastern"+u].rotation.z=$+ht-(Kt-C),h["hoof"+u].rotation.z=-ht}}#e(t,e,n,s,r,o,a){let l=n-t,c=s-e,h=Vs(l,c),d=Se(h,Math.abs(r-o)*1.001,(r+o)*.9995);this.overreach=Math.max(this.overreach,h-d);let u=qr(c,l)+a*mx(Se((r*r+d*d-o*o)/(2*r*d),-1,1)),f=l/h*d,_=c/h*d;return{a:u,b:qr(_-r*me(u),f-r*_n(u))}}};
var Ke=14;
var dl=15;
var gx=`
  attribute vec4 strand;   // guide A, guide B, blend, length fraction
  attribute vec4 fluff;    // offset x,y,z, random
  attribute vec2 ribbon;   // along 0..1, side \xB11
  uniform highp sampler2D uGuides; uniform float uWidth, uPixel;
  varying vec3 vTan; varying vec2 vRib; varying float vRnd;
  vec3 hairNode(float g, int i) { return texelFetch(uGuides, ivec2(clamp(i, 0, ${Ke-1}), int(g)), 0).xyz; }
  vec3 hairSpline(float g, float t, out vec3 tan) {
    float x = t * ${(Ke-1).toFixed(1)}; int i = int(min(floor(x), ${(Ke-2).toFixed(1)})); float f = x - float(i);
    vec3 b = hairNode(g, i), c = hairNode(g, i + 1);
    vec3 a = i > 0 ? hairNode(g, i - 1) : 2.0*b - c, d = i < ${Ke-2} ? hairNode(g, i + 2) : 2.0*c - b;
    vec3 k1 = 0.5*(c - a), k2 = a - 2.5*b + 2.0*c - 0.5*d, k3 = 0.5*(d - a) + 1.5*(b - c);
    tan = k1 + 2.0*k2*f + 3.0*k3*f*f;
    return b + f*(k1 + f*(k2 + f*k3));
  }
  vec3 hairPoint(out vec3 tan) {
    float t = ribbon.x * strand.w; vec3 ta, tb;
    vec3 a = hairSpline(strand.x, t, ta), b = hairSpline(strand.y, t, tb);
    tan = normalize(mix(ta, tb, strand.z) + vec3(1e-5));
    float r = fluff.w * 6.2831, open = 0.35 + 0.65 * t;
    vec3 wave = vec3(sin(t*9.0 + r), sin(t*7.0 + r*2.3), cos(t*8.0 + r*1.7)) * 0.006 * t;
    return mix(a, b, strand.z) + fluff.xyz * open + wave;
  }`;
var _x=`
  vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
  {
    vec3 tv = mat3(modelViewMatrix) * hairTan; vec2 sd = normalize(vec2(-tv.y, tv.x) + 1e-5);
    float taper = (1.0 - 0.82 * ribbon.x * ribbon.x) * smoothstep(-0.04, 0.06, ribbon.x);
    float w = uWidth * (0.7 + 0.6 * fluff.w) * taper;
    if (projectionMatrix[3][3] == 0.0) w = max(w, -mvPosition.z * uPixel * 0.55);
    mvPosition.xy += sd * ribbon.y * w;
  }
  gl_Position = projectionMatrix * mvPosition;`;
var fl=class{constructor(t,e){this.horse=t,this.guides=[],this.strands=[],this.pos=t.mesh.geometry.attributes.position,this.time=0,this.#e();let n=this.guides.length;this.data=new Float32Array(n*Ke*4),this.texture=new pi(this.data,Ke,n,on,Je),this.x=new Float64Array(n*Ke*3),this.old=new Float64Array(n*Ke*3),this.u={uGuides:{value:this.texture},uWidth:{value:.00135},uPixel:{value:.001},uSun:{value:e},cRoot:{value:new zt},cTip:{value:new zt}},this.#r(),this.reset()}setColor(t,e){this.u.cRoot.value.set(t),this.u.cTip.value.set(e)}#t(t){let e=1e9,n=0,s=this.pos.array;for(let a=0;a<s.length;a+=3){let l=(s[a]-t[0])**2+(s[a+1]-t[1])**2+(s[a+2]-t[2])**2;l<e&&(e=l,n=a/3)}let{skinIndex:r,skinWeight:o}=this.horse.mesh.geometry.attributes;return[0,1,2,3].map(a=>[r.array[n*4+a],o.array[n*4+a]]).filter(a=>a[1]>0)}#e(){let t=$i(42),e=d=>{d.bind=this.#t(d.root),d.m=new Xt,d.inv=new Xt,this.guides.push(d)},n=(d,u,f,_,x,g)=>this.strands.push({a:d,b:u,mix:f,len:_,off:x,seed:g}),s=d=>En.map((u,f)=>f).filter(u=>En[u].d(...d)<.3&&!En[u].hoof),r=46;for(let d=0;d<r;d++){let u=Te(.205,.925,d/(r-1)),f=rl.axisPoint(u),_=rl.top(u)-.006,x=[f.x+f.nx*_,f.y+f.ny*_,.006],g=Te(.215,.285,He(0,.45,d/r))*(.9+.2*t())*(1-.25*He(.85,1,d/r));e({kind:0,root:x,len:g,up:[f.nx*.55,f.ny*.55,.85],fall:[-.1+(t()-.5)*.1,-1,.22],hold:.3,list:s([x[0],x[1]-.12,.08])})}for(let d=0;d<5200;d++){let u=t()*(r-1.001),f=Math.round(u*2.2)/2.2;u=Se(Te(u,f,.55),0,r-1.001);let _=u|0;n(_,_+1,u-_,.5+.5*Math.pow(t(),.55),[(t()-.5)*.022,(t()-.5)*.01,(t()-.45)*.022],t())}let o=9,a=this.guides.length;for(let d=0;d<o;d++){let u=d/(o-1)-.5,f=zs(.022+.01*Math.abs(u),.036,u*.05);e({kind:1,root:f,len:.255*(.85+.25*t())*(1-Math.abs(u)*.9),up:[bn[0]*.5+ke[0],bn[1]*.5+ke[1],u*.35+.05],fall:[ke[0]*.9,ke[1]*.9,u*.18+.05],hold:.42,list:s(zs(.1,.05,0))})}for(let d=0;d<620;d++){let u=t()*(o-1.001),f=u|0;n(a+f,a+f+1,u-f,.3+.7*t(),[(t()-.5)*.022,(t()-.5)*.01,(t()-.5)*.02],t())}let l=this.guides.length,c=[[-.8,1.44,.034],[-.842,1.405,.033],[-.88,1.345,.03],[-.9,1.27,.025],[-.906,1.19,.018],[-.906,1.14,.008]],h=6;c.forEach(([d,u,f],_)=>{for(let x=0;x<h;x++){let g=(x/(h-1)-.5)*2.9,m=Math.cos(g),b=Math.sin(g),A=[d-m*f*.85,u+m*f*.35,b*f];e({kind:2,root:A,len:(u-.4)*(.93+.12*t()),up:[-.55*m-.25,-.35,b*.45],fall:[-.1*m,-1,b*.05],hold:.22,list:s([d+.06,u-.25,.06])})}});for(let d=0;d<4600;d++){let u=Math.min(c.length-1,t()*c.length|0),f=t()*(h-1.001),_=l+u*h+(f|0),x=Math.min(c.length-1,u+1),g=l+x*h+Math.min(h-1,(f|0)+(t()<.5?0:1));n(_,g,t(),.42+.58*Math.pow(t(),.7),[(t()-.5)*.03,(t()-.5)*.02,(t()-.5)*.034],t())}}#r(){let t=this.strands.length,e=dl+1,n=t*e*2,s=new Float32Array(n*4),r=new Float32Array(n*4),o=new Float32Array(n*2),a=new Uint32Array(t*dl*6),l=0,c=0;for(let f of this.strands){let _=l;for(let x=0;x<e;x++)for(let g of[-1,1])s.set([f.a,f.b,f.mix,f.len],l*4),r.set([...f.off,f.seed],l*4),o.set([x/dl,g],l*2),l++;for(let x=0;x<dl;x++){let g=_+x*2;a.set([g,g+1,g+2,g+1,g+3,g+2],c),c+=6}}let h=new we;h.setAttribute("position",new le(new Float32Array(n*3),3)),h.setAttribute("normal",new le(new Float32Array(n*3).fill(.577),3)),h.setAttribute("strand",new le(s,4)),h.setAttribute("fluff",new le(r,4)),h.setAttribute("ribbon",new le(o,2)),h.setIndex(new le(a,1));let d=[["#include <common>",`#include <common>
`+gx],["#include <begin_vertex>","vec3 hairTan; vec3 transformed = hairPoint(hairTan); vTan = mat3(modelMatrix) * hairTan; vRib = ribbon; vRnd = fluff.w;"],["#include <project_vertex>",_x]],u=Bn(new sn({roughness:1,side:Le}),this.u,d,[["#include <common>",`#include <common>
        uniform vec3 uSun, cRoot, cTip; varying vec3 vTan; varying vec2 vRib; varying float vRnd; vec3 hT, hL;`],["#include <color_fragment>",`
        diffuseColor.rgb = mix(cRoot, cTip, smoothstep(0.15, 1.0, vRib.x) * (0.35 + 0.65 * vRnd));
        diffuseColor.rgb *= (0.62 + 0.70 * fract(vRnd * 17.31)) * mix(0.55, 1.0, smoothstep(0.0, 0.25, vRib.x));`],["#include <normal_fragment_maps>",`
        hT = normalize(mat3(viewMatrix) * vTan); hL = normalize(mat3(viewMatrix) * uSun);
        { // the lit normal of a fibre is the light direction with the fibre axis removed
          vec3 V = normalize(vViewPosition), nl = hL - hT * dot(hL, hT), nv = V - hT * dot(V, hT);
          normal = normalize(normalize(nl + 1e-4) * 0.62 + normalize(nv + 1e-4) * 0.55);
        }`],["#include <aomap_fragment>",`
        {
          float occ = mix(0.45, 0.9, smoothstep(0.0, 0.5, vRib.x)) * (0.6 + 0.4 * vRnd);
          reflectedLight.indirectDiffuse *= occ; reflectedLight.indirectSpecular *= occ * 0.4;
          #if NUM_DIR_LIGHTS > 0
            // Marschner-style twin highlights, scaled by however much sun survived the shadow map
            float lit = dot(reflectedLight.directDiffuse, vec3(1.0)) / max(dot(diffuseColor.rgb, vec3(1.0)) * RECIPROCAL_PI, 1e-4);
            vec3 Hh = normalize(hL + normalize(vViewPosition)); float th = dot(hT, Hh) + (vRnd - 0.5) * 0.30;
            float s1 = pow(max(0.0, 1.0 - (th - 0.07) * (th - 0.07)), 110.0), s2 = pow(max(0.0, 1.0 - (th + 0.10) * (th + 0.10)), 26.0);
            reflectedLight.directSpecular = lit * (vec3(0.011) * s1 * (0.4 + 1.2 * fract(vRnd * 7.7)) + (diffuseColor.rgb * 0.34 + 0.0008) * s2);
          #endif
        }`]],"hair");this.mesh=new xe(h,u),this.mesh.frustumCulled=!1,this.mesh.castShadow=this.mesh.receiveShadow=!0,this.mesh.customDepthMaterial=Bn(new ws({side:Le}),this.u,d,null,"hairDepth")}#n(){let{skeleton:t}=this.horse,e=t.bones,n=this.tmp||=new Xt;for(let s of this.guides){let r=s.m.elements;r.fill(0);for(let[o,a]of s.bind){n.multiplyMatrices(e[o].matrixWorld,t.boneInverses[o]);for(let l=0;l<16;l++)r[l]+=n.elements[l]*a}s.inv.copy(s.m).invert()}}hang(){let t=new Int16Array(this.x.length),e=new D;this.guides.forEach((n,s)=>{for(let r=0;r<Ke;r++){let o=(s*Ke+r)*3;e.fromArray(this.x,o).applyMatrix4(n.inv).multiplyScalar(1e4),t[o]=e.x,t[o+1]=e.y,t[o+2]=e.z}});return t}reset(anew=!1){this.horse.group.updateMatrixWorld(!0),this.#n();
  // How a mane and tail hang at rest was worked out once (tools/hang.py): put it on him as it is. Settling it afresh freezes the game for a third of a second.
  if(!anew&&HANG.length===this.x.length){let e=new D;this.guides.forEach((n,s)=>{for(let r=0;r<Ke;r++){let o=(s*Ke+r)*3;e.fromArray(HANG,o).multiplyScalar(1e-4).applyMatrix4(n.m).toArray(this.x,o)}}),this.old.set(this.x),this.clear?.fill(0),this.rest?.fill(0),this.#s();return}
  let t=new D,e=new D,n=new D;this.guides.forEach((s,r)=>{t.set(...s.root);let o=s.len/(Ke-1);for(let a=0;a<Ke;a++){let l=(r*Ke+a)*3;n.copy(t).applyMatrix4(s.m),this.x.set([n.x,n.y,n.z],l),this.old.set([n.x,n.y,n.z],l),e.set(...s.up).normalize().lerp(n.set(...s.fall).normalize(),He(0,s.kind===2?5:4,a)).normalize(),t.addScaledVector(e,o)}});for(let s=0;s<240;s++)this.#i(1/120,0,!1);this.#s()}update(t,e){this.tick=(this.tick|0)+1;this.#n();let n=Se(Math.ceil(t*120),1,5);for(let s=0;s<n;s++)this.#i(t/n,e,!0,s===n-1);this.#s()}#i(t,e,n=!0,s=!0){let{x:r,old:o}=this,a=new D,l=new D,c=new D;n&&(this.time+=t);let h=this.time;this.guides.forEach((d,u)=>{let f=d.len/(Ke-1),_=u*Ke*3,x=Math.exp(-t*(d.kind===2?2.6:5)),g=.35+.45*Math.sin(h*.7+u*.05)+.25*Math.sin(h*2.3+u*.4),m=-e*.85-g*.5,b=g*.35+Math.sin(h*3.1+u*.7)*.05*e,A=e*.1*(1+Math.sin(h*9+u*1.3)*.7),E=d.kind===2?1.55:1.15,T=t*t;c.set(...d.root).applyMatrix4(d.m),r[_]=c.x,r[_+1]=c.y,r[_+2]=c.z;for(let M=1;M<Ke;M++){let p=_+M*3;for(let v=0;v<3;v++){let C=Se(r[p+v]-o[p+v],-.1,.1)*x;o[p+v]=r[p+v],r[p+v]+=C+(v===0?m*E:v===1?A*E-9.81:b*E)*T}}c.set(r[_],r[_+1],r[_+2]);for(let M=1;M<6;M++){a.set(...d.up).normalize().lerp(l.set(...d.fall).normalize(),He(0,4,M-1)).transformDirection(d.m),c.addScaledVector(a,f);let p=_+M*3,v=d.hold*Math.pow(.52,M-1)*Math.min(1,t*120);r[p]+=(c.x-r[p])*v,r[p+1]+=(c.y-r[p+1])*v,r[p+2]+=(c.z-r[p+2])*v}for(let M=0;M<3;M++){for(let p=1;p<Ke;p++){let v=_+p*3,C=v-3,R=r[v]-r[C],L=r[v+1]-r[C+1],N=r[v+2]-r[C+2],P=Math.hypot(R,L,N)||1e-6,F=(P-f)/P,O=p===1?0:.35,k=1-O;r[v]-=R*F*k,r[v+1]-=L*F*k,r[v+2]-=N*F*k,O&&(r[C]+=R*F*O,r[C+1]+=L*F*O,r[C+2]+=N*F*O)}M===1&&s&&this.#o(d,_,!n||(u+(this.tick|0))%(this.share||1)===0)}})}#o(t,e,turn=!0){let{x:n,old:s}=this,r=this.cp||=new D,o=t.list,a=o.length,l=.004,c=(h,d,u)=>ks(h,d,Math.abs(u),o,a);let clear=this.clear||=new Uint8Array(this.x.length/3),rest=this.rest||=new Float32Array(this.x.length/3*5);for(let h=2;h<Ke;h++){let d=e+h*3,q=d/3*5;if(!turn){if(!rest[q+4])continue;r.set(n[d],n[d+1],n[d+2]).applyMatrix4(t.inv);let k=Math.min(.03,rest[q+3]-rest[q]*r.x-rest[q+1]*r.y-rest[q+2]*r.z);if(k<=0)continue;r.x+=rest[q]*k,r.y+=rest[q+1]*k,r.z+=rest[q+2]*k,r.applyMatrix4(t.m),n[d]=r.x,n[d+1]=r.y,n[d+2]=r.z;for(let A=0;A<3;A++)s[d+A]+=(n[d+A]-s[d+A])*.35;continue}rest[q+4]=0;if(clear[d/3]>0){clear[d/3]--;continue}r.set(n[d],n[d+1],n[d+2]).applyMatrix4(t.inv);let u=.007+.005*Math.min(1,h/5),f=c(r.x,r.y,r.z);if(f>=u){clear[d/3]=Math.min(6,(f-u)/.035|0);continue}let _=c(r.x+l,r.y,r.z)-f,x=c(r.x,r.y+l,r.z)-f,g=c(r.x,r.y,r.z+l)-f,m=Math.hypot(_,x,g)||1,b=Math.min(u-f,.03)/m;r.x+=_*b,r.y+=x*b,r.z+=g*b;rest[q]=_/m,rest[q+1]=x/m,rest[q+2]=g/m,rest[q+3]=(_*r.x+x*r.y+g*r.z)/m,rest[q+4]=1;r.applyMatrix4(t.m),n[d]=r.x,n[d+1]=r.y,n[d+2]=r.z;for(let A=0;A<3;A++)s[d+A]+=(n[d+A]-s[d+A])*.35}}#s(){let{x:t,data:e}=this;for(let n=0,s=0;s<t.length;n+=4,s+=3)e[n]=t[s],e[n+1]=t[s+1],e[n+2]=t[s+2],e[n+3]=1;this.texture.needsUpdate=!0}};
var rh={bay:{label:"Bay",body:"#5d3a26",top:"#432716",belly:"#8d6039",point:"#0d0a09",points:1,mane:"#0c0909",tip:"#2a1a12",skin:"#1a1615",hoof:"#2b2622",blaze:.55,socks:[0,0,.2,0],dapple:0,pinto:0},chestnut:{label:"Chestnut",body:"#794a32",top:"#603825",belly:"#9a6c4e",point:"#6b412c",points:.5,mane:"#5f3a27",tip:"#8f6548",skin:"#3a2520",hoof:"#6e5845",blaze:1,socks:[0,.24,.36,.4],dapple:0,pinto:0},black:{label:"Black",body:"#14100f",top:"#0c0a0a",belly:"#1f1815",point:"#090808",points:1,mane:"#070606",tip:"#17110e",skin:"#121011",hoof:"#201d1b",blaze:0,socks:[0,0,0,0],dapple:0,pinto:0},grey:{label:"Dapple grey",body:"#8b8b8d",top:"#717275",belly:"#b9b8b6",point:"#2e2d30",points:.85,mane:"#8d8c8d",tip:"#d2d0cc",skin:"#2a2829",hoof:"#37322f",blaze:0,socks:[0,0,0,0],dapple:1,pinto:0},palomino:{label:"Palomino",body:"#ab8862",top:"#94714d",belly:"#ccb08c",point:"#b3936e",points:.3,mane:"#c9bda6",tip:"#ddd3c0",skin:"#4a3831",hoof:"#7a6450",blaze:.8,socks:[.22,0,.34,.3],dapple:.22,pinto:0},pinto:{label:"Pinto",body:"#5c341e",top:"#422516",belly:"#7a4f31",point:"#1a100c",points:.6,mane:"#1b110d",tip:"#3a241a",skin:"#3b2b28",hoof:"#7c6a58",blaze:1,socks:[.72,.68,.6,.64],dapple:0,pinto:1}};
export {ol as Horse, ul as Move, fl as Hair, rh as coats, Ud as buildBody, Od as noise, ai as joints, Ai as order};
