import * as T from 'three';
import {ground,solid,passage,trailDistance,ramp} from './valley.js';
import {builder} from './scenery.js';
import {local,motes,turbulence} from './effects.js';

const {sin,cos,abs,PI}=Math;

// Beds share a dip but fracture independently. Cut back the joints between
// layers, tilt their ends and break the exposed top into lichen-covered shelves.
function outcrop(site,r) {
  const vertices=[],colors=[],indices=[];
  function bed(x,y,z,w,h,d,wet=0,moss=0) {
    const start=vertices.length/3;
    const rock=new T.Color(0x665b52).lerp(new T.Color(0xa89880),r())
      .lerp(new T.Color(0x35454a),wet);
    const tilt=(r()-.35)*.21,az=r()*.54,cut=r()*.32;
    for(let i=0;i<9;i++) {
      const a=az+i*2*PI/9;
      const u=w*cos(a)*(.78+r()*.26),v=d*sin(a)*(.84+r()*.17);
      const slope=tilt*u+v*.086;
      for(const [k,f,shade] of [[.76,0,.4],[1,.19,.86],[1,.8,1],[.72,1,1.16]]) {
        vertices.push(x+u*k+h*(f-.4)*cut,y+h*(f-.5)+slope+.12*h*(r()-.5),z+v*(k+r()*.15));
        const c=rock.clone().multiplyScalar(shade);
        if(f>.7)c.lerp(new T.Color(0x617235),moss*(f===1?1:.42));
        colors.push(c.r,c.g,c.b);
      }
      const a0=start+i*4,b=start+(i+1)%9*4;
      for(let j=0;j<3;j++)indices.push(a0+j,a0+j+1,b+j,b+j,a0+j+1,b+j+1);
      if(i>0 && i<8)indices.push(start+3,b+3,a0+3,start,a0,b);
    }
  }
  function finish() {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setIndex(indices);g.computeVertexNormals();
    const mat=new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide});
    mat.onBeforeCompile=sh=>{
      sh.vertexShader='varying vec3 p;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\np=position;');
      sh.fragmentShader='varying vec3 p;\n'+turbulence+sh.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 plane=vec2(p.x+.8*p.z,p.y+.12*p.x+.06*p.z);
        float v=clouds(plane*.78)+.4*clouds(plane*4.7);
        float layer=clouds(vec2(plane.x*.35,plane.y*5.+v));
        diffuseColor.rgb*=.48+.46*v+.41*layer+.13*clouds(plane*24.);
        diffuseColor.rgb*=mix(vec3(.53,.68,.69),vec3(1.),smoothstep(.1,3.,p.y+v));
      `).replace('#include <opaque_fragment>',`
        outgoingLight+=vec3(.14,.185,.195)*diffuseColor.rgb*(1.-smoothstep(-5.,9.,p.z));
        #include <opaque_fragment>`);
    };
    const mesh=local(site,g,mat);
    mesh.layers.enable(1);mesh.castShadow=mesh.receiveShadow=true;
  }
  return {bed,finish};
}

function curtain(site,r) {
  const flow={value:0},fade={value:1},light={value:1};
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,depthWrite:false});
  mat.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,{flow,fade,light});
    sh.vertexShader='varying vec3 fall;uniform float flow;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;
      fall=position;
      transformed.z+=.14*sin(position.y*.58+position.x*2.1+flow*9.);
    `);
    sh.fragmentShader='varying vec3 fall;uniform float flow,fade,light;\n'+turbulence+
      sh.fragmentShader.replace('#include <opaque_fragment>',`
        // Elapsed fall time from the brink. Streaks accelerate and stretch.
        float elapsed=sqrt(max(.01,(54.-fall.y)*.204));
        float x=fall.x+.18*sin(elapsed*5.+fall.x*.8)+.12*clouds(vec2(elapsed*3.,flow));
        vec2 p=vec2(x,(elapsed-flow)*4.);
        float channel=clouds(vec2(x*1.17,.14*flow));
        float air=clouds(p*vec2(2.4,1.3))*.54+clouds(p*vec2(9.,3.))*.31+.15*clouds(p*vec2(28.,7.));
        float white=smoothstep(.13,.86,air*.77+channel*.52+(1.-smoothstep(0.,9.,fall.y))*.2);
        outgoingLight=light*mix(vec3(.07,.31,.35),vec3(1.58,1.94,2.),white*white);
        float edge=smoothstep(0.,.78,fall.z-8.5);
        diffuseColor.a=fade*smoothstep(.12,.69,channel*.58+air*.77)*(.46+white*.52)*mix(.8,1.,edge);
        #include <opaque_fragment>`);
  };
  const pos=[],indices=[];
  for(const [center,span,offset] of [[4.5,6.3,0],[-3.3,1.15,-.72],[13,1.42,-1],[7,4.5,1.18],[1,.72,1.35]]) {
    const start=pos.length/3;
    for(let i=0;i<=42;i++)for(let j=0;j<=40;j++) {
      const f=i/42,x=(j/20-1)*span,c=center+x;
      pos.push(c+x*f*.083,54-56*f*f,3.4+10.4*f+offset+.31*sin(c*1.47)+.17*sin(c*4.1)+.15*r());
      const a=start+i*41+j;
      if(i<42 && j<40)indices.push(a,a+41,a+1,a+1,a+41,a+42);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(indices);
  const mesh=local(site,g,mat);mesh.renderOrder=3;mesh.layers.enable(1);
  return (t,now,x,z)=>{
    flow.value=t;light.value=.04+.96*now.day*Math.min(1,.35+.65*now.day);
    fade.value=.16+.84*ramp(2,10,Math.hypot(x-486,z+2034));
  };
}

export function falls(site,r) {
  const cliff=outcrop(site,r),{bed}=cliff;
  const props=builder(site);
  for(let j=0;j<51;j++) {
    const z=-j*3,x=passage(z-2040)-480,y=ground(x+480,z-2040);
    bed(x,y+9+r(),z,14,5,6,.84);
    for(const side of [-1,1]) {
      const u=x+side*(6.65+r());
      bed(u,y+3,z,3.6,11,4,.71,.7);
      solid(site,u,z,5.5,3.4);
      for(let i=0;i<9;i++) {
        const s=.08+r()**3*.66;
        props.part(s>.36?'boulder':'cobble',x+side*(3+r()),y+.06,z+r()*2,s,s*.83,s*1.6,0x5f6c68,0,r()*6);
      }
    }
  }
  // Retreating buttresses at the mouth leave a dry shelf behind the water.
  for(let j=-10;j<=10;j++) {
    const x=j*6.8+5,inside=abs(j)<2;
    let y=inside?8:-5;
    const cap=inside?50:51+sin(j*2)*6+r()*12;
    while(y<cap) {
      const h=1.3+r()*5.6,z=inside?-2:2.5-y*.088+2*sin(j*2.3);
      const wet=ramp(23,7,abs(x-5));
      bed(x+r()*2-1,y+h*.45,z,5+r()*3,h*1.35,inside?6:7+r()*3,wet,r()**2);
      if(!inside && y>4) {
        const u=x+r()*6-3,v=z+7;
        bed(u,y,v,3+r()*4,.55+r(),1+r()*2,wet,r()*.96);
        for(let i=0;i<12;i++) {
          const s=.16+r()*.42;
          props.part('rock',u+r()*5-2.5,y+.36,v+r(),s*1.8,s,s,i%3?0x536431:0x7c8837,0,r()*3);
        }
      }
      y+=h;
    }
    if(inside)bed(x,51,-1,7,5,6,.8,.55);
  }
  for(let j=0;j<620;j++) {
    const a=r()*PI*2,d=21+r()*9,x=d*cos(a),z=26+d*sin(a);
    const u=x+480,v=z-2040;
    if(z<11 || abs(x)<6 && z>36 || trailDistance(u,v)<4)continue;
    const y=ground(u,v),s=.08+r()**4*(z<32?2.1:.94);
    if(y<-1.65)continue;
    bed(x,y,z,s*1.5,s*1.75,s,.72,r());
    if(s>.43)solid(site,x,z,2*s,1.45*s,s);
    if(s>.6)for(let k=0;k<12;k++)
      props.part('pole',x+s*sin(k),y+s*.52,z+s*cos(k),.07,s*.86,.06,0x728339,sin(k)*.45);
  }
  cliff.finish();props.finish(true);
  const stream=curtain(site,r);
  const mist=[],drops=[];
  for(let i=0;i<940;i++) {
    const x=r()*19-5,z=12+r()*4;
    if(i<112)mist.push([x,-.94,z,1.4+r()*3,1+r()*2,r()*97]);
    drops.push([x,-1,z,.018+r()*.054,.046+r()*.096,r()*89]);
  }
  const vapour=motes(site,mist,`
    float age=fract(k+t*.39);
    p+=vec3(sin(k)*age*3.,age*(3.+sin(k)*2.),age*6.);
    scale*=.62+age;
    opacity*=sin(age*3.14);
  `,'f*f');
  const spray=motes(site,drops,`
    float age=fract(k+t*(.67+.27*sin(k)));
    p+=vec3(sin(k*3.)*age*4.,age*(1.-age)*(5.+5.*sin(k)),age*5.);
    opacity*=1.-age;
  `,'f');
  const color=new T.Color();
  return (t,now,x,z)=>{
    stream(t,now,x,z);
    color.setRGB(.8,1.,1.1).multiplyScalar(.05+now.day);
    vapour(t,.15,color);spray(t,.88,color);
  };
}
