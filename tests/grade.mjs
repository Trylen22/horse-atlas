// node tests/grade.mjs : the quiz's marking of typed answers, over every part of the horse and the cow.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; 
const at=mkdtempSync(tmpdir()+'/grade-')+'/grade.mjs'; writeFileSync(at,readFileSync(new URL('../grade.js',import.meta.url))); const { marker }=await import(at); rmSync(at);
let bad=0; const eq=(a,b,m)=>{ if (a!==b) { bad++; console.log('WRONG',a,'should be',b,'|',m); } };
const read=f=>JSON.parse(readFileSync(new URL('../data/'+f,import.meta.url)));
for (const [name,bones,soft] of [['horse','bones.json','soft-facts.json'],['cow','cow-bones.json','cow-soft-facts.json']]) {
  const parts=[...read(bones).bones,...Object.entries(read(soft)).map(([id,b])=>({...b,id,side:'left'}))], mark=marker(parts), N=new Map(parts.map(b=>[b.name,b]));
  let clash=[];
  for (const b of parts) {
    eq(mark(b,b.name),'ok',b.name); eq(mark(b,b.name.toUpperCase()+' '),'ok',b.name); if (!/premolaris/.test(b.latin)) eq(mark(b,b.latin),'ok',b.latin);
    for (const o of parts) if (o!==b && o.name!==b.name) { const r=mark(b,o.name); if (r!=='no') clash.push([r,o.name,'for',b.name].join(' ')); }
  }
  console.log(name,parts.length,'parts; other names not simply refused:',clash.length); console.log(clash.filter(c=>!/^(side|limb|part) /.test(c)).join('\n')); if (name==='horse') console.log(clash.filter(c=>/^close /.test(c)).join('\n'));
  if (name==='horse') {
    const t=(part,said,want)=>{ const b=N.get(part)||N.get(part+', left'); if (!b) return eq('missing',part,''); eq(mark(b,said),want,`${said} for ${part}`); };
    for (const x of ['deltoid','Deltoideus','deltoid muscle','M. deltoideus','deltoids']) t('Deltoideus',x,'ok'); t('Deltoideus','detloid','close'); t('Deltoideus','biceps brachii','no'); t('Deltoideus','','no'); t('Deltoideus','right deltoid','side'); t('Deltoideus','left deltoid','ok');
    for (const x of ['coffin bone','P3','distal phalanx','third phalanx','pedal bone','fore coffin bone']) t('Distal phalanx (P3, coffin bone), forelimb, left',x,'ok');
    t('Distal phalanx (P3, coffin bone), forelimb','hind coffin bone','limb'); t('Triceps brachii, lateral head','triceps','part'); t('Triceps brachii, lateral head','lateral head of the triceps','ok'); t('Triceps brachii, lateral head','medial head of triceps brachii','no');
    t('Quadriceps femoris, vastus lateralis','vastus lateralis','ok'); t('Median nerve','medial nerve','no'); t('Median nerve','median n.','ok'); t('Median nerve','median artery','no'); t('Median nerve','median','part'); t('Median nerve','nerve','no');
    t('Oesophagus','esophagus','ok'); t('Caecum','cecum','ok'); t('Facial nerve (VII)','CN VII','ok'); t('Facial nerve (VII)','cranial nerve 7','ok'); t('Facial nerve (VII)','facial nerve','ok'); t('Superficial cervical lymph nodes (prescapular)','prescapular ln','ok');
    t('Superficial digital flexor, forelimb','SDF','ok'); t('Superficial digital flexor, forelimb','deep digital flexor','no'); t('Fibularis (peroneus) tertius','peroneus tertius','ok'); t('Ulnaris lateralis (extensor carpi ulnaris)','extensor carpi ulnaris','ok'); t('Shoulder joint pouch','shoulder joint','ok');
    t('Third metacarpal bone (cannon bone)','cannon bone','ok'); t('Third metacarpal bone (cannon bone)','MC3','ok'); t('Left atrium','right atrium','no'); t('Left atrium','left atrium','ok'); t('Navicular bursa, forelimb','navicular bone','no'); t('Middle gluteal','gluteus medius','ok'); t('Medial and lateral palmar veins','palmar vein','part');
    t('Trachea and main bronchi','trachea','part'); t('Supraspinatus','infraspinatus','no'); t('Supraspinatus','supraspinitus','close'); t('Atlas (C1)','atlas','ok'); t('Atlas (C1)','C1','ok');
  }
}
if (bad) { console.log(bad,'wrong'); process.exit(1); } console.log('ok');
