import * as T from 'three';
import {papers} from './papers.js';
import {dawn,leaf} from './clues.js';
import {story2} from './story.js';
import {saveStory,resetStory} from './world.js';

const $=id=>document.getElementById(id);
const byId=new Map(papers.map(p=>[p.id,p]));
const points={
  farm:[1,-36], mill:[-10,-569.5], homestead:[-898,-608.5],
  orchard:[747,-471], forest:[-860.5,-1862],
  lake:[-103,-1029], falls:[483.3,-2038.5]
};
export function journal(field,camera,canvas,closeMenu,examine,sound) {
  const reader=$('journal'),body=$('paperBody'),heading=$('paperTitle'),back=$('paperBack');
  let rider;
  function close() {
    reader.hidden=true;
    if(reader.contains(document.activeElement))$('menuToggle').focus({preventScroll:true});
  }
  function open(title,index=false) {
    closeMenu();
    back.hidden=index;
    heading.textContent=title;
    body.className='';
    body.replaceChildren();
    reader.hidden=false;
    body.scrollTop=0;
    reader.classList.toggle('index',index);
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
      reader.animate([{transform:'translateY(22px) rotate(1deg)',opacity:0},{}],{duration:280,easing:'ease-out'});
  }
  function read(page) {
    open(page.title);
    sound('paper',.087);
    body.className=page.kind;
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
  }
  function index() {
    open('Papers',true);
    for(const id of story2.papers) {
      const page=byId.get(id);
      if(!page || page.when)continue;
      const row=document.createElement('button');
      row.dataset.page=id;
      row.append(leaf(page),page.title);
      row.onclick=()=>{read(page);back.focus();};
      body.append(row);
    }
    $('paperClose').focus();
  }
  $('openJournal').onclick=back.onclick=index;
  $('paperClose').onclick=close;
  $('resetStory').onclick=()=>{if(confirm('Reset story and return to the farm?'))resetStory();};
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape' && !reader.hidden){close();e.stopImmediatePropagation();}
    if(e.key!=='Enter' || e.repeat || !reader.hidden || !$('playMenu').hidden || !rider)return;
    if(e.target!==$('menuToggle') && e.target.closest?.('button,input,select,textarea,[contenteditable]'))return;
    const {x,z,yaw}=rider;
    let best,limit=9;
    for(const mesh of available()) {
      const p=mesh.getWorldPosition(new T.Vector3());
      const dx=p.x-x,dz=p.z-z,d=dx*dx+dz*dz;
      if(d>limit || dx*Math.cos(yaw)-dz*Math.sin(yaw)<=0)continue;
      best=mesh;limit=d;
    }
    if(!best)return;
    e.preventDefault();e.stopImmediatePropagation();collect(best);
  },true);

  function find(id) {
    if(!story2.evidence.has(id)){story2.evidence.add(id);saveStory();}
  }
  function* available() {
    for(const {papers} of field.sites.values())
      for(const mesh of papers??[])if(mesh.visible)yield mesh;
  }
  function collect(mesh) {
    const id=mesh.userData.paper;
    const paper=byId.get(id);
    if(!paper || paper.when || story2.papers.has(id))return;
    story2.papers.add(id);
    for(const clue of paper.evidence)story2.evidence.add(clue);
    mesh.visible=false;
    saveStory();
    read(paper);
  }
  // Raycast only the nearby paper surfaces and only on a tap, never an orbit.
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
    const hit=ray.intersectObjects([...available()],false)[0];
    if(hit)collect(hit.object);
  });
  function update(s,t,playing) {
    rider=playing && !s.crash && !s.flight?s:null;
    for(const {papers} of field.sites.values())
      for(const mesh of papers??[])mesh.visible=!story2.papers.has(mesh.userData.paper);
    if(!playing)return;
    for(const [id,[x,z]] of Object.entries(points)) {
      if(id==='lake' && !dawn(t))continue;
      if((x-s.x)**2+(z-s.z)**2<36)find(id);
    }
    if(Math.abs(Math.hypot(s.x+870,s.z+1240)-8)<4)find('meadow');
  }
  return {update,close};
}
