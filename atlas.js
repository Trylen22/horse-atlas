import { createScan } from './registration.js';
import { splitHead, grainMap, boneMaterial } from './specimen.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const views = { Left:[0,0,-1], Right:[0,0,1], Cranial:[1,0,0], Caudal:[-1,0,0], Dorsal:[0,1,-.00001] };
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const title = s => s[0].toUpperCase() + s.slice(1);
const V = T.Vector3;
const layout = `
<main>
  <article>
    <canvas aria-label="Equine skeleton"></canvas>
    <div id="tags"></div>
    <header>
      <button id="return">← Back to horse</button>
      <button id="fit" aria-keyshortcuts="F" title="Fit to view (F)">Fit</button>
      <button id="detail">Skull detail</button>
      <button id="labels" aria-pressed="false">Labels</button>
      <button id="quiz" aria-pressed="false">Quiz</button>
    </header>
    <footer>
      <nav aria-label="Camera view">${Object.keys(views).map(v=>`<button>${v}</button>`).join('')}</nav>
      <small>Drag to orbit　·　Scroll to zoom　·　Right-drag to pan</small>
    </footer>
    <output hidden></output>
  </article>
  <aside>
    <div id="quizbox" hidden aria-live="polite"></div>
    <div id="facts" hidden></div>
    <div id="catalog">
      <h1>Horse Atlas</h1>
      <small>177 bones and fragments in 5 regions</small>
      <input type="search" aria-label="Search bones" placeholder="Search bones or Latin names" autocomplete="off">
      <div id="regions"></div>
    </div>
    <button id="about" aria-label="About this model">ⓘ　About this model</button>
  </aside>
</main>
<button id="skip">Skip transition</button>
<dialog aria-label="About this model">
  <h2>About this model</h2>
  <p>The photographed skull is split approximately at the jaw. Choosing a tooth switches to the segmented SA Anatomy head. The 177 selectable pieces include fused bones and individual teeth. Confidence describes identification in this model.</p>
  <p>There are 17 thoracic vertebrae and 17 rib pairs (usually 18 each). The withers peak at T9 instead of T4–T6. The skull, sacrum, each hip bone and each radius–ulna are fused.</p>
  <p>Two upper incisors share one piece. Each arcade has eight cheek teeth with uncertain identities. Canines, hyoid, sternum, costal cartilages, splints, proximal sesamoids, navicular bones, separate fibulae, accessory carpals and fused first/second tarsals are absent. C2 in the carpus has a small palmar artifact.</p>
  <h2>Sources</h2>
  <p>Models adapted under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank">CC BY 4.0</a>. The skeleton was scaled and segmented. Both heads were cleaned, simplified and scaled separately.</p>
  <p><a href="https://sketchfab.com/3d-models/horse-skeleton-e31cac68387d4d8e9d4eccdbc319ceab" target="_blank">Horse Skeleton</a> by SA Anatomy</p>
  <p><a href="https://sketchfab.com/3d-models/horse-equus-ferus-caballus-ea9a974658fc4cab9860b75024f51791" target="_blank">Horse (Equus ferus caballus)</a> by University of Edinburgh Open.Ed. CT courtesy of Dr. Tobias Schwarz, adapted by Brian Mather, Royal (Dick) School of Veterinary Studies.</p>
  <p><a href="https://sketchfab.com/3d-models/lebka-kone-horse-skull-b2b5037626514e88bf183db22acbc8bc" target="_blank">Lebka koně – Horse skull</a> by matousekfoto</p>
  <p>Horse page by liangforstudy, <a href="https://github.com/liangforstudy/fireship-fable-5-2-horse-with-addons" target="_blank">fireship-fable-5-2-horse-with-addons</a> (MIT), from typescript.dev / Fireship.</p>
  <form method="dialog"><button>Close</button></form>
</dialog>`;

// Project the same triangles used for picking into each regional index illustration.
function silhouette(meshes, region) {
  const c = document.createElement('canvas');
  c.width = 180; c.height = 120;
  const ctx = c.getContext('2d');
  for (const active of [false,true]) {
    ctx.fillStyle = active ? '#87decc' : '#717980';
    for (const m of meshes) {
      if ((m.bone.region === region) !== active) continue;
      const g = m.artist.geometry, p = g.attributes.position;
      const tri = [new V(), new V(), new V()];
      ctx.beginPath();
      for (let i=0; i<(g.index?.count ?? p.count); i+=3) {
        for (let k=0;k<3;k++) {
          const point=tri[k].fromBufferAttribute(p,g.index ? g.index.getX(i+k) : i+k).applyMatrix4(m.matrixWorld);
          point.set(90-60*point.x,115-60*point.y,0);
        }
        const [a,b,c]=tri;
        // Keep one winding so the front and back faces don't cancel in the fill.
        if ((b.x-a.x)*(c.y-a.y)<(b.y-a.y)*(c.x-a.x)) continue;
        ctx.moveTo(a.x,a.y);
        ctx.lineTo(b.x,b.y);
        ctx.lineTo(c.x,c.y);
        ctx.closePath();
      }
      ctx.fill();
    }
  }
  return c.toDataURL();
}

export async function createAtlas(back) {
  const loader = new GLTFLoader();
  const [{bones}, {scene:skeleton}, photo, buffer, jaw] = await Promise.all([
    fetch('data/bones.json').then(r=>r.json()), loader.loadAsync('assets/skeleton-bones.glb'),
    loader.loadAsync('assets/skull-photo.glb'), fetch('assets/occlusion.bin').then(r=>r.arrayBuffer()),
    fetch('assets/jaw.bin').then(r=>r.arrayBuffer())
  ]);
  const dialog = document.createElement('dialog');
  dialog.id = 'atlas';
  dialog.setAttribute('aria-label','Horse Atlas');
  dialog.innerHTML = layout;
  const $ = selector => dialog.querySelector(selector);
  const canvas = $('canvas'), stage = $('article'), tip = $('output'), facts = $('#facts');
  const renderer = new T.WebGLRenderer({canvas, antialias:false});
  // Supersample instead of MSAA. ANGLE GL dropped geometry on the first hover with MSAA.
  renderer.setPixelRatio(Math.min(Math.max(1.4, devicePixelRatio), 1.75));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(34,1,.001,50);
  const orbit = new OrbitControls(camera,canvas);
  orbit.minDistance = .025;
  orbit.maxDistance = 15;
  orbit.zoomToCursor = true;
  const ivory = new T.MeshStandardMaterial({color:0xeadac0,roughness:.68,side:T.DoubleSide});
  const env=new RoomEnvironment(), pmrem=new T.PMREMGenerator(renderer);
  scene.environment=pmrem.fromScene(env,.06).texture;
  scene.environmentIntensity=.36;
  env.dispose(); pmrem.dispose();
  const scan=photo.scene.getObjectByName('skull_photo');
  const parts=splitHead(scan,bones,new Uint8Array(jaw)), grain=grainMap(), plane={value:-5};
  let offset=0;
  function paint(m) {
    m.material=m.base;
    m.base.emissive.set(m===mark?(markGood?0x19c46a:0xff8a00):m===hot?0x87420c:m===choice && scope!=='bone'?0x036350:0);
  }
  for (const [x,y,z,power,color] of [[2,4,-3,2.65,0xfff6eb],[-2,2,3,2.9,0xe1edff],[-2,-1,-2,.48,0xffd7b2]]) {
    const light = new T.DirectionalLight(color,power);
    light.position.set(x,y,z);
    scene.add(light);
  }
  scene.add(skeleton);
  const meshes = bones.map((bone,i)=>{
    const m = skeleton.getObjectByName(bone.id);
    m.bone = bone;
    const count=m.geometry.attributes.position.count;
    const ao=new Uint8Array(buffer,offset,count);
    offset+=count;
    m.artist={geometry:m.geometry,material:boneMaterial(m,ao,grain,null,plane)};
    if(i<2) {
      m.geometry=parts[i];
      m.photo={geometry:m.geometry,material:boneMaterial(m,null,grain,scan.material.map,plane)};
      bone.note='Photographed skull and mandible, separated approximately along the bite. Select a tooth to see the labeled dental model.';
    }
    m.base=m.material=(m.photo||m.artist).material;
    m.box = new T.Box3().setFromObject(m);
    return m;
  });
  let mark=null, markGood=false, quiz=null;
  let choice, hot, scope = 'all', head, flight, direction = 'Left', labels = false;
  const visible = () => meshes.filter(m=>m.visible);
  const buttons = [...dialog.querySelectorAll('nav button')];
  const render = () => {
    renderer.render(scene,camera);
    drawLabels();
  };
  function markView(view) {
    direction = view;
    buttons.forEach(b=>b.setAttribute('aria-pressed',b.textContent===view));
  }
  orbit.addEventListener('change',render);
  orbit.addEventListener('start',()=>{ flight = null; markView(null); clearHover(); });
  function frame(view, items=visible(), instant=false) {
    clearHover();
    markView(view);
    const box = new T.Box3();
    if (scope==='head') box.setFromObject(head);
    else items.forEach(m=>box.union(m.box));
    const center=box.getCenter(new V());
    // Solve the perspective frustum at each box corner, including its depth.
    // Fit preserves an arbitrary orbit as well as the named views.
    const eye=view?new V(...views[view]).normalize():camera.position.clone().sub(orbit.target).normalize();
    const right=new V().crossVectors(camera.up,eye).normalize();
    const up=new V().crossVectors(eye,right);
    const tan=Math.tan(camera.fov*Math.PI/360);
    const room=Math.max(.25,1-(stage.clientWidth<600?132:192)/stage.clientHeight);
    const dx=tan*camera.aspect*.89,dy=tan*room*(items.length===1?.86:1);
    let distance=.06;
    const v=new V();
    for(const bounds of scope==='head'?[box]:items.map(m=>m.box)) {
      for(let i=0;i<8;i++) {
        v.set(i&1?bounds.max.x:bounds.min.x,i&2?bounds.max.y:bounds.min.y,
          i&4?bounds.max.z:bounds.min.z).sub(center);
        distance=Math.max(distance,v.dot(eye)+Math.max(Math.abs(v.dot(right))/dx,Math.abs(v.dot(up))/dy));
      }
    }
    const end = new T.Spherical().setFromVector3(eye.setLength(distance));
    const start = new T.Spherical().setFromVector3(camera.position.clone().sub(orbit.target));
    const aim = orbit.target.clone(), time = performance.now();
    const angle = end.theta-start.theta;
    const arc = Math.atan2(Math.sin(angle),Math.cos(angle));
    const move = now=>{
      if (flight!==move) return;
      const t = instant || reduced() ? 1 : T.MathUtils.smoothstep(now-time,0,560);
      orbit.target.lerpVectors(aim,center,t);
      camera.position.setFromSphericalCoords(T.MathUtils.lerp(start.radius,end.radius,t),
        T.MathUtils.lerp(start.phi,end.phi,t),start.theta+arc*t).add(orbit.target);
      orbit.update();
      if (t<1) requestAnimationFrame(move);
      else { flight = null; render(); }
    };
    flight = move;
    move(time);
  }
  buttons.forEach(b=>b.onclick=()=>frame(b.textContent));
  function fit() {
    if(!$('main').inert && !$('dialog').open) frame(direction,choice?[choice]:visible());
  }
  $('#fit').onclick=fit;
  function resize() {
    if (!dialog.open || !stage.clientHeight) return;
    const w=stage.clientWidth, h=stage.clientHeight;
    if(dialog.classList.contains('scanning')) renderer.setSize(innerWidth,innerHeight,false);
    else renderer.setSize(w,h,false);
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
    frame(direction || 'Left',undefined,true);
  }
  new ResizeObserver(resize).observe(stage);
  function clearHover() {
    tip.hidden=true;
    if (!hot) return;
    const prev=hot; hot=null; paint(prev);
    render();
  }
  const ray = new T.Raycaster();
  function pick(e) {
    if (scope==='head') return;
    const r=canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height),camera);
    return ray.intersectObjects(visible(),false)[0]?.object;
  }
  let press;
  canvas.addEventListener('pointerdown',e=>{press=e.isPrimary && e.button===0 ? e : null;});
  canvas.addEventListener('pointerup',e=>{
    if (!press || Math.hypot(e.clientX-press.clientX,e.clientY-press.clientY)>5) return;
    const m=pick(e);
    if (quiz) { if (m) quiz.click(m); return; }
    if (m) choose(m,false);
  });
  canvas.addEventListener('pointerleave',clearHover);
  canvas.addEventListener('pointermove',e=>{
    if (e.buttons || flight || e.pointerType==='touch' || quiz) return;
    const m=pick(e);
    if (hot!==m) {
      clearHover();
      if (!m) return;
      hot=m;
      paint(m);
      const b=m.bone;
      tip.innerHTML=`<b>${b.name}</b><em>${b.latin}</em><small>${title(b.region)} · ${b.confidence} confidence</small><small>${b.note}</small>`;
      tip.hidden=false;
      render();
    }
    if (!hot) return;
    tip.style.left=Math.max(4,Math.min(e.clientX+16,stage.clientWidth-tip.offsetWidth-6))+'px';
    tip.style.top=(e.clientY+tip.offsetHeight+20>innerHeight ? e.clientY-tip.offsetHeight-12 : e.clientY+16)+'px';
  });
  function drawLabels() {
    if (!labels) return;
    const occupied=[], tags=$('#tags');
    tags.replaceChildren();
    const w=stage.clientWidth,h=stage.clientHeight;
    for (const m of choice ? [choice,...visible()] : visible()) {
      const p=m.box.getCenter(new V()).project(camera);
      const x=(p.x+1)*w/2, y=(1-p.y)*h/2;
      const half=m.bone.short.length*3.9+12;
      if (Math.abs(p.z)>1 || x<half || x>w-half || y<80 || y>h-100 ||
          occupied.some(a=>Math.abs(a.y-y)<34 && Math.abs(a.x-x)<a.half+half)) continue;
      // Don't project far-side labels through the nearer limb.
      const side = camera.position.z - orbit.target.z;
      if (scope!=='bone' && m!==choice && Math.abs(side)>.4*camera.position.distanceTo(orbit.target)
          && m.bone.side===(side>0?'left':'right')) continue;
      const tag=document.createElement('span');
      tag.className='tag';
      tag.style.left=x+'px'; tag.style.top=y+'px';
      tag.textContent=m.bone.short;
      tags.append(tag);
      occupied.push({x,y,half});
      if (occupied.length>=14) break;
    }
  }
  $('#labels').onclick=()=>{
    labels=!labels;
    $('#labels').setAttribute('aria-pressed',labels);
    $('#tags').replaceChildren();
    drawLabels();
  };
  const search=$('input'), regions=$('#regions');
  for (const region of new Set(bones.map(b=>b.region))) {
    const group=document.createElement('details');
    group.innerHTML=`<summary><img alt="" src="${silhouette(meshes,region)}">${title(region)}<small></small></summary>`;
    regions.append(group);
    for (const m of meshes.filter(m=>m.bone.region===region)) {
      const b=m.bone;
      m.row=document.createElement('button');
      m.row.textContent=b.name;
      m.key=[b.name,b.short,b.latin,b.group,b.region,b.side,b.id].join(' ').toLowerCase();
      m.row.onclick=()=>choose(m,true);
      group.append(m.row);
    }
  }
  const empty=document.createElement('p');
  empty.textContent='No matching bones. Try a region or a shorter name.';
  regions.after(empty);
  search.oninput=()=>{
    const q=search.value.trim().toLowerCase();
    for (const m of meshes) m.row.hidden=!q.split(/\s+/).every(word=>m.key.includes(word));
    for (const group of regions.children) {
      const count=group.querySelectorAll('button:not([hidden])').length;
      group.querySelector('small').textContent=count;
      group.hidden=!count;
      group.open=!!q;
    }
    empty.hidden=meshes.some(m=>!m.row.hidden);
  };
  function show(mode) {
    clearHover();
    scope=mode;
    skeleton.visible=mode!=='head';
    if (head) head.visible=!skeleton.visible;
    const dental=choice?.bone.region==='skull' && !choice.photo;
    for (const m of meshes) {
      const source=dental?m.artist:m.photo||m.artist;
      m.geometry=source.geometry;
      m.base=source.material;
      if(m.photo) m.box.copy(m.geometry.boundingBox || new T.Box3().setFromObject(m));
      m.visible=mode==='all' || m===choice || (mode==='region' && m.bone.region===choice.bone.region);
      if(!dental && m.bone.region==='skull' && !m.photo) m.visible=false;
      paint(m);
      m.row.setAttribute('aria-pressed',m===choice);
    }
    $('#catalog').hidden=$('#labels').hidden=mode==='head';
    $('#detail').textContent=mode==='head'?'Skeleton':'Skull detail';
    facts.hidden=!choice && mode!=='head';
    $('aside').scrollTop=0;
    if (choice) {
      const b=choice.bone;
      const caveat={
        'carpus':'No separate accessory carpal. The second carpal has a small palmar artifact.',
        'tarsus':'The fused first and second tarsals are absent.',
        'thoracic vertebrae':'The withers peak at T9 here, usually T4–T6.'
      }[b.group] || ({'thoracic limb':'Splint bones, proximal sesamoids and navicular bones are absent.',
        'pelvic limb':'No separate fibula, splint bones, proximal sesamoids or navicular bones.'})[b.region];
      facts.innerHTML=`<h2>${b.name}</h2><em>${b.latin}</em>
        <small>${title(b.region)} · ${title(b.side)} · ${b.confidence} confidence</small>
        ${b.note?`<p>${b.note}</p>`:''}${caveat?`<p>${caveat}</p>`:''}
        <div id="actions"><button aria-pressed="${mode==='bone'}">Isolate</button><button aria-pressed="${mode==='region'}">Isolate region</button><button>Show all</button></div>`;
      const [one,region,all]=facts.querySelectorAll('button');
      one.onclick=()=>{show('bone');frame(direction||'Left');};
      region.onclick=()=>{show('region');frame(direction||'Left');};
      all.onclick=()=>reset(false);
    }
    render();
  }
  function choose(m,fly) {
    choice=m;
    show(fly?'all':scope);
    if (fly) frame(m.bone.side==='right'?'Right':'Left',[m]);
  }
  function storyView(focus) {
    const id={
      'Skull, orbit':'skull', 'Thoracic limb':'radius_ulna_l',
      'Skull, cheek teeth':'cheek_upper_l_4', 'Vertebral column, caudal vertebrae':'cd06'
    }[focus];
    if(!id) {
      // A bone by its name or id (the vet bill's lines): select it and frame it.
      const m=focus && meshes.find(m=>m.bone.name===focus || m.bone.id===focus);
      if(!m)return;
      choice=m;
      show('region');
      m.row.parentElement.open=true;
      m.row.scrollIntoView({block:'center'});
      frame(m.bone.side==='right'?'Right':'Left',[m],true);
      return;
    }
    choice=meshes.find(m=>m.bone.id===id);
    show('region');
    choice.row.parentElement.open=true;
    let items=visible();
    // The orbit is part of the fused skull. Frame its lateral window on
    // the photographic mesh, without inventing a separate selectable bone.
    if(id==='skull')items=[{box:new T.Box3(new V(1.00,1.49,-.13),new V(1.31,1.81,.01))}];
    if(id==='cd06')items=items.filter(m=>m.bone.group==='caudal vertebrae');
    if(id==='cheek_upper_l_4')items=items.filter(m=>m.bone.id.startsWith('cheek_'));
    frame('Left',items,true);
  }
  function reset(instant=true) {
    choice=null;
    search.value=''; search.oninput();
    if (labels) $('#labels').click();
    show('all');
    frame('Left',undefined,instant);
  }
  $('#detail').onclick=async()=>{
    if (scope==='head') return reset();
    const button=$('#detail');
    button.disabled=true;
    button.textContent='Loading CT…';
    try {
      if (!head) {
        head=(await loader.loadAsync('assets/head-ct.glb')).scene;
        head.traverse(o=>{if(o.isMesh)o.material=ivory;});
        head.visible=false;
        scene.add(head);
      }
      if (!dialog.open || $('main').inert) return;
      choice=null;
      show('head');
      facts.innerHTML='<h2>Skull detail</h2><em>Equus ferus caballus</em><p>University of Edinburgh CT reconstruction. Orbit to inspect the skull and mandible. This separate scan has no individual bone labels.</p><button>Show all</button>';
      facts.querySelector('button').onclick=()=>reset();
      frame('Left',undefined,true);
    } catch(error) {
      console.error(error);
      button.textContent='Retry CT';
    } finally { button.disabled=false; }
  };

  // ── Quiz ── Find it: a bone is named, click it. Name it: a bone is lit, pick its name from four from the same
  // region (the mirror-image bone is often one of them, so laterality counts). Only bones visible in the normal
  // skeleton view are asked (the separate dental and skull-part models are not).
  const box=$('#quizbox'), REGIONS=['all','skull','vertebral column','thorax','thoracic limb','pelvic limb'];
  const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
  function startQuiz(mode='find',region='all') {
    if (scope==='head') reset(true);
    choice=null; if (labels) $('#labels').click();
    show('all');
    const pool=visible().filter(m=>region==='all'||m.bone.region===region);
    quiz={mode,region,pool,deck:shuffle(pool.slice()),score:0,asked:0,streak:0,target:null,answered:false,click:quizClick};
    $('#quiz').setAttribute('aria-pressed','true');
    $('#catalog').hidden=true; facts.hidden=true; box.hidden=false;
    nextQuestion();
  }
  function stopQuiz() {
    quiz=null; mark=null; ghost(false); box.hidden=true; box.innerHTML='';
    $('#quiz').setAttribute('aria-pressed','false'); $('#catalog').hidden=false;
    for (const m of meshes) paint(m);
    reset(false);
  }
  // Name it: everything but the lit bone goes translucent, so a bone behind the scapula or inside the ribcage
  // still shows. ghost(false) puts every material back.
  function ghost(on,keep) {
    for (const m of meshes) for (const mat of new Set([m.material,m.base])) {
      if (!mat) continue;
      const g=on && m!==keep;
      if (mat.userData.op===undefined) mat.userData.op=[mat.transparent,mat.opacity,mat.depthWrite];
      const [tr,op,dw]=mat.userData.op;
      mat.transparent=g||tr; mat.opacity=g?.22:op; mat.depthWrite=g?false:dw; mat.needsUpdate=true;
    }
  }
  function setMark(m,good=false) { const prev=mark; mark=m; markGood=good; if(prev)paint(prev); if(m)paint(m); render(); }
  function head2() {
    const r=quiz.region==='all'?'All regions':title(quiz.region);
    return `<div class="qtop"><h2>Quiz</h2><button data-q="stop">Done</button></div>
      <div class="qmodes"><button data-q="find" aria-pressed="${quiz.mode==='find'}">Find it</button><button data-q="name" aria-pressed="${quiz.mode==='name'}">Name it</button></div>
      <select aria-label="Region">${REGIONS.map(x=>`<option value="${x}"${x===quiz.region?' selected':''}>${x==='all'?'All regions':title(x)}</option>`).join('')}</select>
      <small class="qscore">${quiz.score} / ${quiz.asked}${quiz.streak>2?` · streak ${quiz.streak}`:''} · ${r}</small>`;
  }
  function wire() {
    box.querySelector('[data-q=stop]').onclick=stopQuiz;
    for (const b of box.querySelectorAll('[data-q=find],[data-q=name]')) b.onclick=()=>startQuiz(b.dataset.q,quiz.region);
    box.querySelector('select').onchange=e=>startQuiz(quiz.mode,e.target.value);
    const nx=box.querySelector('[data-q=next]'); if (nx) nx.onclick=nextQuestion;
  }
  function nextQuestion() {
    if (!quiz.deck.length) quiz.deck=shuffle(quiz.pool.slice());
    const t=quiz.target=quiz.deck.pop(); quiz.answered=false;
    if (quiz.mode==='find') {
      setMark(null); ghost(false);
      box.innerHTML=head2()+`<p class="qask">Find</p><p class="qname">${t.bone.name}</p><p class="qhint">Click it on the skeleton. Orbit and zoom as needed.</p>`;
      frame(direction||'Left',undefined);
    } else {
      setMark(t); ghost(true,t);
      const same=quiz.pool.filter(m=>m!==t && m.bone.region===t.bone.region);
      const mirror=same.filter(m=>m.bone.group===t.bone.group && m.bone.side!==t.bone.side);
      const pickFrom=shuffle(same.filter(m=>!mirror.includes(m)));
      const opts=shuffle([t,...mirror.slice(0,1),...pickFrom].filter((m,i,a)=>a.indexOf(m)===i).slice(0,4));
      while (opts.length<4) { const o=quiz.pool[Math.floor(Math.random()*quiz.pool.length)]; if(!opts.includes(o)) opts.push(o); }
      box.innerHTML=head2()+`<p class="qask">Name the lit bone</p><div class="qopts">${opts.map(o=>`<button data-id="${o.bone.id}">${o.bone.name}</button>`).join('')}</div>`;
      for (const b of box.querySelectorAll('.qopts button')) b.onclick=()=>answer(meshes.find(m=>m.bone.id===b.dataset.id),b);
      frame(t.bone.side==='right'?'Right':'Left',near(t));
    }
    wire();
  }
  // The bone with its neighbours: close enough to see it, wide enough to know where it is.
  function near(t) {
    const c=new T.Vector3(),o=new T.Vector3(); t.box.getCenter(c);
    const r=Math.max(.32,t.box.getSize(o).length()*1.6);
    return quiz.pool.filter(m=>m===t || m.box.getCenter(o).distanceTo(c)<r);
  }
  function quizClick(m) { if (quiz.mode==='find' && !quiz.answered) answer(m); }
  function answer(m,btn) {
    const t=quiz.target; quiz.answered=true; quiz.asked++;
    const right=m===t;
    if (right) { quiz.score++; quiz.streak++; } else quiz.streak=0;
    setMark(t,right);
    let msg;
    if (quiz.mode==='find') msg=right?'Correct.':`That's the <b>${m.bone.name}</b>. The ${t.bone.name.toLowerCase()} is lit.`;
    else {
      for (const b of box.querySelectorAll('.qopts button')) { b.disabled=true; if (b.dataset.id===t.bone.id) b.classList.add('right'); }
      if (!right && btn) btn.classList.add('wrong');
      msg=right?'Correct.':`It's the <b>${t.bone.name}</b>.`;
    }
    const old=box.querySelector('.qresult'); old?.remove();
    box.querySelector('.qscore').outerHTML=`<small class="qscore">${quiz.score} / ${quiz.asked}${quiz.streak>2?` · streak ${quiz.streak}`:''} · ${quiz.region==='all'?'All regions':title(quiz.region)}</small>`;
    box.insertAdjacentHTML('beforeend',`<div class="qresult ${right?'ok':'no'}"><p>${msg}</p><em>${t.bone.latin}</em><small>${title(t.bone.region)}${t.bone.note?` · ${t.bone.note}`:''}</small><button data-q="next">Next</button></div>`);
    wire();
    box.querySelector('[data-q=next]').focus({preventScroll:true});
    if (quiz.mode==='find' && !right) frame(t.bone.side==='right'?'Right':'Left',near(t));
  }
  $('#quiz').onclick=()=>quiz?stopQuiz():startQuiz();
  dialog.quizState=()=>quiz && {mode:quiz.mode,target:quiz.target?.bone.id,score:quiz.score,asked:quiz.asked};   // tests
  dialog.addEventListener('keydown',e=>{ if (quiz?.answered && (e.key==='Enter'||e.key===' ') && !e.target.closest('select')) { e.preventDefault(); nextQuestion(); } });
  $('#about').onclick=()=>$('dialog').showModal();
  $('#return').onclick=back;
  dialog.oncancel=e=>{e.preventDefault();if ($('main').inert) $('#skip').click(); else back();};
  document.body.append(dialog);
  const scanCamera=new T.PerspectiveCamera(34,1,.01,50);
  let rig;
  function normalLayout() {
    dialog.classList.remove('scanning');
    dialog.style.opacity='';
    dialog.style.removeProperty('--panels');
    plane.value=-5;
    if(rig) rig.pose(0);
    if(!dialog.open) return;
    renderer.setSize(stage.clientWidth,stage.clientHeight,false);
    render();
  }
  return {
    reduced, fit,
    open(){dialog.showModal();resize();reset();},
    transition(skip,A,quick,enter){
      $('main').inert=true;
      $('#skip').hidden=false;
      $('#skip').onclick=skip;
      $('#skip').focus();
      if(quick) return 0;
      if(rig?.animal!==A) {
        rig?.dispose();
        rig=createScan(A,meshes,plane);
        scene.add(rig.shell);
      }
      if(enter) return 0;
      // Pull back from a close-up before running the scan in reverse.
      const pos=camera.position.clone(), aim=orbit.target.clone();
      const needsFlight=choice || scope==='head' || direction!=='Left';
      reset();
      if(!needsFlight && pos.distanceTo(camera.position)<.01 && aim.distanceTo(orbit.target)<.01) return 0;
      camera.position.copy(pos);
      orbit.target.copy(aim);
      orbit.update();
      frame('Left');
      return 560;
    },
    sweep(k,quick){
      if(quick) {
        dialog.style.opacity=k;
        return;
      }
      if(!dialog.classList.contains('scanning')) {
        if(flight) frame('Left',undefined,true);
        dialog.classList.add('scanning');
        renderer.setSize(innerWidth,innerHeight,false);
      }
      const smooth=T.MathUtils.smoothstep;
      const settle=smooth(k,.765,1);
      const visibility=smooth(k,.205,.30);
      dialog.style.opacity=visibility;
      dialog.style.setProperty('--panels',smooth(k,.87,1));
      dialog.style.setProperty('--catalog',smooth(k,.38,.65));
      plane.value=T.MathUtils.lerp(1.78,-1.45,T.MathUtils.clamp((k-.30)/.48,0,1));
      rig.pose(1-settle);
      const w=innerWidth,h=innerHeight;
      const viewport=document.querySelector('#view').getBoundingClientRect();
      const startDistance=Math.max(4.35,5.7*viewport.height/viewport.width)*h/viewport.height;
      const target=new V(.22,1,0).lerp(orbit.target,settle);
      const distance=T.MathUtils.lerp(startDistance,camera.position.distanceTo(orbit.target)*h/stage.clientHeight,settle);
      scanCamera.position.copy(target);
      scanCamera.position.z-=distance;
      scanCamera.lookAt(target);
      scanCamera.setViewOffset(w,h,(w-T.MathUtils.lerp(viewport.width,stage.clientWidth,settle))/2,
        (h-T.MathUtils.lerp(viewport.height,stage.clientHeight,settle))/2,w,h);
      renderer.render(scene,scanCamera);
    },
    ready(focus){normalLayout();storyView(focus);$('main').inert=false;$('#skip').hidden=true;$('#return').focus();},
    close(){dialog.close();normalLayout();}
  };
}
