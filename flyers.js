// Mission 3, Lily's Flyers: eight posts along the orchard road, a flyer on each, and Lily counting on the phone
// until she has to give it back. quests.js runs it. The posts stay by the road for good; so do the flyers, once won.
import * as T from 'three';
import {builder} from './scenery.js';
import {ground,solid,trails} from './valley.js';
import {story2} from './story.js';

const {hypot,atan2,sin,cos,min,PI}=Math;
const TIME=95,REACH=5.6,OFF=2.7;                       // seconds on the phone; metres; metres from the crown of the road
const AT=[112,204,292,384,478,572,674,786];             // metres along the road
const NAME='Lily’s Flyers';
const LINES=[
  '“That’s one.”',
  '“Two. Put them up high, so a truck driver can see.”',
  '“Three. Is it straight?”',
  '“Four. That’s half.”',
  '“Five. I can hear him from here.”',
  '“Six. You can slow down if he’s tired. A bit.”',
  '“Seven. One more, by the orchard.”',
  '“Eight. That’s all of them.”'
];

function sheet() {
  const c=document.createElement('canvas');c.width=512;c.height=660;const g=c.getContext('2d');
  g.fillStyle='#f6f0df';g.fillRect(0,0,512,660);g.fillStyle='#1d1b1a';g.textAlign='center';
  g.font='bold 74px "Comic Neue","Patrick Hand",Georgia,serif';g.fillText('LOST HORSE',256,92,470);
  g.fillStyle='#b3301f';g.font='bold 88px Georgia,serif';g.fillText('JUNIPER',256,190,470);
  // Lily's drawing of the left hind: the white sock, and the black spot against the hoof.
  g.save();g.translate(256,370);g.scale(1.25,1.25);g.strokeStyle='#4a443d';g.lineWidth=7;g.lineJoin='round';
  // seen from the left: cannon, fetlock, sloping pastern, hoof
  g.stroke(new Path2D('M-20 -112 L-22 -44 Q-42 -26 -34 -4 L-58 34 M24 -112 L22 -50 Q40 -34 26 -10 L22 30 M-58 34 L22 30 L34 86 L-96 86 Z'));
  g.lineWidth=4;g.stroke(new Path2D('M-20 -82 Q0 -74 23 -84'));
  g.fillStyle='#1d1b1a';g.beginPath();g.arc(-34,24,13,0,2*PI);g.fill();g.restore();
  g.fillStyle='#1d1b1a';g.font='40px Georgia,serif';g.fillText('Chestnut mare, 26',256,562,470);
  g.font='bold 46px Georgia,serif';g.fillText('555-0146',256,622,470);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}

export function flyers(c) {
  const {s,scene}=c,road=trails[2].filter(p=>p[0]>=30);
  const spot=d=>{for(let i=1;i<road.length;i++){const a=road[i-1],b=road[i],n=hypot(b[0]-a[0],b[1]-a[1]);if(d<=n){const k=d/n;return {x:a[0]+(b[0]-a[0])*k,z:a[1]+(b[1]-a[1])*k,ux:(b[0]-a[0])/n,uz:(b[1]-a[1])/n};}d-=n;}};
  const all=new T.Group();all.name='Orchard road posts';scene.add(all);
  const wood=builder(all),geo=new T.PlaneGeometry(.62,.8),map=sheet();
  const paper=new T.MeshLambertMaterial({map,emissiveMap:map,emissive:0x4a4a4a,side:T.DoubleSide});
  const posts=AT.map((d,i)=>{
    const p=spot(d),side=i%2?1:-1,x=p.x-p.uz*side*OFF,z=p.z+p.ux*side*OFF,y=ground(x,z);
    const ry=atan2(-p.ux,-p.uz)-side*.3;                // the board looks back down the road, turned a little toward it
    const f=(a,b)=>[x+a*cos(ry)+b*sin(ry),z-a*sin(ry)+b*cos(ry)];
    const put=(a,h,b,w,t,e,tint)=>{const [X,Z]=f(a,b);wood.box(X,y+h,Z,w,t,e,tint,0,ry);};
    put(0,1.05,0,.17,2.5,.17,0x6b4a30);put(0,2.33,0,.24,.07,.24,0x4c3422);
    put(0,1.72,.11,.86,1,.05,0x9a7148);
    put(0,1.12,0,.2,.1,.2,0xd6382b);                    // a red band, to be seen from the last post
    solid(all,x,z,.22,.22,2.3);
    const m=new T.Mesh(geo,paper);m.visible=false;m.name='Flyer';scene.add(m);
    const [hx,hz]=f(0,.142);
    return {x,z,m,up:false,t:-1,home:new T.Vector3(hx,y+1.74,hz),turn:new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),ry),from:new T.Vector3()};
  });
  wood.finish(true);
  const settle=p=>{p.t=-1;p.m.visible=true;p.m.position.copy(p.home);p.m.quaternion.copy(p.turn);p.m.scale.setScalar(1);};
  if(story2.mission?.done?.flyers)posts.forEach(settle);

  let left=0,up=0,won=false;
  const spin=new T.Quaternion(),axis=new T.Vector3(.5,.8,.3).normalize();
  function next() {
    const p=posts.find(p=>!p.up);
    c.aim(NAME,up?LINES[up-1]:'Eight posts on the orchard road. Ride close and the flyer goes up.',p?[p.x,p.z,2,3]:null);
  }
  function fly(dt) {
    for(const p of posts) if(p.t>=0) {
      p.t+=dt/.42;
      if(p.t>=1){settle(p);c.sound('thud_a',.4,1.7);continue;}
      const k=p.t*(2-p.t);
      p.m.position.lerpVectors(p.from,p.home,k);p.m.position.y+=.9*sin(PI*p.t);
      p.m.quaternion.copy(p.turn).multiply(spin.setFromAxisAngle(axis,(1-k)*9));p.m.scale.setScalar(.55+.45*k);
    }
  }
  const start=spot(22);
  return {
    id:'flyers',n:3,name:NAME,sub:'Put a flyer on all eight posts before Lily has to give the phone back.',
    at:[start.x,start.z,6],lead:'Walt’s granddaughter, Lily, wants to talk to you. Go to where the orchard road leaves the mill.',
    talk:{who:'lily',name:'Lily Pruitt, on the phone',lines:[
      'Hi. This is Lily. I’m twelve. Walt Pruitt was my grandpa.',
      'I made flyers so people will look out for Juniper. There’s one at school and one at the orchard.',
      'But there aren’t any on the orchard road, and that’s the way she went when she left the mill. Can you put some up?',
      {ask:[['Where do they go?','On the eight posts with red on them. They go left, right, left, right.'],
        ['How will I know her?','Her back left foot is white, with a black spot right at the bottom. I drew it on the flyer.']]},
      'I’ve only got the phone for a minute and a half. A bit more if nobody looks. Stay on and I’ll count.'
    ]},
    begin(){left=TIME;up=0;won=false;for(const p of posts){p.up=false;p.t=-1;p.m.visible=false;}c.clock(left);next();},
    tick(dt){
      fly(dt);
      if(up===posts.length)return posts.every(p=>p.t<0)?(won=true,'win'):undefined;
      for(const p of posts) if(!p.up && !s.crash && hypot(p.x-s.x,p.z-s.z)<REACH) {
        p.up=true;p.t=0;up++;p.from.set(s.x,ground(s.x,s.z)+1.6,s.z);p.m.visible=true;p.m.position.copy(p.from);next();
      }
      if(up===posts.length)return;
      if(!s.crash)left-=dt;                              // she waits while he gets up
      c.clock(left>0?left:0);
      if(left<=0)return {fail:`Lily had to give the phone back. ${up} of 8 were up.`};
    },
    stop(){c.clock(null);for(const p of posts){if(won)settle(p);else{p.t=-1;p.m.visible=!!story2.mission?.done?.flyers;if(p.m.visible)settle(p);}}},
    win:secs=>`Eight flyers in ${Math.round(secs)} seconds. She counted every one.`,
    get posts(){return posts;},get left(){return left;}
  };
}
