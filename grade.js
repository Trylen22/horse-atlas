// Marks a typed answer in the quiz. The English name, the Latin one, either half of "Distal phalanx (P3, coffin bone)" and
// the usual abbreviations are all accepted, in any word order. A slip of a letter or two is forgiven, unless it makes a word
// that names something else: "palmar" is never a slip for "plantar".
//   ok     right            close  right, with a slip in the spelling        part  right so far, but not the whole name
//   side   the wrong side   limb   the wrong limb                             no    something else
const ABBR={ m:'muscle', mm:'muscle', n:'nerve', nn:'nerve', a:'artery', aa:'artery', v:'vein', vv:'vein', ln:'lymph node', lnn:'lymph node', lig:'ligament', cn:'cranial nerve', lnode:'lymph node',
  sdf:'superficial digital flexor', sdft:'superficial digital flexor', ddf:'deep digital flexor', ddft:'deep digital flexor', cde:'common digital extensor', lde:'lateral digital extensor', ecr:'extensor carpi radialis',
  mc2:'metacarpal 2', mc3:'metacarpal 3', mc4:'metacarpal 4', mt2:'metatarsal 2', mt3:'metatarsal 3', mt4:'metatarsal 4',
  tmj:'temporomandibular joint', arteria:'artery', arteriae:'artery', nervus:'nerve', nervi:'nerve', vena:'vein', venae:'vein', ligamentum:'ligament', ligamenta:'ligament', articulatio:'joint',
  first:'1', second:'2', third:'3', fourth:'4', fifth:'5', sixth:'6', seventh:'7', eighth:'8', ninth:'9', tenth:'10', front:'forelimb', fore:'forelimb', hind:'hindlimb', thoraciclimb:'forelimb', pelviclimb:'hindlimb' };
const ROMAN={ i:1, ii:2, iii:3, iv:4, vi:6, vii:7, viii:8, ix:9, x:10, xi:11, xii:12 };
const SKIP=new Set('the of and in at to its a an muscle musculus musculi os bone fused pouch part pars'.split(' '));      // told apart without them
const LOOSE=new Set('artery vein nerve ligament joint bursa sheath node lymph tendon corium cartilage rib vertebra tooth trunk branch superficial deep cranial caudal dorsal ventral lateral medial left right external internal upper lower major minor long short middle great small common head 1 2 3 4 5 6 7 8 9 10 11 12'.split(' '));      // not enough by themselves
const one=w=>{      // one spelling for each word: British or American, one or many, deltoid or deltoideus
  w=w.replace(/ae|oe/g,'e').replace(/our$/,'or');
  if (ROMAN[w]) return String(ROMAN[w]); if (/^\d+(st|nd|rd|th)$/.test(w)) return w.replace(/\D/g,'');
  if (w.length>4) w=w.replace(/ies$/,'y').replace(/ideus$/,'id').replace(/([^su])s$/,'$1');
  return w;
};
function split(s) {
  const w=s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g,'').replace(/[‘’']/g,'').replace(/(thoracic|pelvic) limb/g,'$1limb').replace(/fore limb/g,'forelimb').replace(/hind limb/g,'hindlimb').replace(/[^a-z0-9]+/g,' ').trim().split(' ').filter(Boolean);
  return w.flatMap(x=>(ABBR[x]||x).split(' ')).map(one);
}
const LIMB=new Set(['forelimb','hindlimb']), SIDE=new Set(['left','right']);
const bag=w=>{ const k=w.filter(x=>!SKIP.has(x)); return (k.length?k:w).slice().sort(); };
const flat=t=>{ let u; do { u=t; t=t.replace(/\([^()]*\)/g,' '); } while (t!==u); return t; };      // without its brackets

// Other names in everyday use.
const ALSO=[[/^Proximal phalanx/,'first phalanx'],[/^Middle phalanx/,'second phalanx'],[/^Distal phalanx/,'third phalanx','pedal bone'],[/^Calcaneus/,'calcaneum'],[/^Talus/,'astragalus'],[/^Patella$|^Patella,/,'kneecap'],[/^Scapula/,'shoulder blade'],
  [/^Mandible/,'lower jaw'],[/^Sternum/,'breastbone'],[/^External jugular vein/,'jugular vein','jugular'],[/^Suspensory ligament/,'interosseus','third interosseous muscle'],[/^Sciatic nerve/,'ischiatic nerve'],[/^Jaw joint/,'temporomandibular joint'],[/^Oesophagus/,'gullet'],
  [/^Accessory ligament of the deep/,'distal check ligament','inferior check ligament'],[/^Accessory ligament of the superficial/,'proximal check ligament','superior check ligament'],[/^Splint bones/,'splint bones'],[/^Trachea/,'windpipe']];

function names(b) {
  const out=new Map(), add=s=>{ const w=bag(split(s).filter(x=>!LIMB.has(x) && !(b.ownSide && SIDE.has(x)))); if (w.length) out.set(w.join(' '),w); };
  const raw=b.name.replace(/,\s*(left|right|forelimb|hindlimb)\b/gi,'').replace(/:.*(?=\))|:[^)]*$/,''), bare=flat(raw).replace(/\s+/g,' ').trim(), core=bare, cut=core.split(/\s*,\s*/);
  add(b.name); add(raw); if (b.on) add(raw.replace(/ of the (scapula|humerus|ulna|radius|third metacarpal|proximal phalanx|middle phalanx|distal phalanx|ilium|hip bone|femur|patella|tibia|talus|calcaneus|third metatarsal)$/,''));      // the lit bone is plain to see
  add(raw.replace(/\((mare|fused)\)/,'')); add(core); for (const [who,...also] of ALSO) if (who.test(b.name)) also.forEach(add);
  if (cut.length>1) {
    if (!/ (part|head)$/.test(cut[1])) add(cut[1]);
    add(core.replace(/ (brachii|femoris)/g,''));
  }
  const inner=/^(.*?)(\S+)\s*\(([^()]+)\)\s*([^,\s].*)$/.exec(raw); if (inner) add(`${inner[1]} ${inner[3]} ${inner[4]}`);      // Fibularis (peroneus) tertius
  const last=/\(([^()]+)\)\s*$/.exec(raw);
  if (last && !/^(mare|fused.*|with .*|rostral to caudal|cranium.*|.* in the mare)$/.test(last[1])) for (const p of last[1].split(/\s*,\s*/)) {
    const w=split(p); if (w.every(x=>/^\d+$/.test(x))) { add('cranial nerve '+p); continue; }
    if (/^v\d$/i.test(p)) { add(p); continue; }
    const kind=/(lymph nodes|joint pouch|bursa|nerve|artery|ligament)$/i.exec(core);
    if (w.length===1 && kind) add(`${p} ${kind[1]}`); else if (!/^(I\d|metac|metat)/.test(p)) add(p);
  }
  const v=/^(Cervical|Thoracic|Lumbar|Caudal) vertebra ([A-Z][a-z]?)(\d+)$/.exec(core); if (v) { add(v[2]+v[3]); add(`${v[1]} vertebra ${v[3]}`); }
  if (/^(Atlas|Axis) /.test(raw)) add(last[1]);
  if (!/premolaris/.test(b.latin)) { add(b.latin); for (const l of b.latin.split(/\s*;\s*/)) { add(flat(l)); add(l); const x=/\(([^()]+)\)\s*$/.exec(l); if (x && split(x[1]).length>1 && !/,/.test(x[1])) add(x[1]); } }
  return [...out.values()];
}

function slip(a,b) {      // letters to change, up to 3; two swapped letters count as one
  if (Math.abs(a.length-b.length)>2) return 3;
  const d=[...Array(a.length+1)].map((_,i)=>[i]); for (let j=1;j<=b.length;j++) d[0][j]=j;
  for (let i=1;i<=a.length;i++) for (let j=1;j<=b.length;j++) {
    d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
    if (i>1 && j>1 && a[i-1]===b[j-2] && a[i-2]===b[j-1]) d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);
  }
  return d[a.length][b.length];
}

export function marker(parts) {      // everything that can be asked, as {id, name, latin, side, soft}
  const own=b=>/, (left|right)\b/.test(b.name), all=new Map(), known=new Set();
  for (const b of parts) { const n=names({...b,ownSide:own(b)}); all.set(b,n); for (const w of n.flat()) known.add(w); }
  const has=(n,w)=>n.some(k=>k.join(' ')===w.join(' ') || k.join('')===w.join(''));
  // Typed words against a name's: how many slips, or -1. `less`: the typed ones may be only some of them.
  const match=(typed,name,less)=>{
    if (less?typed.length>=name.length:typed.length!==name.length) return -1;
    const left=name.slice(), odd=[]; let n=0;
    for (const w of typed) { const i=left.indexOf(w); if (i<0) odd.push(w); else left.splice(i,1); }
    for (const w of odd) {
      if (known.has(w) || /\d/.test(w)) return -1;
      let best=-1, cost=3; left.forEach((k,i)=>{ const c=slip(w,k); if (c<cost && c<=(k.length>=7?2:k.length>=4?1:0)) { cost=c; best=i; } });
      if (best<0) return -1; left.splice(best,1); n+=cost;
    }
    return n;
  };
  return (b,said)=>{
    const words=split(said); if (!words.length) return 'no';
    const mine=all.get(b)||names({...b,ownSide:own(b)}), limb=words.filter(w=>LIMB.has(w)), noLimb=words.filter(w=>!LIMB.has(w));
    const full=mine.some(n=>n.includes('left')||n.includes('right')), side=noLimb.filter(w=>SIDE.has(w)), w=bag(full?noLimb:noLimb.filter(x=>!SIDE.has(x)));
    if (!w.length) return 'no';
    const place=()=>/hindlimb/.test(b.name) && limb.includes('forelimb') || /forelimb/.test(b.name) && limb.includes('hindlimb')?'limb':!full && side.length && ['left','right'].includes(b.side) && !side.includes(b.side)?'side':null;
    if (has(mine,w)) return place()||'ok';
    for (const [o,n] of all) if (o!==b && o.name!==b.name && has(n,w)) return 'no';
    if (mine.some(n=>match(w,n)>=0)) return place()||'close';
    if (w.some(x=>!LOOSE.has(x)) && mine.some(n=>match(w,n,true)>=0)) return 'part';
    return 'no';
  };
}
