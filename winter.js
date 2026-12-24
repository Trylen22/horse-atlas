// What the snow (snow.js) does to the yard and to the two of them: it lies on the tree and the parcels that yule.js puts by
// the barn, and his breath shows, and the dog's.
import * as T from 'three';
import {snow,dust,caught} from './snow.js';
import {TREE} from './yule.js';

const {max,abs,hypot,sin,cos,exp,random}=Math;

// home: what is put up for Christmas, or nothing on any other day.
export function winter({horse,dog,mouth,turf,home}) {
  const s=horse.state,done=new Set();
  home?.traverse(o=>{const m=o.material;if(m?.isMeshStandardMaterial && !o.isInstancedMesh && !done.has(m)){done.add(m);if(o.geometry.type==='ConeGeometry' && m.side===T.DoubleSide)caught(m,...TREE);else dust(m);}});

  // ── breath ── Standing, slow and easy; at speed, once a stride, and more of it the harder he works.
  const nose=new T.Vector3();let next=1.2,stride=0,dogs=2,work=0;
  function breathe(dt) {
    const v=abs(s.v),dx=cos(s.yaw),dz=-sin(s.yaw);work+=((v>4?1:v>1.5?.45:0)-work)*(1-exp(-dt*(v>1.5?.25:.08)));
    const passed=s.phase%1<stride-.5;stride=s.phase%1;
    if(s.swim>.5 || s.crash || s.flight)next=max(next,.6);
    else if(v>4.5?passed:(next-=dt)<0) {
      next=3.3-1.7*work+.5*random();
      if(mouth()?.getWorldPosition(nose)){const on=.10+.022*v;nose.x+=dx*on;nose.z+=dz*on;turf.breath(nose,dx,dz,v*.86*(s.v<0?-1:1),v>4.5?.35:.35+.6*work);}
    }
    if(dog.ready && !dog.state.swim && dog.muzzle && (dogs-=dt)<0) {
      const D=dog.state;dogs=.9+.7*random();if(hypot(D.x-s.x,D.z-s.z)<25){dog.muzzle(nose);turf.breath(nose,cos(D.yaw),-sin(D.yaw),abs(D.v)*.92,.05);}
    }
  }
  return {update(dt){if(snow.on && dt>0)breathe(dt);},dressed:done.size};
}
