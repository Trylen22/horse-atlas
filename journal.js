import * as T from 'three';
import {papers} from './papers.js';
import {dawn,leaf} from './clues.js';
import {story2} from './story.js';
import {saveStory,resetStory} from './world.js';
import {closeUp} from './cinema.js';
import {card,roster,meetPeople,news} from './cards.js';
import {pages,page as print,fresh} from './album.js';

const $=id=>document.getElementById(id);
const byId=new Map(papers.map(p=>[p.id,p]));
const points={
  farm:[1,-36], mill:[-6,-575.5], homestead:[-898,-608.5],
  orchard:[747,-471], forest:[-860.5,-1862],
  lake:[-103,-1029], falls:[483.3,-2038.5]
};
export function journal(field,camera,canvas,closeMenu,examine,sound,film) {
  const reader=$('journal'),body=$('paperBody'),heading=$('paperTitle'),back=$('paperBack');
  let rider,folding=null;
  function close() {
    reader.hidden=true;
    if(reader.contains(document.activeElement))$('menuToggle').focus({preventScroll:true});
  }
  function open(title,index=false) {
    closeMenu();
    back.hidden=index;back.textContent='‹ '+(title==='People' || title==='Album'?title:'Papers');
    heading.textContent=title;
    body.className='';
    body.replaceChildren();
    reader.hidden=false;
    body.scrollTop=0;
    reader.classList.toggle('index',index);
    folding=null;
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
      reader.animate([{transform:'translateY(22px) rotate(1deg)',opacity:0},{}],{duration:280,easing:'ease-out'});
  }
  // The first paper by someone brings their card in above it; it folds into the corner after a few seconds or on a scroll.
  function introduce(id) {
    const box=document.createElement('div'),el=card(id);
    box.className='intro';box.append(el);body.prepend(box);
    const mine=folding={};
    const fold=()=>{if(folding!==mine)return;folding=null;box.classList.add('folded');body.removeEventListener('scroll',fold);};
    setTimeout(()=>body.addEventListener('scroll',fold),400);
    setTimeout(fold,6500);
    box.onclick=()=>{if(box.classList.contains('folded')){box.classList.remove('folded');}else {folding=mine;fold();}};
  }
  function person(id) {
    open('People');
    body.className='people';
    body.append(card(id));
    saveStory();
    back.onclick=()=>index('people');
  }
  function photo(id) {
    const {title,node}=print(id);
    open('Album');
    body.className='photo';body.setAttribute('aria-label',title);
    body.append(node);
    back.onclick=()=>index('album');
  }
  function read(page,first=false) {
    open(page.title);
    back.onclick=()=>index();
    sound('paper',.087);
    body.className=page.kind;
    const when=document.createElement('time');when.textContent=page.dated;body.append(when);
    const met=meetPeople(page.who);
    let pen=false,table;
    for(const line of page.lines) {
      if(page.kind==='invoice' && line==='*Ballpoint*'){pen=true;continue;}
      if(page.kind==='log' && line.startsWith('|')) {
        if(line.startsWith('|---'))continue;
        if(!table) {
          table=document.createElement('table');
          body.append(table);
        }
        const row=table.insertRow();
        for(const value of line.slice(1,-1).split('|')) {
          const cell=document.createElement(row.rowIndex?'td':'th');
          cell.textContent=value.trim();row.append(cell);
        }
        continue;
      }
      const p=document.createElement('p');
      if(pen)p.className='ballpoint';
      if(line.startsWith('**'))p.append(document.createElement('b'));
      (p.firstChild??p).textContent=line.replaceAll('**','');
      body.append(p);
    }
    if(page.see) {
      const link=document.createElement('button');
      link.className='see';
      link.textContent='See it';
      link.title=page.see;
      link.onclick=()=>{close();examine(page.see);};
      body.append(link);
    }
    if(first && met)introduce(met.id);
    if(met)saveStory();
  }
  function index(tab='papers') {
    open({people:'People',album:'Album'}[tab]??'Papers',true);
    body.className=tab==='papers'?'':tab;
    meetPeople();
    const tabs=document.createElement('nav');
    for(const [id,word] of [['papers','Papers'],['people','People'],['album','Album']]) {
      const b=document.createElement('button');b.textContent=word;b.dataset.tab=id;b.setAttribute('aria-pressed',id===tab);
      if(id==='people' && news() || id==='album' && tab!=='album' && fresh())b.append(document.createElement('i'));
      b.onclick=()=>index(id);tabs.append(b);
    }
    body.append(tabs);
    if(tab==='album'){body.append(...pages(id=>{photo(id);back.focus();}));$('paperClose').focus();return;}
    if(tab==='people') {
      const row=document.createElement('div');row.className='roster';
      row.append(...roster(person));body.append(row);
      if(!row.children.length){const p=document.createElement('p');p.className='none';p.textContent='Nobody yet.';body.append(p);}
      $('paperClose').focus();
      return;
    }
    for(const id of story2.papers) {
      const page=byId.get(id);
      if(!page)continue;
      const row=document.createElement('button');
      row.dataset.page=id;
      const name=document.createElement('span'),when=document.createElement('small');
      when.textContent=page.dated;name.append(page.title,when);row.append(leaf(page),name);
      row.onclick=()=>{read(page);back.focus();};
      body.append(row);
    }
    $('paperClose').focus();
  }
  $('openJournal').onclick=()=>index();
  $('paperClose').onclick=close;
  $('resetStory').onclick=()=>{if(confirm('Reset story and return to the farm?'))resetStory();};
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape' && !reader.hidden){close();e.stopImmediatePropagation();}
    if(e.key!=='Enter' || e.repeat || !reader.hidden || !$('playMenu').hidden || !rider)return;
    if(e.target!==$('menuToggle') && e.target.closest?.('button,input,select,textarea,[contenteditable]'))return;
    const best=reach();
    if(!best)return;
    e.preventDefault();e.stopImmediatePropagation();collect(best);
  },true);

  // What he is standing at: within 3 m and roughly in front of his nose. A paper always wins over a prop.
  function reach() {
    if(!rider || film?.active || film?.scene)return null;
    const {x,z,yaw}=rider,c=Math.cos(yaw),s=Math.sin(yaw);
    let best=null,least=Infinity;
    for(const mesh of available()) {
      const p=mesh.getWorldPosition(new T.Vector3());
      const dx=p.x-x,dz=p.z-z,d=Math.hypot(dx,dz),front=(dx*c-dz*s)/Math.max(d,.01);
      const paper=!!mesh.userData.paper;
      if(d>3 || front<(paper?.05:.4))continue;
      const score=d*(1.6-.6*front)+(paper?0:10);
      if(score<least){best=mesh;least=score;}
    }
    return best;
  }
  // The one prompt in the game: a small label at the thing itself, only while he is standing at it.
  const prompt=document.createElement('button');
  prompt.id='reach';prompt.hidden=true;$('view').append(prompt);
  let target=null,lookFor=0;
  const point=new T.Vector3();
  prompt.onclick=()=>{if(target)collect(target);};
  function offer(now) {
    if(now-lookFor>120) {
      lookFor=now;
      const next=reader.hidden && $('playMenu').hidden ? reach() : null;
      target=next && !(next.userData.evidence && story2.evidence.has(next.userData.evidence)) ? next : null;
      prompt.hidden=!target;
      if(target){const word=target.userData.paper?'Read':target.userData.evidence==='halter-cleft'?'Take':'Look';
        if(prompt.dataset.word!==word){prompt.dataset.word=word;prompt.innerHTML=word+' <kbd>Enter</kbd>';}}
    }
    if(!target)return;
    target.getWorldPosition(point);point.y+=.24;point.project(camera);
    const box=canvas.getBoundingClientRect(),w=box.width,h=box.height;
    const behind=point.z>1;
    prompt.style.left=Math.min(w-74,Math.max(74,behind?w/2:(point.x+1)*w/2))+'px';
    prompt.style.top=Math.min(h-150,Math.max(96,behind?h*.6:(1-point.y)*h/2))+'px';
  }

  const due=paper=>!paper.when || paper.when(story2);
  // A paper that is handed over instead of found.
  function receive(id) {
    story2.papers.add(id);saveStory();read(byId.get(id),true);
  }
  function find(id) {
    if(story2.evidence.has(id))return false;
    story2.evidence.add(id);saveStory();return true;
  }
  function visible(object) {
    for(let p=object;p;p=p.parent)if(!p.visible)return false;
    return true;
  }
  function* available(tap=false) {
    for(const {papers,props} of field.sites.values()) {
      for(const mesh of papers??[])if(visible(mesh))yield mesh;
      for(const mesh of props??[]) {
        if(!visible(mesh))continue;
        if(tap) {
          const p=mesh.getWorldPosition(new T.Vector3());
          if((p.x-rider.x)**2+(p.z-rider.z)**2>36)continue;
        }
        yield mesh;
      }
    }
  }
  function collect(mesh) {
    const clue=mesh.userData.evidence;
    if(clue) {
      if(find(clue))sound('paper',.03);
      if(clue==='halter-cleft'){story2.mare.halter='carried';saveStory();}      // he takes it with him
      if(film && rider){prompt.hidden=true;target=null;closeUp(film,mesh,rider);}
      return;
    }
    const id=mesh.userData.paper;
    const paper=byId.get(id);
    if(!paper || !due(paper) || story2.papers.has(id))return;
    story2.papers.add(id);
    for(const clue of paper.evidence)story2.evidence.add(clue);
    mesh.visible=false;
    saveStory();
    read(paper,true);
  }
  // Only raycast registered surfaces on a tap, never an orbit.
  let down;
  canvas.addEventListener('pointerdown',e=>{down=e;});
  canvas.addEventListener('pointercancel',()=>{down=null;});
  canvas.addEventListener('pointerup',e=>{
    if(!down || down.pointerId!==e.pointerId || Math.hypot(e.clientX-down.clientX,e.clientY-down.clientY)>7)return;
    down=null;
    if(!rider || !reader.hidden)return;
    const box=canvas.getBoundingClientRect(),ray=new T.Raycaster();
    ray.setFromCamera({x:2*(e.clientX-box.left)/box.width-1,y:1-2*(e.clientY-box.top)/box.height},camera);
    ray.far=30;
    const hit=ray.intersectObjects([...available(true)],true)[0];
    if(!hit) {
      // A thin or open thing (a coil of rope) is missed easily: take what the tap landed beside.
      let near=null,least=44;
      for(const m of available(true)) {
        const q=m.getWorldPosition(new T.Vector3());
        if(q.distanceTo(camera.position)>30)continue;
        q.project(camera);
        const gap=Math.hypot((q.x+1)*box.width/2-(e.clientX-box.left),(1-q.y)*box.height/2-(e.clientY-box.top));
        if(q.z<1 && gap<least){near=m;least=gap;}
      }
      if(near)collect(near);
      return;
    }
    let mesh=hit.object;
    while(mesh && !mesh.userData.paper && !mesh.userData.evidence)mesh=mesh.parent;
    if(mesh && visible(hit.object))collect(mesh);
  });
  function update(s,t,playing) {
    rider=playing && !s.crash && !s.flight?s:null;
    offer(performance.now());
    for(const {papers,props} of field.sites.values()) {
      for(const mesh of papers??[])mesh.visible=!story2.papers.has(mesh.userData.paper) && due(byId.get(mesh.userData.paper));
      for(const mesh of props??[])if(mesh.userData.evidence==='halter-cleft')mesh.visible=story2.mare.halter==='cleft' || film?.active;
    }
    const lookout=(t>=16/24 || t<=6/24) && (s.x+1040)**2+(s.z+2355)**2<=64;
    const band=field.sites.get('lookout')?.band;
    if(band)band.visible=lookout && !field.herd?.horses?.length;
    if(!playing)return;
    if(rider && lookout)find('lookout-view');
    for(const [id,[x,z]] of Object.entries(points)) {
      if(id==='lake' && !dawn(t))continue;
      if((x-s.x)**2+(z-s.z)**2<36)find(id);
    }
    if(Math.abs(Math.hypot(s.x+870,s.z+1240)-8)<4)find('meadow');
  }
  return {update,close,receive,find,photo,index};
}
