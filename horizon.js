import * as T from 'three';
import {places,ground} from './valley.js';
import {builder} from './scenery.js';
import {dust} from './snow.js';

// Keep only the shapes a rider can resolve across the valley. One box batch
// per place so Three can reject the whole site. No actors, shadows or contacts.
export function horizon(scene) {
  const distant=new Map();
  const roof=0x37474c,red=0x953d2b,stone=0x928574,timber=0x79452f;
  const paint=new T.MeshLambertMaterial();
  paint.onBeforeCompile=sh=>{
    sh.fragmentShader=sh.fragmentShader.replace('#include <fog_fragment>',`
      float air=1.-exp(-.00127*max(0.,vFogDepth-30.));
      gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*vec3(.78,.88,.95),air);`);
  };
  dust(paint);
  function model(name,make) {
    const g=new T.Group(),[x,z]=places[name];
    g.position.set(x,0,z);
    const {box,finish}=builder(g,paint);
    function gable(x,y,z,w,d,pitch,paint) {
      const rise=w*pitch,span=Math.hypot(w,rise);
      for(const s of [-1,1]) {
        box(x+s*w/2,y-rise/2,z,span+.25,.32,d,roof,-s*Math.atan(pitch));
        box(x,y-rise*.7,z+s*(d/2-.57),w*1.15,rise*.6,.3,paint);
      }
      box(x,y-rise*.38,z,w*.52,rise*.53,d-1,paint);
    }
    make(box,gable);
    finish();
    g.name=name+' skyline';
    scene.add(g);
    distant.set(name,g);
  }
  model('farm',(box,gable)=>{
    box(-9,1.3,-30.7,10,5.6,9.5,red);
    box(-9,1.7,-25.9,4,3.4,.15,0x392524);
    box(-9,7.6,-30,1.6,2,1.6,0xeddca9);
    box(-9,8.86,-30,1.8,.57,1.8,roof);
    gable(-9,7.2,-30.7,5.55,10.6,.61,red);
    for(const s of [-1,1])for(const y of [.5,1.24]) {
      box(0,y,36*s,104,.15,.14,timber);
      box(52*s,y,0,.14,.15,72,timber);
    }
  });
  model('mill',(box,gable)=>{
    box(-14,2.31,-15,12,8.6,10,stone);
    box(-18,9.5,-16.8,1.4,5.4,1.3,stone);
    gable(-14,10.35,-15,6.8,11.9,.59,timber);
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      box(-15+2.65*Math.cos(a),1.84+2.65*Math.sin(a),-5,.54,1.08,2.3,timber,a);
    }
    for(const s of [-1,1]) {
      box(s*3.44,.36,0,.42,2.26,20.5,red);
      for(let k=-2;k<=2;k++)box(s*3.44,2,k*5,.42,4,.42,timber);
    }
    box(0,.04,0,7.2,.39,25,timber);
    gable(0,6.05,0,4.22,21.6,.48,red);
  });
  model('homestead',box=>{
    const y=ground(-916,-620);
    box(-12,y+.6,-8,9,3.6,7.5,timber);
    box(-15.1,y+3,-8.55,1.8,8,1.6,stone);
    for(const s of [-1,1])box(-13,y+3.6,-8+s*2,8,.38,5,0x584d3b,-.15,0,s*.5);
  });
  model('lookout',box=>{
    const y=ground(...places.lookout);
    for(let i=0;i<20;i++) {
      const a=i*Math.PI/10,h=5.23+1.85*Math.cos(a-.56)+1.36*Math.sin(a*3);
      box(5*Math.cos(a),y+h/2-1,5*Math.sin(a),1.31,h+2,1.77,stone,0,-a);
    }
  });
  model('falls',box=>{
    for(let j=-10;j<=10;j++) {
      const h=Math.abs(j)<2?53:57+6*Math.sin(j*2);
      box(j*6.8+5,h/2-2,-2,8,h+4,13,j%2?0x706d5d:0x5c5b50,0,j*.13);
    }
    for(const [x,w,c] of [[4.5,12,0xb3d6db],[1,3,0xe1f4ff],[9,2,0xd6eaf0],[13,2,0x96b9c5]])
      box(x,26,9+x*.036,w,56,1.4,c,0,0,-.19);
  });
  return (x,z,sites)=>{
    for(const [name,proxy] of distant) {
      const near=sites.get(name)?.group;
      const distance=Math.hypot(x-proxy.position.x,z-proxy.position.z);
      proxy.visible=distance>310;
      if(near)near.visible=!proxy.visible;
    }
  };
}
