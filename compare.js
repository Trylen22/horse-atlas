// The same part in the other animal: what the book says about it there, and a way across.
import { LAYERS } from './soft.js';

// Parts that answer to each other under different names, horse first. The rest share an id.
export const PAIRS=[
  ['mandible','mandible_l'],['mandible','mandible_r'],['supraorbital_nerve','frontal_nerve'],['conchofrontal_sinus','frontal_sinus'],['caudal_maxillary_sinus','maxillary_sinus'],['rostral_maxillary_sinus','maxillary_sinus'],
  ['mandibular_nodes','mandibular_lymph_node'],['parotid_nodes','parotid_lymph_node'],['retropharyngeal_nodes','medial_retropharyngeal_node'],['retropharyngeal_nodes','lateral_retropharyngeal_node'],['vagosympathetic_trunk','vagus_nerve'],
  ...['i1','i2_l','i2_r','i3_l','i3_r'].map(i=>['incisor_upper_'+i,'dental_pad']),
  ...[1,2,3].flatMap(i=>['l','r'].map(s=>[`incisor_lower_i${i}_${s}`,'incisor_'+i])),
  ...['upper','lower'].flatMap(j=>['l','r'].flatMap(s=>[4,1,2,3,5,6,7,8].map(i=>[`cheek_${j}_${s}_${i}`,`cheek_teeth_${j}_${s}`]))),
];
// Bones carry no text of their own to set side by side, so the difference is told here. By cow id. Sisson 1910.
const BONES={
  skull:{ horse:'The top of the skull is formed by the parietal bones, with the ridge of the poll behind. There are upper incisors. The largest sinuses are the two in the upper jaw, over the cheek teeth.', cow:'The frontal bones cover the whole top of the skull and carry the horns. There are no upper incisors. The frontal sinus is much larger, and runs into the horns.' },
  mandible:{ horse:'The two halves fuse in the midline in the first months of life.', cow:'The two halves stay separate bones, joined in front by fibrous tissue. The lower edge is curved from end to end.' },
  cheek:{ horse:'Tall teeth with flat, wide tables. They keep coming through the gum as they wear, into old age.', cow:'Six on each side of each jaw, smaller toward the front, with sharp crescents of enamel on the tables.' },
};
// No counterpart, and worth saying so. The rest have nothing to show, and no button.
export const ONLY={
  horse:{ guttural_pouch:'None. The auditory tube runs straight, with no pouch on it.', nasal_diverticulum:'None. The nostril is small and stiff, with no false nostril.', deep_facial_vein:'None. The veins that open into it in the horse run to the maxillary vein instead.', internal_carotid_artery:'It closes as the animal grows up. A net of small arteries, the rete mirabile, feeds the brain instead.' },
  cow:{ horn_corium:'None. The horse has no horns.', cornual_diverticulum:'None. The horse has no horns.', cornual_artery:'None. The horse has no horns.', cornual_nerve:'None by this name, as the horse has no horns.', muzzle:'None. The upper lip is thin, hairy and mobile, and takes hold of the grass.',
    incisor_4:'None. The horse has three incisors on each side. Most males also have a canine tooth, which stands on its own behind them.', palatine_sinus:'None in the hard palate.', rete_mirabile:'None. The internal carotid artery runs straight to the brain.', frontalis:'None.', pharyngeal_septum:'None. The roof of the pharynx is not divided.', buccal_papillae:'None. The lining of the cheek is smooth.' },
};

export function createCompare(kind, change) {      // kind: the animal on show
  const cow=kind==='cow', other=cow?'horse':'cow', prefix=cow?'':'cow-', v=new URL(import.meta.url).search, ours=cow?1:0;
  let data, open=false;
  const load=()=>data??=Promise.all(['soft.json','soft-facts.json'].map(f=>fetch(`data/${prefix}${f}`+v).then(r=>{ if (!r.ok) throw new Error(r.status); return r.json(); })))
    .then(([set,facts])=>{ const layer=Object.fromEntries(set.parts.map(p=>[p.id,p.layer])); return {facts,layer}; }).catch(e=>{ data=null; throw e; });
  function twin(b,facts) {      // the id over there
    const id=b.soft||b.id, pair=PAIRS.find(p=>p[ours]===id); if (pair) return pair[1-ours];
    return facts[id] || id==='skull'?id:null;
  }
  const fields=(f,rows)=>f.rows?rows.map((h,i)=>[h,f.rows[i]]):[['Origin',f.origin],['Insertion',f.insertion],['Action',f.action],...(f.nerve?[['Nerve',f.nerve]]:[])];
  // Puts the panel into `at`, once its text is here. `still` says whether the same part is on show by then.
  async function panel(b,mine,at,still) {
    const id=b.soft||b.id; let got;
    try { got=await load(); } catch (e) { console.error(e); return; }
    if (!still()) return;
    const to=twin(b,got.facts), none=ONLY[kind][id]; if (!to && !none) return;
    const f=got.facts[to], key=to?.replace(/_[lr]$/,'').replace(/^cheek_.*/,'cheek').replace(/^mandible$/,'mandible'), bone=!f && BONES[key]?.[other];
    let html='';
    if (none) html=`<p>${none}</p>`;
    else if (bone) html=`<p>${bone}</p>`;
    else if (f) {
      const rows=fields(f,LAYERS[got.layer[to]].rows), same=new Map(mine && !!mine.rows===!!f.rows?fields(mine,LAYERS[got.layer[to]].rows||[]):[]), differ=rows.filter(([h,t])=>same.get(h)!==t);
      if (f.name!==b.name) html+=`<h3>${f.name}</h3>`;
      html+=differ.length?`<dl>${differ.map(([h,t])=>`<dt>${h}</dt><dd>${t}</dd>`).join('')}</dl>`:`<p>Built the same way in both.</p>`;
      if (f.note && f.note!==b.note) html+=`<p>${f.note}</p>`;
    }
    const box=document.createElement('div'); box.id='other';
    box.innerHTML=`<button data-other aria-expanded="${open}">In the ${other}</button><section>${html}${to?`<button data-across>Show it on the ${other}</button>`:''}</section>`;
    const [head,sheet]=box.children; sheet.hidden=!open;
    head.onclick=()=>{ open=!open; head.setAttribute('aria-expanded',open); sheet.hidden=!open; };      // stays open from part to part
    const go=box.querySelector('[data-across]');
    if (go) go.onclick=async()=>{ go.disabled=true; go.textContent='Loading…'; try { await change(other,{id:to,side:b.side},n=>go.textContent=`Loading ${n}%`); } catch (e) { console.error(e); go.disabled=false; go.textContent='Could not load · Retry'; } };
    at.before(box);
  }
  return { panel, opened:()=>open, setOpen:v=>{ open=v; } };
}
