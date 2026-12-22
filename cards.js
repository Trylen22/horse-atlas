// The people of the valley: who they are, and what their card says as the player learns more.
// First written in story-redesign/CHARACTER-CARDS.md. Portraits: portraits/<id>.webp (painted by Astra).
import {story2,knows,seen} from './story.js';

const has=id=>story2.evidence.has(id),read=id=>story2.papers.has(id),end=e=>story2.ending===e;
const held=()=>end('home-stayed'),gus=()=>end('home-left'),down=()=>end('hollow');

export const people=[
  {id:'walt',name:'Walt Pruitt',role:'Farmer. Ann’s father.',base:[
    'Two buckets a day. Both by hand.',
    'The last two nights he sat up with her, she slept standing up.'],later:[
    [()=>knows('cut'),'There was no storm. He cut the rail himself.'],
    [()=>knows('martha'),'Martha asked to die at home. He called the ambulance.'],
    [held,'Lily left him a letter under the loose stone at the well.']]},
  {id:'martha',name:'Martha Pruitt',role:'Walt’s wife. Raised stock at the farm.',
    met:()=>has('well-carving') || ['letter-well','letter-pier','letter-meadow','letter-cleft'].some(read),base:[
    'She’d sit up all night with a sick calf.',
    'Walt generally came in from chores to find she’d already booked the vet.'],later:[
    [()=>knows('martha'),'She bought the yearling in 2001 and cut the J herself.'],
    [()=>read('letter-pier'),'She asked to die at home. Walt had the water running.']]},
  {id:'reyes',name:'Rosa Reyes, DVM',role:'Vet. Valley Large Animal.',base:[
    'Thirty years in practice.',
    'She likes to pick the ground while the horse can still walk to it.'],later:[
    [()=>knows('why'),'She was booked to put Juniper down that Sunday at seven.'],
    [()=>read('exam-oct'),'Her dog is sixteen and blind. Rosa carries her down the three steps.'],
    [held,'“The hand who brought her in held her for me.”'],
    [gus,'“Gus Varga came up from the mill and held the rope.”'],
    [down,'Dale called her from the falls track.']]},
  {id:'gus',name:'Gus Varga',role:'Runs the mill.',met:()=>has('gus-warned'),base:[
    '“Those were good keepers out of my own cellar.”',
    '“Tell Walt he still owes me.”'],later:[
    [()=>read('gus-bill'),'He stood in the pond holding her until the apple cleared.'],
    [()=>knows('why') && read('gus-bill'),'Six dollars for the apples. Nothing for going in the pond.'],
    [held,'Three oak rails delivered to the north fence. Labour, none.'],
    [gus,'Gus held her for Reyes and took his rope home again.']]},
  {id:'earl',name:'Earl',role:'Neighbour. Keeps the weather book at the north well.',base:[
    'He takes the wind at the pump house four times a day.',
    'He keeps a carbon of every letter to the county.'],later:[
    [()=>read('earl-log'),'The evening the rail went, he walked over with a jar of beans.'],
    [()=>knows('cut') && read('earl-log'),'He saw Walt at the fence with a saw. He never told anyone.']]},
  {id:'lily',name:'Lily Pruitt',role:'Walt’s granddaughter. Twelve.',base:[
    'Grandpa took the binocular strap up to the last hole for her.',
    'She ran off thirty copies of the flyer at school.'],later:[
    [()=>read('lily-lookout'),'“I could get six horses in the binoculars at once.”'],
    [()=>knows('cut') && read('lily-lookout'),'She has a photograph of the rail. She knows it was cut.'],
    [held,'She washed the bucket out. There was still feed in the bottom.']]},
  {id:'dale',name:'Dale',role:'Works on the pine landing crew.',base:[
    'He put the doe down below the second bend and called it in.',
    'He calls the chestnut Gregory.'],later:[
    [seen,'He carries a flake of hay up the falls track every morning.'],
    [()=>knows('why'),'He left the little bunches she’d chewed up for Reyes to see.'],
    [held,'Dale and Gus put in three new oak rails the following morning.'],
    [gus,'Three new oak rails in the north fence by the next morning.'],
    [down,'He came up with her hay and found her down under the tree.']]},
  {id:'ann',name:'Ann Pruitt',role:'Walt’s daughter. Handling the sale of the farm.',base:[
    '“The gelding and the dog are Dad’s.”',
    '“I’ve paid the phone through January.”'],later:[
    [seen,'“If anybody rings about a horse, the farm number still works.”'],
    [()=>knows('why'),'Reyes has Ann’s number. The arrangements are for first light.'],
    [held,'Ann gave Reyes consent over the phone.'],
    [gus,'Reyes spoke to Ann by phone before six forty-eight.']]},
  {id:'juniper',name:'Juniper',role:'Chestnut mare. Foaled in 2000.',
    met:()=>story2.mare.met || named(),base:[
    'Grey through the face. Hollows above the eyes.',
    'One white sock, left hind. Black spot where the hoof begins.'],later:[
    [seen,'She leaves the band to stand alongside the gelding.'],
    [()=>knows('why'),'She takes a mouthful of hay, works at it and drops it.'],
    [held,'The grass just outside the end stall. 6.48 a.m.'],
    [gus,'Gus held her. She died at six forty-eight.'],
    [down,'Twice she got her forefeet out in front of her. She couldn’t rise.']]},
];
// Met before any paper names her, she is only an old chestnut mare.
const named=()=>has('phone') || ['journal','exam-oct','invoice-nov','flyer','letter-well'].some(read);
const byId=new Map(people.map(p=>[p.id,p]));
const known=p=>p.id in story2.cards;
const lines=p=>[...p.base,...p.later.filter(([when])=>when()).map(([,text])=>text)];
const fresh=p=>lines(p).length>story2.cards[p.id];

// Anyone the player has now come across gets a card (value: how many lines have been looked at).
export function meetPeople(who) {
  let added=null;
  for(const p of people)if(!known(p) && (p.id===who || p.met?.())){story2.cards[p.id]=0;if(p.id===who)added=p;}
  return added;
}
export const news=()=>people.some(p=>known(p) && fresh(p));

export function card(id) {
  const p=byId.get(id),el=document.createElement('article'),nameless=id==='juniper' && !named();
  el.className='person';el.dataset.person=id;
  const img=new Image(400,500);img.src=`portraits/${id}.webp`;img.alt='';img.decoding='async';
  const text=document.createElement('div'),h=document.createElement('h3'),role=document.createElement('p');
  h.textContent=nameless?'Chestnut mare, old':p.name;role.className='role';role.textContent=nameless?'':p.role;
  text.append(h,role);
  const now=lines(p),old=story2.cards[id]||0;
  now.forEach((line,i)=>{const q=document.createElement('p');q.textContent=line;if(old && i>=old)q.className='new';text.append(q);});
  el.append(img,text);
  story2.cards[id]=now.length;
  return el;
}
// The list: a row per person met, in the order met.
export function roster(open) {
  return Object.keys(story2.cards).filter(id=>byId.has(id)).map(id=>{
    const p=byId.get(id),b=document.createElement('button'),img=new Image(96,120),name=document.createElement('span');
    img.src=`portraits/${id}.webp`;img.alt='';
    name.textContent=id==='juniper' && !named()?'Chestnut mare, old':p.name;
    b.className='who';b.dataset.person=id;b.append(img,name);
    if(fresh(p)){const dot=document.createElement('i');dot.title='Something new';b.append(dot);}
    b.onclick=()=>open(id);
    return b;
  });
}
