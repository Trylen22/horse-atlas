import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {builder} from './scenery.js';
import {local} from './effects.js';
import {ground,solid,ring,marshTrail} from './valley.js';
import {pages} from './pages.js';

const {cos,sin,PI}=Math;
const flowerPaint=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
const ink='#233147',red='#a92c20';
function canvas(w,h) {
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  const g=c.getContext('2d');
  g.lineCap=g.lineJoin='round';
  return g;
}
function sheet(g,r,board=false) {
  const {width:w,height:h}=g.canvas;
  if(board) {
    g.fillStyle='#edf0e7';g.fillRect(0,0,w,h);
    return;
  }
  g.beginPath();
  for(let i=0;i<4;i++) {
    const l=i%2?h:w;
    for(let j=0;j<l;j+=6) {
      const fray=4+r()*6+(i===3 && r()<.09?r()*17:0);
      g.lineTo([j,w-fray,w-j,fray][i],[fray,j,h-fray,h-j][i]);
    }
  }
  g.closePath();g.clip();
  const stain=g.createRadialGradient(w*.45,h*.42,w*.28,w*.5,h*.5,h*.65);
  stain.addColorStop(0,'#fff4d8');stain.addColorStop(.76,'#f1dfb7');stain.addColorStop(1,'#ad763c');
  g.fillStyle=stain;g.fillRect(0,0,w,h);
  g.fillStyle='#78451c1a';
  for(let i=0;i<6000;i++)g.fillRect(r()*w,r()*h,1+r()*3,1+r()*2);
  g.fillRect(0,h*.52,w,3);
  g.fillStyle='#fff9';g.fillRect(0,h*.52+3,w,2);
  g.fillStyle='#564532';g.fillRect(w/2-16,25,32,9);
  g.fillStyle='#e6e4d6';g.fillRect(w/2-15,25,30,4);
}
// Give the letters an uneven baseline while fitting each line on any platform.
function write(g,text,y,size,color=ink,center=false,slant=0) {
  const w=g.canvas.width;
  g.save();
  g.font='bold '+size+'px Caveat, "Bradley Hand", "Segoe Print", "Comic Sans MS", cursive';
  const raw=text.replaceAll('~~','');
  const span=[...raw].reduce((n,c)=>n+g.measureText(c).width,0);
  const scale=Math.min(1,(w*.85)/span);
  g.translate(center?(w-span*scale)/2:w*.075,y);
  g.scale(scale,1);g.transform(1,0,slant,1,0,0);
  g.fillStyle=color;
  let x=0;
  for(const [i,c] of [...raw].entries()) {
    g.fillText(c,x,2*sin(2*i+y)+3*sin(x*.01+y));
    x+=g.measureText(c).width;
  }
  if(text.includes('~~')) {
    g.strokeStyle=red;g.lineWidth=size*.074;
    g.beginPath();g.moveTo(-2,-size*.21);
    g.lineTo(g.measureText(text.split('~~')[1]).width+3,-size*.38);
    g.lineTo(2,-size*.32);g.stroke();
  }
  g.restore();
}
function notice(name,r) {
  const board=name==='forest',flyer=name==='orchard';
  const g=canvas(board?1280:864,board?768:1100);
  sheet(g,r,board);
  const text=pages.find(p=>p.site===name).lines[1].slice(2);
  const breaks={
    mill:['OWNS','MARE.','apples,','sandwich','in.','one','my','as','collateral.'],
    homestead:['horse.','It is not','watched','do not eat','someone','me.'],
    orchard:['HORSE.','Answers to','apples.','and'],
    forest:['UPDATE:','Gregory.',"mare.",'hat.','back.']
  };
  let rest=text;
  const lines=breaks[name].map(end=>{
    const stop=rest.indexOf(end)+end.length,line=rest.slice(0,stop);
    rest=rest.slice(stop+1);return line;
  }).concat(rest);
  if(flyer) {
    write(g,lines[0],171,131,red,true);
    // Lily's floppy-eared, wagging, extremely short-legged horse.
    g.save();g.translate(50,178);g.rotate(-.03);
    g.lineWidth=11;g.strokeStyle='#562e26';g.fillStyle='#bc6033';
    const dog=new Path2D('M232 173 Q340 137 522 186 Q588 187 648 96 Q695 113 597 225 Q605 292 566 300 L572 384 L518 386 L510 301 L481 300 L466 382 L412 382 L421 304 L308 304 L307 385 L254 377 L250 308 L224 301 L210 378 L152 375 L170 285 Q112 245 153 196 Q62 205 51 162 L49 126 L106 128 Q103 31 213 52 Q298 66 232 173Z');
    g.fill(dog);g.stroke(dog);
    g.fillStyle='#683523';
    const ear=new Path2D('M203 56 Q289 26 293 196 Q204 226 203 56Z');
    g.fill(ear);g.stroke(ear);
    g.fillStyle='#241b1b';
    for(const [x,y,s] of [[50,135,22],[147,106,13]]){g.beginPath();g.arc(x,y,s,0,7);g.fill();}
    g.stroke(new Path2D('M92 190 Q120 179 124 161 M68 407 L620 422'));
    g.restore();
    lines.slice(1).forEach((line,i)=>write(g,line,704+i*106,82,i===2?red:ink,true));
  } else {
    const earl=name==='homestead';
    lines.forEach((line,i)=>{
      const heading=i<(name==='mill'?2:1);
      write(g,line,board?117+i*116:earl?149+i*123:122+i*98,
        board?(heading?105:90):earl?73:72,heading?red:earl?'#364351':ink,board,earl?-.16:0);
    });
  }
  return g.canvas;
}
function surface(site,id,cv,x,y,z,w,tilt=0,bend=0) {
  const map=new T.CanvasTexture(cv);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const geo=new T.PlaneGeometry(w,w*cv.height/cv.width,12,10);
  const p=geo.attributes.position;
  if(bend)for(let i=0;i<p.count;i++)p.setZ(i,bend*(p.getX(i)**2+.4*p.getY(i)**2));
  geo.computeVertexNormals();
  const m=local(site,geo,new T.MeshLambertMaterial({map,alphaTest:.4,side:T.DoubleSide,
    emissiveMap:map,emissive:0x656565}));
  site.userData.owned.push(map);
  m.position.set(x,y,z);m.rotation.z=tilt;m.name=id;
  return m;
}
function fibres(site,id,paths,color) {
  const tubes=paths.map(([width,...points])=>new T.TubeGeometry(
    new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),24,width,5));
  const hair=local(site,mergeGeometries(tubes),new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.17}));
  hair.name=id;return hair;
}

// The same diagonal as the 1 m terrain tiles. Impressions lie flush even on
// the steep mud just above the water, without a transparent ground plane.
function spoor(site,r,marsh) {
  const p=[],c=[],{x,z}=site.position;
  function level(a,b) {
    let i=Math.floor(a),j=Math.floor(b),s=1;
    if(a-i+b-j>1){i++;j++;s=-1;}
    const h=ground(i,j);
    return h+Math.abs(a-i)*(ground(i+s,j)-h)+Math.abs(b-j)*(ground(i,j+s)-h);
  }
  function print(u,v,a) {
    function point(t,d,h) {
      const w=.118*d*cos(t),l=.146*d*sin(t);
      const i=u+w*cos(a)-l*sin(a),j=v+w*sin(a)+l*cos(a);
      return [i,level(x+i,z+j)+h,j];
    }
    for(let i=0;i<20;i++) {
      const t=-.48+i*.205;
      for(const [inner,outer,col] of [[.6,1,0x462b20],[1,1.14,0xbe8f5d]]) {
        const a=point(t,inner,.009),b=point(t,outer,.013),d=point(t+.21,inner,.009),e=point(t+.21,outer,.013);
        p.push(...a,...b,...d,...b,...e,...d);
        for(let k=0;k<6;k++)c.push(...new T.Color(col).toArray());
      }
    }
  }
  if(marsh) {
    for(let i=0;i<15;i++) {
      const u=-13+i*.72;
      print(u,marshTrail(x+u)-z+(i%2?.18:-.18),-1.24+r()*.13);
    }
  } else for(let i=0;i<142;i++) {
    const t=i*PI/71,d=ring.radius+(i%2?.22:-.22)+r()*.22;
    print(d*cos(t),d*sin(t),t+r()*.28-.14);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();
  const m=local(site,g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  m.name='hoofprints';return m;
}

export function clues(site,name,r) {
  const b=builder(site),{box,part}=b;
  const y=(x,z)=>ground(site.position.x+x,site.position.z+z);
  const note=(...args)=>surface(site,'notice',notice(name,r),...args);
  if(name==='mill') {
    note(-10,1.55,-9.475,1.03,-.045,.054);
    // A broad toe with the maker's stamp, two branches and square nails.
    for(let i=-16;i<=16;i++) {
      const a=2.16*i/16;
      box(-10+.378*sin(a),3.72-.36*cos(a),-9.64,.092,.135,.12,0x39393b,a);
      if(Math.abs(i)>4 && !(i%3))part('disc',-10+.378*sin(a),3.72-.36*cos(a),-9.57,.025,.038,.025,0xb5ab92,0,0,PI/2);
    }
    box(-10,3.38,-9.60,.22,.195,.093,0x373639);
    const g=canvas(192,192);
    g.font='bold 184px Georgia,serif';g.fillStyle='#ffdfa0';g.textAlign='center';g.fillText('J',96,160);
    surface(site,'stamp',g.canvas,-10,3.38,-9.548,.192);
  } else if(name==='homestead') {
    note(-10.83,y(-12,-8)+1.16,-3.83,.81,-.4,.05);
    const h=y(6,2);
    box(6,h+.785,3.51,1.28,.65,.29,0xb39a74);
    const g=canvas(1080,530);
    for(const [offset,color] of [[7,'#ffe1a3'],[0,'#493423']]) {
      g.save();g.translate(0,offset);
      g.fillStyle=g.strokeStyle=color;g.font='bold 151px Georgia,serif';g.textAlign='center';
      g.fillText('W + M 1974',540,170,977);
      g.lineWidth=27;
      g.stroke(new Path2D('M476 252 L624 229 M555 249 L563 343 L552 426 L508 461 L456 454 L425 415 L432 383'));
      g.lineWidth=5;g.stroke(new Path2D('M458 245 L646 232 M548 217 L568 386 L540 459 M458 469 L416 420'));
      g.restore();
    }
    surface(site,'carvings',g.canvas,6,h+.785,3.66,1.25);
  } else if(name==='orchard') {
    const h=y(-10,0);
    part('pole',-10,h+1.13,0,.31,2.41,.31,0x533828);
    solid(site,-10,0,.56,.56);
    for(let k=0;k<8;k++){
      const a=k*2.4;
      part('pole',-10+.77*cos(a),h+2.94,-.77*sin(a),.14,2.34,.14,0x583421,-.87,a);
      for(let i=0;i<43;i++){
        const x=-10+1.7*cos(a)+2*r()-1,z=-1.7*sin(a)+2*r()-1;
        part('rock',x,h+3.75+r()*1.54,z,.67,.56,.73,i%2?0x648231:0x7e9937,r(),a);
        if(i%8===0)part('sphere',x,h+3.13+r()*.43,z,.11,.119,.11,0xda3624);
      }
    }
    note(-10,h+1.84,.323,.75,-.08,-.19);
    for(let i=-12;i<=12;i++) {
      const t=i*.088;
      const height=.51+.25*r()-.13*Math.abs(t);
      box(-10+.295*sin(t),h+1+.07*sin(t*4),.295*cos(t),.032,height,.045,i%3?0xe5a35b:0xf6be7c,.04,t);
      for(let j=0;j<3;j++)if(r()>.27)box(-10+.316*sin(t),h+.84+j*.15+.04*sin(t*4),.316*cos(t),.018,.047+r()*.062,.007,0xb4703b,-.21+r()*.28,t);
    }
  } else if(name==='forest') {
    const h=y(8,-6),base=y(5.35,-3);
    part('pole',5.35,base+4.4,-3,.49,9.2,.47,0x493128);
    solid(site,5.35,-3,.88,.86);
    for(let k=0;k<9;k++) {
      const a=k*2.4;
      part('pole',5.35+sin(a)*.83,base+4+k*.58,-3+cos(a)*.83,.108,2.75,.105,0x553728,-1.8,PI/2-a);
      part('pole',5.35,base+5+k*.48,-3,2.26-k*.2,1.55,2.26-k*.2,k%2?0x244832:0x365438);
    }
    for(let i=0;i<55;i++){
      const a=r()*6.28;
      box(5.35+.453*sin(a),base+1.52+r()*1.62,-3+.453*cos(a),.077,2.8,.044,i%3?0x624232:0x3e2923,0,a);
    }
    part('pole',5.54,base+1.81,-2.46,.087,.94,.081,0x90603c,-1.03,-1.21);
    part('disc',5.681,base+2.056,-2.079,.060,.016,.060,0xd69b61,-1.03,-1.21);
    const paths=[];
    for(let i=0;i<47;i++) {
      const x=5.66+r()*.085,z=-2.28+r()*.085;
      paths.push([.004+r()*.004,[x-.17,base+1.64,z-.26],[x-.105,base+1.96,z-.18],
        [x,base+2.035,z],[x+.057,base+1.71,z+.06],[x+.21,base+1.4,z+.13],
        [x+.16+r()*.21,base+.89+r()*.48,z+.18+r()*.12]]);
    }
    fibres(site,'tail hair',paths,0xb44a22);
    box(8.6,h+1.36,-3.14,2.39,1.49,.129,0x41474b);
    note(8.6,h+1.36,-3.066,2.28);
    box(8.6,h+.62,-3.04,2.41,.057,.17,0xa3a8a4);
    box(9.16,h+.67,-3,.25,.043,.043,0x23437f);
  } else if(name==='falls') {
    part('rock',2.31,.68,.8,1.18,1.68,1.35,0x515855,.17);
    part('rock',2.84,1.5,1.23,.35,.34,.34,0x63726a,-.26);
    solid(site,2.31,.8,1.84,2.16);
    const paths=[];
    for(let i=0;i<8;i++) {
      const k=r()*.038;
      paths.push([.008,[2.58,1.68,1.22],[2.9,1.81,1.36+k],[3.15,1.55,1.47+k],
        [3.39,1.42,1.35+k],[3.43,1.15,1.39+k],[3.33,.94,1.5+k],[3.44+r()*.17,.53+r()*.24,1.51+k]]);
    }
    fibres(site,'red thread',paths,0xff2415);
  } else if(name==='meadow') {
    spoor(site,r,false);
    const flowers=builder(site,flowerPaint);
    for(let i=0;i<750;i++) {
      const a=r()*PI*2,d=ring.radius+(i%2?1:-1)*(1.14+4*r()**2);
      const x=d*cos(a),z=d*sin(a);
      if(Math.abs(x)<.85 && z>4)continue;
      flowers.part(i%4?'sprig':'spike',x,y(x,z),z,.41,.29+r()*.34,.41,
        [0x9767f4,0xffba1e,0xfff7ea,0xff6b74][i%4],0,a);
    }
    flowers.finish();
    part('rock',0,y(0,6.9)+.28,6.9,.67,.71,.51,0x98856d);
    solid(site,0,6.9,.93,.7,.93);
  } else if(name==='lake') {
    const tracks=spoor(site,r,true);
    return now=>{tracks.visible=dawn(now.t);};
  }
  b.finish(true);
}
export const dawn=t=>t>=5/24 && t<7/24;

// All readable text comes from the same paragraphs as the reader.
export function leaf(page) {
  const g=canvas(384,506);
  let i=0;
  sheet(g,()=>.5+.49*sin(++i*745.74));
  const lines=[];
  let line='';
  for(const para of page.lines) {
    for(const w of para.replace(/^> |\*\*/g,'').split(' ')) {
      if(line.length+w.length>33 || w.startsWith('~~')) {
        if(line)lines.push(line);
        line='';
      }
      line+=w+' ';
    }
    lines.push(line,'');line='';
  }
  const leading=Math.min(26,377/(lines.length-2));
  lines.forEach((text,j)=>{if(text)write(g,text,94+j*leading,leading*.89);});
  g.fillStyle='#a73520';
  g.fillRect(31,9,21,68);
  g.fillStyle='#ebd49e';g.fillRect(32,62,18,4);
  return g.canvas;
}

export function loosePage(site,name) {
  const page=pages.find(p=>p.site===name);
  if(!page || name==='hidden')return;
  const at=(x,z)=>ground(site.position.x+x,site.position.z+z);
  const placements={
    farm:[.18,.95,-35.865,.38,.17],
    mill:[-9.18,1.21,-9.46,.46,.14],
    homestead:[7.23,at(6,2)+1.66,2.12,.41,-.12],
    orchard:[-1.12,at(0,0)+.951,.03,.48,-.24],
    meadow:[0,at(0,6.9)+.59,7.37,.43,-.23],
    lake:[1.78,.68,216.19,.45,.09],
    forest:[7.1,at(8,-6)+1.12,-3.1,.45,-.18],
    lookout:[1.68,at(0,0)+1.42,5.57,.44,.09]
  };
  const m=surface(site,'page',leaf(page),...placements[name],.41);
  if(name==='orchard')m.rotation.x=-PI/2;
  if(name==='meadow')m.rotation.x=-.45;
  return m;
}
