// The first time he comes near a place with nothing else going on, the camera goes up behind him and the place opens
// out ahead, with its name. He keeps walking and stays in the player's hands: any key or touch gives the picture back.
import * as T from 'three';
import {ground,places} from './valley.js';

const {hypot,min,max,cos,sin,atan2,PI}=Math,smooth=k=>{k=min(1,max(0,k));return k*k*(3-2*k);};
// name, how near, how high to look, and what there is to say about it
export const VIEWS={
  mill:['Old Mill',95,5,'It has been retired longer than it worked.'],
  homestead:['Abandoned Homestead',80,3,'Nobody lives here. Several owls disagree.'],
  orchard:['Orchard Hill',100,4,'Apples, mostly.'],
  meadow:['Wildflower Meadow',85,1,'Please eat the flowers.'],
  lake:['Juniper Lake',235,0,'Deeper than it looks. Wetter, too.'],
  forest:['Old Pine Forest',95,7,'The trees were here first, and they bring it up.'],
  lookout:['Lookout Ruins',80,5,'A good view of everybody else’s business.'],
  falls:['Cascade Falls',130,14,'It has been falling the whole time.'],
  hidden:['Hidden Valley',90,3,'You didn’t see this.'],
  upper:['Upper Meadow',90,2,'The same grass, nearer the sky.'],
  ridge:['Granite Ridge',95,6,'Mostly rock. The rest is also rock.'],
  church:['Valley Church',75,6,'Everyone welcome. Horses at the back.'],
  pump:['Windpump Pasture',75,6,'The cows call it the office.'],
  siding:['The Siding',42,3,'Somewhere for a train to have a think.'],
  mine:['Old Mine',70,3,'Closed on account of the dark.'],
  camp:['Swing Oak Camp',40,4,'There’s a swing. You won’t fit.'],
  boathouse:['The Boathouse',70,3,'There was a boat. Keep an eye on the lake.'],
  fold:['The Sheepfold',75,2,'One at a time, please.'],
};

export function vista({camera,film,filmed,horse,woods,seen,once,sound}) {
  const s=horse.state,el=document.createElement('div');el.id='vista';el.setAttribute('role','status');el.innerHTML='<h2></h2><p></p>';film.host.append(el);
  let look=0,off=0;const pos=new T.Vector3(),aim=new T.Vector3();
  // Room for the camera behind him on one side or the other, and nothing much between it and the place.
  function room(x,z,h) {
    const d=hypot(x-s.x,z-s.z),u=(x-s.x)/d,w=(z-s.z)/d,y=ground(x,z)+h;let best=null;
    for(const side of [2.6,-2.6,4.2,-4.2]) {
      let bad=0;
      for(const [b,up] of [[7,2.2],[10,3.4],[12.6,4.3]]) {
        const px=s.x-u*b-w*side,pz=s.z-w*b+u*side;
        for(let a=0;a<6.3;a+=1.05)if(woods.blocked(px+cos(a)*1.6,pz+sin(a)*1.6))bad+=2;
        if(ground(px,pz)>ground(s.x,s.z)+up-1.2)bad+=3;
      }
      const cx=s.x-u*12-w*side,cz=s.z-w*12+u*side,cy=ground(s.x,s.z)+4.3;
      for(let e=.06;e<.9;e+=.045){const px=cx+(x-cx)*e,pz=cz+(z-cz)*e,py=cy+(y-cy)*e;if(ground(px,pz)>py-.4)bad+=1.5;for(const q of [-1.2,0,1.2])if(woods.blocked(px-w*q,pz+u*q)){bad+=e<.4?1:.4;break;}}
      if(!best || bad<best[1])best=[side,bad];
    }
    return best;
  }
  function show(id) {
    const [name,,h,line]=VIEWS[id],[x,z]=places[id],[side]=room(x,z,h);
    once('vista-'+id);el.style.left=side>0?'36%':'5%';el.style.right=side>0?'5%':'36%';      // on the side he is not
    el.children[0].textContent=name;el.children[1].textContent=line;
    const pose=t=>{
      const k=smooth(t/4.6),d=max(1,hypot(x-s.x,z-s.z)),u=(x-s.x)/d,w=(z-s.z)/d,b=7+5.6*k,y=ground(s.x,s.z);
      pos.set(s.x-u*b-w*side,y+2.2+2.1*k,s.z-w*b+u*side);aim.set(x,ground(x,z)+h,z);
      // near enough to the place to fill the picture, but never looking down past his ears
      const far=pos.distanceTo(aim);aim.sub(pos).multiplyScalar(1/far);aim.y=max(-.17,min(.16,aim.y-.035));aim.multiplyScalar(30).add(pos);
      return {pos,look:aim,fov:46-6*k};
    };
    filmed({from:pose,to:pose,secs:5.6,easeIn:1.3,easeOut:1.1});sound('found',.5);
    clearTimeout(off);setTimeout(()=>{if(film.active)el.classList.add('on');},700);off=setTimeout(()=>el.classList.remove('on'),4900);
  }
  function update(dt,calm) {
    if(el.classList.contains('on') && !film.active)el.classList.remove('on');
    if(!calm || film.active || (look-=dt)>0 || s.swim || s.flight || s.crash || s.fall || horse.motor)return false;look=.4;
    for(const id in VIEWS) {
      if(seen['vista-'+id])continue;
      const [,near,h]=VIEWS[id],[x,z]=places[id],d=hypot(x-s.x,z-s.z);if(d>near || d<16)continue;
      if(((x-s.x)*cos(s.yaw)-(z-s.z)*sin(s.yaw))/d<.2)continue;                       // he is going the other way
      if(room(x,z,h)[1]>(d<near*.55?4:2))continue;                                    // wait for a better view, but not for ever
      show(id);return true;
    }
    return false;
  }
  return {update,show};
}
