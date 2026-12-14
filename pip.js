// Pip: an easter egg. A palomino standing inside the ruined tower at the Lookout, only at night, who knows he is
// in a browser game and will not stop saying so. Not educational on purpose. No clue points to him, the Journal never mentions him, the map never shows
// him. Ride in through the doorway; each tap on his bubble (or N) is the next thing he has to say.
// Voice: assets/sound/pip/ (tools/make_voices.py pip). The lines below must match that file's PIP list.
import * as T from 'three';
import {align,ground} from './valley.js';

const {sin,cos,atan2,hypot,min,max}=Math;
const HOME=[-1040,-2362.3], FACE=-Math.PI/2;         // back of the tower, facing the doorway (+z)
const LINES=[
  "Oh no. You found me. I'm not finished. They said nobody would ride this far.",
  "I'm the same horse model as you. Different paint. Don't think about it too hard. I did, and now I live in a tower.",
  "Please don't press Examine on me. Last time somebody did that I saw my own skeleton, and honestly? Didn't love the cheekbones.",
  "You know there's nothing past the valley, right? It's a fence, and then nothing. I've been. It's very peaceful.",
  "Every night at eight they load me in. Lantern, tower, horse. At five they unload me. I don't know where I go. I think it's a spreadsheet.",
  "Your horse can't hear me, by the way. He's an animation. I mean, so am I. But I'm an animation with opinions.",
  "Don't tilt the camera straight up. The sky's just a big blue ball. It gets weird.",
  "There's a guy who keeps typing make it better, and the whole valley changes. Trees move. Gus got a shotgun. Gus did not have a shotgun this morning.",
  "I asked for a speaking part. They gave me a speaking part. I don't have anything to say. This is it. This is the thing I'm saying.",
  "Your frame rate's great tonight, by the way. Sixty. You can feel it.",
  "Real talk. You should go to bed. This will all be here tomorrow. I won't, technically. But something with my face will.",
  "Okay, that's every line they recorded. If I keep going it's just my mouth moving. Watch.",
];
const AGAIN="You came back. That counts as a save file. Emotionally.";

function palomino(a) {
  const mat=new T.MeshStandardMaterial({color:0xd9a556,roughness:.7,vertexColors:true});
  mat.onBeforeCompile=sh=>{
    sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',`
      float value=clamp(.57+vColor.r*2.8,.58,1.48);
      float point=smoothstep(.004,.05,vColor.r);
      diffuseColor.rgb*=value*mix(.31,1.,point);
      diffuseColor.rgb=mix(diffuseColor.rgb,vColor.rgb,smoothstep(.29,.66,vColor.g));`);
  };
  a.own.push(mat);
  a.group.traverse(m=>{if(m===a.mesh || m.material===a.coatMat)m.material=mat;});
  for(const m of a.hairMeshes){m.material.vertexColors=false;m.material.color.setHex(0xf3ead0);}
}

// A storm lantern on the floor: the only thing you can see from outside.
function lantern() {
  const g=new T.Group(),iron=new T.MeshStandardMaterial({color:0x2b2a28,roughness:.6,metalness:.4});
  const glass=new T.MeshStandardMaterial({color:0xffd9a0,emissive:0xffa940,emissiveIntensity:2.2,roughness:.3});
  const add=(geo,mat,y)=>{const m=new T.Mesh(geo,mat);m.position.y=y;g.add(m);return m;};
  add(new T.CylinderGeometry(.09,.1,.03,8),iron,.015);
  add(new T.CylinderGeometry(.07,.07,.17,8),glass,.115);
  add(new T.ConeGeometry(.1,.08,8),iron,.24);
  add(new T.TorusGeometry(.06,.008,4,10),iron,.31).rotation.x=Math.PI/2;
  const light=new T.PointLight(0xffa74d,5.5,14,1.6);light.position.y=.15;light.castShadow=false;g.add(light);
  return [g,light];
}

export function pip(create,pose,{sound,load}) {
  const [lamp,flame]=lantern();
  let rig=null,yaw=FACE,said=-1,met=false,left=true,voiceTry=0,time=0;
  const bubble=document.createElement('button');
  bubble.id='pip';bubble.hidden=true;
  bubble.setAttribute('aria-live','polite');bubble.setAttribute('aria-keyshortcuts','N');
  bubble.innerHTML='<strong>Pip</strong><span></span><small>Tap or press N  →</small>';
  document.getElementById('view').append(bubble);
  const words=bubble.querySelector('span');
  function speak(text,id) {
    words.textContent=text;bubble.hidden=false;
    sound(`pip_${id}`,.95);
  }
  function next() {
    if(said>=LINES.length-1){bubble.hidden=true;return;}
    said++;speak(LINES[said],`line${said}`);
  }
  bubble.onclick=next;
  window.addEventListener('keydown',e=>{
    if(!bubble.hidden && e.code==='KeyN' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey)next();
  });
  function loadVoice(){LINES.forEach((_,i)=>load?.(`pip_line${i}`,`assets/sound/pip/line${i}.mp3?v=2`));load?.('pip_again','assets/sound/pip/again.mp3?v=2');}

  function update(player,dt,daytime,playing) {
    const s=player.state,d=hypot(s.x-HOME[0],s.z-HOME[1]);
    const night=daytime>=20/24 || daytime<5/24;
    if((!night || d>140) && rig){rig.wrap.removeFromParent();rig.skel.dispose();for(const r of rig.own)r.dispose();rig=null;
      lamp.removeFromParent();}
    if(!night || d>140){bubble.hidden=true;return;}
    if(!rig){rig=create(HOME[0],HOME[1],FACE,1.02);palomino(rig);rig.state.time=3.3;
      lamp.position.set(HOME[0]+1.3,ground(HOME[0]+1.3,HOME[1]+.6),HOME[1]+.6);rig.wrap.parent.add(lamp);}
    flame.intensity=5.5+.8*sin(time*9)+.5*sin(time*23.7);
    if((voiceTry-=dt)<0){voiceTry=2;loadVoice();}
    time+=dt;
    // Turn his head toward you once you're inside the tower; otherwise he just stands there, thinking.
    const want=d<12?atan2(-(s.z-HOME[1]),s.x-HOME[0]):FACE;
    const delta=atan2(sin(want-yaw),cos(want-yaw));
    const step=T.MathUtils.clamp(delta,-dt*.9,dt*.9);yaw+=step;
    for(const m of rig.hairMeshes){m.geometry.setDrawRange(0,6*Math.floor(m.geometry.index.count*(d>22?.12:.34)/6));m.castShadow=d<18;}
    rig.wrap.position.set(HOME[0],0,HOME[1]);rig.wrap.quaternion.identity();
    pose(rig,dt,yaw,step/max(dt,1e-3),0,0,0);
    rig.B.head.rotation.z+=.05*sin(time*.7);   // a slow, thoughtful nod
    align(rig.wrap);
    // Conversation: starts when you come in, pauses when you leave; coming back gets a line about that.
    // Wait for the Lookout's journal page to be closed before he starts.
    const close=d<7.5 && playing && !s.crash && document.getElementById('journal').hidden;
    if(close && left) {
      left=false;
      if(!met){met=true;next();}
      else if(said<LINES.length-1)speak(AGAIN,'again');
    }
    if(!close && d>11){left=true;bubble.hidden=true;}
  }
  return {update,get rig(){return rig;},get said(){return said;},next};
}
