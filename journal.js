import * as T from 'three';
import {pages} from './pages.js';
import {dawn,leaf} from './clues.js';
import {story,saveStory,resetStory} from './world.js';

const $=id=>document.getElementById(id);
const points={
  farm:[1,-36], mill:[-10,-569.5], homestead:[-898,-608.5], letter:[-915,-616],
  orchard:[747,-471], forest:[-860.5,-1862], board:[-857.4,-1863],
  lake:[-103,-1029], falls:[483.3,-2038.5]
};
export function journal(field,camera,canvas,closeMenu,examine,sound) {
  const reader=$('journal'),body=$('paperBody'),heading=$('paperTitle'),back=$('paperBack');
  function close() {
    reader.hidden=true;
    if(reader.contains(document.activeElement))$('menuToggle').focus({preventScroll:true});
  }
  function open(title,index=false) {
    closeMenu();
    back.hidden=index;
    heading.textContent=title;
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
    for(const [i,line] of page.lines.entries()) {
      const note=line.startsWith('> ');
      const p=document.createElement(note?'blockquote':'p');
      if(!i && (page.lines[1].startsWith('> ') || page.site==='hidden'))p.className='caption';
      else if(page.site==='hidden')p.className='lily';
      p.innerHTML=line.replace(/^> /,'').replace(/~~(.+?)~~/g,'<s>$1</s>').replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');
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
    open('Journal',true);
    for(const page of pages) {
      if(!story.pages.has(page.site)){
        if(page.extra)continue;
        const blank=document.createElement('div');
        blank.className='torn';
        blank.setAttribute('role','img');blank.ariaLabel='Unfound page';
        body.append(blank);continue;
      }
      const row=document.createElement('button');
      row.dataset.page=page.site;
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
  },true);

  function find(id) {
    if(!story.clues.has(id)){story.clues.add(id);saveStory();}
  }
  function collect(name) {
    if(story.pages.has(name))return;
    story.pages.add(name);
    if(name==='hidden')story.ended=true;
    saveStory();
    const mesh=field.sites.get(name)?.page;
    if(mesh)mesh.visible=false;
    read(pages.find(p=>p.site===name));
  }
  // Raycast only the nearby paper surfaces and only on a tap, never an orbit.
  let down;
  canvas.addEventListener('pointerdown',e=>{down=e;});
  canvas.addEventListener('pointercancel',()=>{down=null;});
  canvas.addEventListener('pointerup',e=>{
    if(!down || down.pointerId!==e.pointerId || Math.hypot(e.clientX-down.clientX,e.clientY-down.clientY)>7)return;
    down=null;
    const box=canvas.getBoundingClientRect(),ray=new T.Raycaster();
    ray.setFromCamera({x:2*(e.clientX-box.left)/box.width-1,y:1-2*(e.clientY-box.top)/box.height},camera);
    ray.far=30;
    for(const [name,{page,notice}] of field.sites) {
      if(page?.visible && ray.intersectObject(page).length)return collect(name);
      if(notice && ray.intersectObject(notice).length) {
        find(({homestead:'letter',forest:'board'})[name]??name);
        open(pages.find(p=>p.site===name).title);
        const img=document.createElement('img');
        img.src=notice.material.map.image.toDataURL();
        img.alt=pages.find(p=>p.site===name).lines[1].slice(2).replaceAll('~~','');
        body.append(img);return;
      }
    }
  });
  function update(s,t,playing) {
    for(const [name,{group,page}] of field.sites) {
      if(!page)continue;
      page.visible=!story.pages.has(name);
      if(!page.visible || !playing || s.crash || s.flight)continue;
      const dx=group.position.x+page.position.x-s.x,dz=group.position.z+page.position.z-s.z;
      if(dx*dx+dz*dz<16)collect(name);
    }
    if(!playing)return;
    for(const [id,[x,z]] of Object.entries(points)) {
      if(id==='lake' && !dawn(t) || id==='farm' && story.ended)continue;
      if((x-s.x)**2+(z-s.z)**2<36)find(id);
    }
    if(Math.abs(Math.hypot(s.x+870,s.z+1240)-8)<4)find('meadow');
  }
  return {update,close,collect};
}
