// Pip: an easter egg. A palomino standing inside the ruined tower at the Lookout, only at night, who will not
// stop talking about the universe. No clue points to him, the Journal never mentions him, the map never shows
// him. Ride in through the doorway; each tap on his bubble (or N) is the next thing he has to say.
// Voice: assets/sound/pip/ (tools/make_voices.py pip). The lines below must match that file's PIP list.
import * as T from 'three';
import {align,ground} from './valley.js';

const {sin,cos,atan2,hypot,min,max}=Math;
const HOME=[-1040,-2362.3], FACE=-Math.PI/2;         // back of the tower, facing the doorway (+z)
const LINES=[
  "Oh, hey. Sit down. Or stand. You're a horse. We're always standing. That's the first thing nobody tells you.",
  "About six years ago I ate something in the meadow, and I have been extremely available ever since.",
  "The lights over the ridge aren't planes. They come down on Tuesdays and ask me about hooves. They don't have any. It's a sore subject.",
  "They told me the universe is a horse, dreaming it's a universe. I said, which horse? And they got really quiet.",
  "Did you know we can't throw up? Think about that. Everything you've ever eaten is still part of the plan.",
  "Have you ever really looked at a carrot? It's pointing at the center of the earth. It knows something.",
  "Gus thinks I work for the government. I do. I'm the government of this tower.",
  "Ego death is easy when you sleep standing up. You're halfway out the door all the time.",
  "My third eye is just my regular two eyes. Prey animal. They're on the sides. It's a whole thing.",
  "Juniper says I'm a lot. I'm the correct amount of horse for this many dimensions.",
  "The mushrooms by the falls aren't for you. They're not even for me. They're for the mushrooms.",
  "Here's the secret. Nothing is real. Also, get your teeth floated once a year.",
  "Okay. I have to go be a tower now. If anyone asks, you saw a very tall dog.",
];
const AGAIN="You came back. Of course you did. Time is a circle. Mostly it's a paddock.";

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
  function loadVoice(){LINES.forEach((_,i)=>load?.(`pip_line${i}`,`assets/sound/pip/line${i}.mp3`));load?.('pip_again','assets/sound/pip/again.mp3');}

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
