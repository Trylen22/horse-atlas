import {canvas,surface,mark,prop,cutFace} from './clues.js';

const iron=0x474a46,oak=0x986739;

function november() {
  const g=canvas(840,720);
  g.fillStyle='#f4e8c7';g.fillRect(0,0,840,720);
  g.fillStyle='#873824';g.fillRect(0,0,840,88);
  g.textAlign='center';g.font='bold 52px Georgia,serif';
  g.fillStyle='#fff0cc';g.fillText('VALLEY FEED & SEED',420,62);
  g.fillStyle='#393c33';g.font='bold 56px Georgia,serif';g.fillText('November',420,150);
  g.font='bold 24px sans-serif';g.strokeStyle='#948774';g.lineWidth=2;
  for(const [i,day] of ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].entries())
    g.fillText(day,60+120*i,190);
  for(let i=0;i<35;i++) {
    const x=i%7*120,y=204+Math.floor(i/7)*100;
    g.strokeRect(x,y,120,100);
    const day=i-1;
    if(day<1 || day>30)continue;
    g.font='bold 30px serif';g.fillText(String(day),x+28,y+34);
    if(day!==15)continue;
    g.save();g.translate(x+57,y+50);g.rotate(-.09);
    g.strokeStyle=g.fillStyle='#4b4843';g.lineWidth=4;
    g.beginPath();g.ellipse(-29,-26,25,21,.19,0,2*Math.PI);g.stroke();
    g.font='italic bold 32px cursive';g.fillText('Reyes 7',0,28,110);g.restore();
  }
  return g.canvas;
}

export function barnProps(site,props) {
  // Keep these with the bench and cabinet when the roof cuts away.
  const place=(...args)=>prop(site,props,...args);
  place('rail-trestle',-8.36,.94,-35.06,({box})=>{
    for(const x of [-1.13,1.13]) {
      box(x,-.12,0,.16,.1,.53,0x805632);
      for(const side of [-1,1])
        box(x,-.52,side*.15,.09,.76,.083,oak,0,0,-side*.22);
      box(x,-.59,0,.06,.067,.38,0x69432b);
    }
    box(0,0,0,3.2,.14,.083,oak);
    cutFace(box,-1.6,1,true);
    box(-1.49,.071,0,.012,.004,.084,0x482719);
    box(-1.49,.056,.042,.012,.029,.004,0x5f3a23);
  });
  place('saw',-9.96,.05,-35.06,({part})=>{
    part('rock',0,.025,0,.2,.058,.154,0xe2bf84);
    for(let i=1;i<=28;i++) {
      const a=i*2.4,d=.045+.009*i;
      part('rock',d*Math.cos(a),.009,.7*d*Math.sin(a),.038,.012,.021,i%3?0xdec08a:0xb79260,0,a);
    }
  });
  place('saw',-13.75,1.83,-33,({box,part})=>{
    box(-.045,.2,0,.16,.018,.018,iron);
    part('sphere',.034,.2,0,.027,.027,.027,iron);
    box(0,.233,0,.044,.051,.68,0x993521);
    for(const side of [-1,1]) {
      box(0,.045,side*.42,.044,.443,.05,0xac4025,0,0,-side*.43);
      box(0,-.153,side*.512,.053,.077,.063,iron);
    }
    box(0,-.159,0,.015,.054,1.03,0xbfc3bb);
    for(let i=-19;i<=19;i++)box(0,-.187,i*.025,.014,.019,.019,0x999f99,0,0,.78);
    box(0,-.047,.466,.069,.242,.081,0x482d20,0,0,-.43);
  });

  place('buckets',-13.47,.38,-31.72,({box,part})=>{
    for(const z of [0,.54]) {
      for(let i=0;i<16;i++) {
        const a=i*Math.PI/8;
        box(.202*Math.sin(a),-.146,z+.202*Math.cos(a),.084,.37,.019,i%2?0x687572:0x798785,0,a);
        box(.204*Math.sin(a),.04,z+.204*Math.cos(a),.086,.025,.025,0xb3b7a8,0,a);
      }
      part('disc',0,-.018,z,.2,.038,.2,0xdacc96);
      for(let i=0;i<8;i++)part('rock',.12*Math.cos(i),.001,z+.118*Math.sin(i),.064,.028,.045,0xe1ce96,0,i);
    }
    box(.17,.079,0,.34,.063,.063,oak);
    box(-.089,.083,0,.22,.019,.02,iron);
    for(let i=-2;i<=2;i++)box(-.196,.078,.036*i,.098,.015,.015,iron,0,i%2?.34:-.34);
    part('disc',0,.032,.54,.092,.046,.092,0x9baba8);
    box(.157,.062,.54,.24,.026,.048,0x7f5240,.09);
  });

  mark(props,'calendar',surface(site,'November',november(),-5.2,2.69,-35.35,1.17));
  place('bed',-12.58,.65,-35.04,({box,part},group)=>{
    for(const side of [-1,1]) {
      box(0,.23,side*.124,1.97,.065,.058,0xb9bbb1);
      for(const x of [-.92,.92])box(x,-.03,side*.124,.056,1.04,.058,0xc6c6b7);
    }
    box(0,-.355,0,1.97,.07,.29,iron);
    box(.89,-.42,.14,.043,.16,.043,iron);
    part('disc',.89,-.494,.184,.104,.058,.104,0x333431,0,0,Math.PI/2);
    part('disc',.89,-.494,.22,.04,.017,.04,0xb1b4ae,0,0,Math.PI/2);
    box(0,.52,0,2.05,.09,.417,0x979b9a);
    for(let i=0;i<11;i++) {
      const drop=.79+.064*Math.sin(i*4)+.083*Math.cos(i*.45);
      box((i-5)*.184,.51-drop/2,.19,.197,drop,.065,i%3?0x878d8c:0x777e80,0,0,-.064);
    }
    box(.63,.381,.25,.012,.29,.012,0xbc9a66);
    const g=canvas(288,192);
    g.fillStyle='#d6b583';g.fillRect(0,0,288,192);
    g.fillStyle='#583e26';g.textAlign='center';g.font='bold 50px serif';
    g.fillText('RENTAL',144,86);g.font='38px monospace';g.fillText('OCT 2022',144,151);
    group.add(surface(site,'rental tag',g.canvas,.63,.169,.263,.285,-.14));
  });
}
