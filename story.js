const checkpoint='horseAtlasValley1';
export function readCheckpoint() {
  try {return JSON.parse(localStorage.getItem(checkpoint))||{};} catch {return {};}
}

const saved=readCheckpoint().story2;
const freshMare=()=>({where:'hollow',met:false,x:null,z:null,halter:'cleft'});
export const story2={
  papers:new Set(Array.isArray(saved?.papers)?saved.papers:[]),
  evidence:new Set(Array.isArray(saved?.evidence)?saved.evidence:[]),
  mare:{...freshMare(),...saved?.mare},
  moments:{...saved?.moments},  // moments.js: the small things that have already happened
  mission:saved?.mission??null,opened:!!saved?.opened,    // missions.js; the opening has been seen
  cards:{...saved?.cards},     // people met, in order: how many lines of each card have been looked at
  ending:saved?.ending??null,
  day:saved?.day??0
};
export {story2 as story};

export const FLAGS={
  cut:['rail-sawn','rail-trestle','saw','earl-log','invoice-nov','lily-lookout'],
  why:['exam-oct','calendar','buckets','quid','gus-bill','ann','mare-teeth','letter-meadow'],
  martha:['well-carving','letter-well','letter-pier','bed','letter-cleft']
};
export const knows=flag=>FLAGS[flag].filter(id=>story2.evidence.has(id)).length>=2;
export const seen=()=>['hollow','lookout-view','lily-lookout','letter-cleft'].some(id=>story2.evidence.has(id));

export const ALBUM='horseAtlasAlbum1';                         // the pictures (album.js), too big to go in with the rest
export function resetStory2() {
  try {localStorage.removeItem(ALBUM);} catch {}
  story2.papers.clear();story2.evidence.clear();story2.cards={};story2.mission=null;story2.opened=false;
  story2.mare=freshMare();for(const k in story2.moments)delete story2.moments[k];story2.ending=null;story2.day=0;
}
export function writeCheckpoint(pose) {
  const data={...pose,story2:{...story2,papers:[...story2.papers],evidence:[...story2.evidence]}};
  delete data.story;
  try {localStorage.setItem(checkpoint,JSON.stringify(data));} catch {}
}
