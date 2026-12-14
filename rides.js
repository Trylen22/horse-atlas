import * as T from 'three';
import {lanes,lineAt,ground,solid} from './valley.js';
import {builder} from './scenery.js';

const cream=0xffe1ad,blue=0x215561,red=0xb43921,oak=0x88502c,iron=0x3d3830;

// Chalk at either end of the lane. One shared texture, repainted only when
// a run starts or ends. The clock uses riding time, so Examine pauses it.
function slate(lane) {
  const canvas=document.createElement('canvas');
  canvas.width=768;canvas.height=420;
  const g=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const material=new T.MeshLambertMaterial({map,emissiveMap:map,emissive:0x888888});
  const key='horseAtlasTime1.'+lane.id;
  let best=0;
  try { best=Number(localStorage.getItem(key))||0; } catch {}
  function write(last) {
    if(typeof last==='number' && (!best || last<best)) {
      best=last;
      try { localStorage.setItem(key,String(best)); } catch {}
    }
    g.fillStyle='#163936';g.fillRect(0,0,768,420);
    g.strokeStyle='#c6b784';g.lineWidth=4;
    g.strokeRect(16,16,736,388);
    g.fillStyle='#fff3d2';g.textAlign='center';
    g.font='bold 76px Georgia, serif';
    const logs=lane.id==='timber';
    g.fillText(logs?'Meadow logs':'Barrel weave',384,109);
    g.font='44px Georgia, serif';
    g.fillText(logs?'Jump all three between the flags':'Ride between each pair of drums',384,185,663);
    g.fillRect(61,220,646,3);
    g.font='bold 38px sans-serif';g.fillStyle='#f3cb7d';
    g.fillText('LAST',205,282);g.fillText('BEST',563,282);
    g.font='bold 56px monospace';g.fillStyle='#fff3d2';
    const time=n=>n?n.toFixed(2)+' s':'—';
    g.fillText(typeof last==='string'?last:time(last),205,365,324);
    g.fillText(time(best),563,365,324);
    map.needsUpdate=true;
  }
  write();
  return {material,write};
}

function course(scene,lane,sound) {
  const east=lane.id==='timber',angle=east?-Math.PI/2:0;
  const group=new T.Group(),{box,part,finish}=builder(group),board=slate(lane);
  const face=new T.PlaneGeometry(3.2,1.75);
  group.name=lane.id;
  scene.add(group);
  const fabric=[],dye=[],along=[],wind={value:0};
  const gates=lane.marks.map(d=>{
    const end=!d || d===lane.length,mid=lineAt(lane,d),width=end?4:east?3.1:3.35;
    const drum=!east && !end;
    // Build in world space. Contact boxes stay axis-aligned on both lanes.
    const point=(u,v=0)=>[lane.x+(east?d+v:mid+u),lane.z+(east?mid+u:-d-v)];
    function contact(u,w,depth,h) {
      solid(group,...point(u),east?depth:w,east?w:depth,h);
    }
    const [cx,cz]=point(0),y=ground(cx,cz);
    if(end) {
      const side=d?-1:1;
      const [x,z]=point(side*6.6),h=ground(x,z);
      for(const u of [-1.61,1.61]) {
        const [a,b]=point(side*6.6+u);
        box(a,h+1.11,b,.17,2.92,.165,oak);
      }
      box(x,h+1.58,z,3.54,2.02,.18,oak,0,angle);
      box(x,h+2.59,z,3.74,.14,.39,iron,0,angle);
      for(const sign of [-1,1]) {
        const panel=new T.Mesh(face,board.material);
        panel.rotation.y=angle+(sign<0?Math.PI:0);
        panel.position.set(x-sign*(east?.1:0),h+1.58,z+sign*(east?0:.1));
        group.add(panel);
      }
      contact(side*6.6,3.55,.26,2.65);
    } else if(east) {
      // Stripped pine across the track, cut ends and two dark binding straps.
      part('disc',cx,y+.34,cz,.26,6.16,.26,0x905328,0,0,Math.PI/2);
      for(const s of [-1,1]) {
        part('disc',cx,y+.34,cz+s*3.09,.22,.035,.22,cream,0,0,Math.PI/2);
        part('disc',cx,y+.34,cz+s*2.43,.272,.13,.272,iron,0,0,Math.PI/2);
        for(const offset of [-.16,.16])box(cx+offset,y+.12,cz+s*2.74,.2,.51,.28,oak,offset*4);
      }
      contact(0,6.16,.52,.45);
      contact(0,6.16,.36,.60);
    }
    for(const s of [-1,1]) {
      const [x,z]=point(s*width),h=ground(x,z);
      const color=end?blue:s<0?cream:red,top=end?3:2.22;
      box(x,h+top*.5,z,.102,top+.2,.102,oak);
      if(drum) {
        part('disc',x,h+.51,z,.46,1.07,.46,color);
        for(const v of [.09,.96])part('disc',x,h+v,z,.476,.064,.476,iron);
        part('disc',x,h+.51,z,.47,.16,.47,blue);
      }
      if(drum)contact(s*width,.94,.94,1.045);
      contact(s*width,.11,.11,top+.18);
      // A narrow hem and free end. The first column stays pinned to the pole.
      for(let k=0;k<10;k++)for(const j of [0,1,2,2,1,3]) {
        const t=(k+(j>>1))*.1;
        const [a,b]=point(s*(width+t*1.19));
        fabric.push(a,h+top-.34-.14*t+(j%2-.5)*(.68-.61*t),b);
        dye.push(...new T.Color(k===1?0xe4ab54:color).toArray());
        along.push(t);
      }
      part('sphere',x,h+top+.09,z,.09,.09,.09,0xffbd47);
    }
    return {d,mid,width:width-(drum?.53:.16)};
  });
  finish(true);
  const cloth=new T.BufferGeometry();
  cloth.setAttribute('position',new T.Float32BufferAttribute(fabric,3));
  cloth.setAttribute('color',new T.Float32BufferAttribute(dye,3));
  cloth.setAttribute('along',new T.Float32BufferAttribute(along,1));
  const paint=new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide});
  paint.onBeforeCompile=sh=>{
    sh.uniforms.wind=wind;
    sh.vertexShader='uniform float wind; attribute float along;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;
      float phase=wind*5.-along*8.+position.x*.1+position.z*.2;
      transformed.xz+=along*vec2(.13,.18)*sin(phase);
      transformed.y+=along*.08*sin(phase*.73);`);
  };
  group.add(new T.Mesh(cloth,paint));

  let prev,run,owner;
  function stop(result) {
    run=null;
    board.write(result);
  }
  function update(s,dt) {
    const u=s.x-lane.x,v=s.z-lane.z;
    const d=east?u:-v,side=east?v:u;
    group.visible=Math.abs(d-lane.length/2)<lane.length/2+220 && Math.abs(side)<220;
    if(!group.visible && !run)return;
    wind.value=s.time;
    const outside=Math.abs(side)>16 || d< -12 || d>lane.length+12;
    if(owner!==s || s.crash || outside ||
       prev && Math.hypot(prev.side-side,prev.d-d)>2) {
      if(run)stop('Miss');
      owner=s;prev=null;
    }
    if(outside || s.crash)return;
    if(prev && prev.d!==d) {
      const dir=Math.sign(d-prev.d);
      for(const [i,gate] of gates.entries()) {
        const fraction=(gate.d-prev.d)/(d-prev.d);
        if(fraction<=0 || fraction>1)continue;
        const across=prev.side+fraction*(side-prev.side);
        const inside=Math.abs(across-gate.mid)<gate.width;
        const now=s.time-dt*(1-fraction);
        if(i===(dir>0?0:gates.length-1) && inside) {
          run={dir,next:i+dir,start:now};
          board.write('…');
          sound('bell',.36,.83);
        } else if(run) {
          const end=i===0 || i===gates.length-1;
          if(i!==run.next || !inside || dir!==run.dir || east && !end && !(s.flight?.lift>0)) {
            stop('Miss');
            sound('bell',.22,.48);
          } else if(end) {
            stop(now-run.start);
            sound('bell',.46,1.5);
          } else {
            run.next+=dir;
            sound('bell',.25,.95+.08*(dir>0?i:gates.length-i));
          }
        }
      }
    }
    prev={d,side};
  }
  return update;
}

export function rides(scene,sound) {
  const courses=lanes.map(lane=>course(scene,lane,sound));
  return (s,dt)=>{for(const update of courses)update(s,dt);};
}
