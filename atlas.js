import { ahead, bytes, forget, json, percent, photoSkull } from './feed.js';
import { createScan } from './registration.js';
import { loadSoft, LAYERS } from './soft.js';
import { createSection, PLANES } from './section.js';
import { createSight } from './sight.js';
import { createCompare } from './compare.js';
import { marker } from './grade.js';
import { DIFFER } from './differ.js';
import { splitHead, grainMap, boneMaterial } from './specimen.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const views = { Left:[0,0,-1], Right:[0,0,1], Cranial:[1,0,0], Caudal:[-1,0,0], Dorsal:[0,1,-.00001], Medial:[0,0,1], Ventral:[-.15,-1,-.3], Belly:[0,-1,-.00001] };      // Belly: straight up from below, with no button of its own; Medial: the right half away, and the left seen from inside; Ventral: from underneath, a little to the left
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const title = s => s[0].toUpperCase() + s.slice(1);
const V = T.Vector3;
const layout = `
<main>
  <article>
    <canvas aria-label="Horse anatomy"></canvas>
    <div id="tags"></div>
    <div id="pins"></div>
    <header>
      <button id="return" aria-label="← Back to horse">← Back<span> to horse</span></button>
      <button id="fit" aria-keyshortcuts="F" title="Fit to view (F)">Fit</button>
      <button id="detail">Skull detail</button>
      <button id="section" aria-pressed="false" title="Cut through everything with a flat plane">Section</button>
      <button id="labels" aria-pressed="false">Labels</button>
      <button id="quiz" aria-pressed="false">Quiz</button>
      <button id="full" aria-pressed="false" aria-label="Full screen" title="Full screen" hidden><svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true"><path d="M3.5 7.5v-4h4M12.5 3.5h4v4M16.5 12.5v4h-4M7.5 16.5h-4v-4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    </header>
    <footer>
      <div id="cut" role="group" aria-label="Section" hidden></div>
      <nav aria-label="Camera view">${Object.keys(views).filter(v=>v!=='Belly').map(v=>`<button>${v}</button>`).join('')}</nav>
      <small>Drag to orbit　·　Scroll to zoom　·　Right-drag to pan</small>
    </footer>
    <output hidden></output>
  </article>
  <aside>
    <div id="quizbox" hidden aria-live="polite"></div>
    <div id="facts" hidden></div>
    <div id="catalog">
      <div id="animal" role="group" aria-label="Animal"><button data-animal="horse">Horse</button><button data-animal="cow">Cow</button></div>
      <h1>Horse Atlas</h1>
      <small id="count"></small>
      <div id="layers" role="group" aria-label="Layers"></div>
      <input type="search" aria-label="Search the atlas" placeholder="Search names, Latin, nerves" autocomplete="off">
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
  <p>Two upper incisors share one piece. Each arcade has eight cheek teeth with uncertain identities. Canines and fused first/second tarsals are absent. The scan also lacked the hyoid, sternum, costal cartilages, splints, proximal sesamoids, navicular bones, fibulae and accessory carpals; those shown here are modelled from Sisson's descriptions, not scanned. C2 in the carpus has a small palmar artifact.</p>
  <p>The muscles, tendons, ligaments, organs, vessels and nerves are reconstructions. Each was modeled from its textbook attachments or course on these bones and compared with the plates in Sisson; none was scanned. Vessels and nerves are drawn a little thick, and only the main branches are shown. The pelvic organs are a mare’s. Organs change size and place as they fill and move, the bowel most of all; its coils are shortened. Use them for position and relations, not for exact size. The two sides mirror each other.</p>
  <p>Section cuts through everything that is showing. The cut faces are filled in by the program: the thickness of bone, the walls of hollow organs and what fills them are typical values, not taken from a scan. Parts are modelled one at a time, so small gaps and overlaps show between them.</p>
  <p>The sinuses, conchae and palate are simplified, and are placed inside the scanned skull, not taken from it. The hoof is modelled round the scanned coffin bone, from drawings; its laminae are drawn larger and fewer than the 600 or so in a real hoof. Joint pouches, bursae and tendon sheaths are drawn as if filled with fluid: in a healthy horse most are flat, and only the swellings can be seen or felt. They show where a pouch lies, and are not a guide to placing a needle. Lymph nodes come in clusters that vary from horse to horse: each group shows where to look, not how many there are.</p>
  <h2>Sources</h2>
  <p>Soft tissue after Septimus Sisson, <a href="https://www.gutenberg.org/ebooks/75996" target="_blank">A Text-Book of Veterinary Anatomy</a> (1910, public domain) and its plates after Ellenberger and Baum and after Schmaltz. Attachments of the shoulder girdle, rump and thigh checked against Payne and others, Journal of Anatomy, 2005: <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC1571521/" target="_blank">pelvic limb</a>, <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC1571467/" target="_blank">thoracic limb</a>. Names follow current usage. The clinical notes, the modern names, the spinal levels of the nerves and some of the organ sizes are general knowledge and have not been checked by a veterinarian: compare them with your course notes.</p>
  <p>Models adapted under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank">CC BY 4.0</a>. The skeleton was scaled and segmented. Both heads were cleaned, simplified and scaled separately.</p>
  <p><a href="https://sketchfab.com/3d-models/horse-skeleton-e31cac68387d4d8e9d4eccdbc319ceab" target="_blank">Horse Skeleton</a> by SA Anatomy</p>
  <p><a href="https://sketchfab.com/3d-models/horse-equus-ferus-caballus-ea9a974658fc4cab9860b75024f51791" target="_blank">Horse (Equus ferus caballus)</a> by University of Edinburgh Open.Ed. CT courtesy of Dr. Tobias Schwarz, adapted by Brian Mather, Royal (Dick) School of Veterinary Studies.</p>
  <p><a href="https://sketchfab.com/3d-models/lebka-kone-horse-skull-b2b5037626514e88bf183db22acbc8bc" target="_blank">Lebka koně – Horse skull</a> by matousekfoto</p>
  <p>Horse page by liangforstudy, <a href="https://github.com/liangforstudy/fireship-fable-5-2-horse-with-addons" target="_blank">fireship-fable-5-2-horse-with-addons</a> (MIT), from typescript.dev / Fireship.</p>
  <form method="dialog"><button>Close</button></form>
</dialog>`;

// What the cow changes in the layout: her own sources, and no CT.
const COW_ABOUT=`
  <h2>About this model</h2>
  <p>This is the head of the cow. The rest of her is still being made.</p>
  <p>The skull and jaw are scans of one animal, a bull collected in 1983. The lower incisors were missing from the specimen; those shown are modelled. The two halves of the lower jaw are separate bones, joined at the front by fibrous tissue, and can be chosen one at a time. The scan holds only the outside of the skull, so in the Medial view and in Section the bone is a hollow shell of even thickness, and the nose, palate, throat and sinuses inside it are modelled and simplified.</p>
  <p>The muscles, vessels, nerves and glands are reconstructions. Each was modelled from its textbook attachments or course on this skull and compared with the plates in Sisson; none was scanned. Vessels and nerves are drawn a little thick, and only the main branches are shown.</p>
  <p>Names follow modern veterinary usage. Attachments follow Sisson. Nerve supplies and clinical notes are general teaching added here and have not been checked by a vet. Use this to learn with, not to diagnose or treat.</p>
  <h2>Sources</h2>
  <p>Soft tissue after Septimus Sisson, <a href="https://www.gutenberg.org/ebooks/75996" target="_blank">A Text-Book of Veterinary Anatomy</a> (1910, public domain) and its plates after Ellenberger and Baum.</p>
  <p>Skull and jaw: <a href="https://doi.org/10.48370/OFD/CR4JZV" target="_blank">Bos taurus 146091</a>, Zoological collection of the Mammal Research Institute, Polish Academy of Sciences, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank">CC BY 4.0</a>. Aligned, simplified, cut into pieces and moved to a closed bite.</p>
  <form method="dialog"><button>Close</button></form>`;

// Project the same triangles used for picking into each regional index illustration.
function silhouette(meshes, region) {
  // The horse stands on the bottom edge; the cow is fitted to the picture.
  let at=[90,60,115,60];
  if (meshes.length<50) { const box=new T.Box3(); meshes.forEach(m=>box.union(m.box)); const w=box.max.x-box.min.x,h=box.max.y-box.min.y,s=Math.min(170/w,112/h); at=[90+s*(box.min.x+box.max.x)/2,s,60+s*(box.min.y+box.max.y)/2,s]; }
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
          point.set(at[0]-at[1]*point.x,at[2]-at[3]*point.y,0);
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

// The cow's bones carry their shading in the vertex colours: how deep in a hollow each point lies.
function hollows(g) {
  const c=g.attributes.color; if (!c) return null;
  const ao=new Uint8Array(c.count); for (let i=0;i<c.count;i++) ao[i]=255*c.getX(i);
  g.deleteAttribute('color'); return ao;
}

export async function createAtlas(back, kind='horse', change, tell) {      // tell(percent) while it loads
  const loader = new GLTFLoader(), cow = kind==='cow', model=async url=>loader.parseAsync(await bytes(url),'');
  const says=tell && setInterval(()=>tell(percent(kind)),120); if (tell) tell(percent(kind));
  const [{bones}, {scene:skeleton}, photo, buffer, jaw, soft] = await Promise.all(cow ? [
    json('data/cow-bones.json'), model('assets/cow-bones.glb'), null, null, null, loadSoft('cow-')
  ] : [
    json('data/bones.json'), model('assets/skeleton-bones.glb'),
    photoSkull(), bytes('assets/occlusion.bin'), bytes('assets/jaw.bin'), loadSoft()
  ]).finally(()=>{ clearInterval(says); forget(kind); });
  const dialog = document.createElement('dialog');
  dialog.id = 'atlas';
  dialog.setAttribute('aria-label',cow?'Cow Atlas':'Horse Atlas');
  dialog.innerHTML = layout;
  if (cow) {
    dialog.querySelector('h1').textContent='Cow Atlas'; dialog.querySelector('canvas').setAttribute('aria-label','Cow anatomy');
    dialog.querySelector('#detail').remove(); dialog.querySelector('dialog').innerHTML=COW_ABOUT;
  }
  const $ = selector => dialog.querySelector(selector);
  const canvas = $('canvas'), stage = $('article'), tip = $('output'), facts = $('#facts'), bar = $('#cut');
  const renderer = new T.WebGLRenderer({canvas, antialias:false, stencil:true});
  // Supersample instead of MSAA. ANGLE GL dropped geometry on the first hover with MSAA.
  renderer.setPixelRatio(Math.min(Math.max(1.4, devicePixelRatio), 1.75));
  renderer.localClippingEnabled = cow;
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
  const parts=photo && splitHead(photo,bones,new Uint8Array(jaw)), grain=grainMap(), plane={value:-5};
  let offset=0;
  const lit=m=>m===mark?(markGood?0x19c46a:0xff8a00):m===hot?0x87420c:m===choice && scope!=='bone'?(m.layer==='organ'?0x02352b:m.layer?0x04705c:0x036350):0;
  function paint(m) { m.material=m.base; m.base.emissive.set(lit(m)); if (m.bone.on) stand(m); }
  function stand(m) {      // the pin that is meant is red and larger among the blue-green ones
    const own=m===choice || m===mark, k=own && m.box.min.distanceTo(m.box.max)<.03?1.5:1;
    m.base.color.set(own?0xe0200a:LAYERS.landmark.tint); if (own) m.base.emissive.set(m===mark && markGood?0x0b8a45:m===hot?0x87420c:0x5a0a00);
    m.scale.setScalar(k); m.position.copy(m.box.getCenter(new V())).multiplyScalar(1-k);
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
    const ao=buffer ? new Uint8Array(buffer,offset,count) : hollows(m.geometry);
    offset+=count;
    m.artist={geometry:m.geometry,material:boneMaterial(m,ao,grain,null,plane)};
    if(parts && i<2) {
      m.geometry=parts[i];
      m.photo={geometry:m.geometry,material:boneMaterial(m,null,grain,photo.map,plane)};
      bone.model='Photographed skull and mandible, separated approximately along the bite. Select a tooth to see the labelled dental model.';
    }
    m.base=m.material=(m.photo||m.artist).material;
    if (cow && bone.group==='horn') m.base.color.set(0x77624c); else if (cow && bone.group.startsWith('cheek')) m.base.color.set(0xe6dfcd);
    if (cow && /horn|teeth/.test(bone.group)) m.base.userData.porous.value=0;
    m.box = new T.Box3().setFromObject(m);
    return m;
  });
  // The soft tissue lies over the bones in layers. Whatever is chosen from the list, layers above it turn to glass.
  scene.add(soft.group);
  const every=[...meshes,...soft.items], on={bone:true,organ:true,lymph:true,hoof:true,synovial:false,landmark:false,tendon:true,artery:true,vein:true,nerve:true,muscle_deep:true,muscle_sup:true,skin:false}, peeled=new Set();
  const rank=m=>m.layer?LAYERS[m.layer].rank:0;
  let above=9, half=false;
  const VESSEL=['artery','vein','nerve'], NESTED=new Set(['organ','lymph','hoof']);      // nested: one lies inside another, so a quiz has to see through them
  let mark=null, markGood=false, quiz=null;
  let choice, hot, scope = 'all', head, flight, direction = 'Left', labels = false;
  const visible = () => every.filter(m=>m.visible && !(m.glass && m.glass<.4) && (!m.layer || soft.group.visible));
  const beside=createCompare(kind,(to,part,tell)=>change(to,part && {...part,open:beside.opened()},tell));
  const cut=createSection(renderer,camera,visible), sight=createSight(renderer,scene,camera);
  const whole = () => meshes.filter(m=>m.visible).concat(meshes.some(m=>m.visible)?[]:visible());      // what a view of everything is framed on
  const buttons = [...dialog.querySelectorAll('nav button')];
  const render = () => {
    if (cut.on) cut.face();
    renderer.render(scene,camera);
    if (cut.on && scope!=='head') cut.draw(lit);
    drawLabels(); drawPins();
  };
  function markView(view) {
    direction = view;
    buttons.forEach(b=>b.setAttribute('aria-pressed',b.textContent===view));
  }
  orbit.addEventListener('change',render);
  orbit.addEventListener('start',()=>{ flight = null; markView(null); clearHover(); });
  let framed;
  function frame(view, items=cut.on?cutFace():scope==='all'?whole():visible(), instant=false) {
    framed=items;
    clearHover();
    if (view && half!==(view==='Medial')) { half=!half; halve(); }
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
    const under=cut.on?bar.offsetHeight+8:0, room=Math.max(.25,1-((stage.clientWidth<600 || innerWidth<=850?132:192)+under)/stage.clientHeight);      // clear of the bars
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
    center.addScaledVector(up,-under*distance*tan/stage.clientHeight);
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
  buttons.forEach(b=>b.onclick=()=>{ if (cut.on && b.textContent==='Medial') setCut('Sagittal',0,true); else frame(b.textContent,quiz?.room); });
  function fit() {
    if(!$('main').inert && !$('dialog').open) frame(direction,choice && !cut.on?[choice]:undefined);
  }
  $('#fit').onclick=fit;
  function resize() {
    if (!dialog.open || !stage.clientHeight) return;
    const w=stage.clientWidth, h=stage.clientHeight;
    if(dialog.classList.contains('scanning')) renderer.setSize(innerWidth,innerHeight,false);
    else renderer.setSize(w,h,false);
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
    // A new window shape keeps what was being looked at, and a view turned by hand is left alone.
    if (direction) frame(direction,cut.on?undefined:framed,true); else render();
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
    if (cut.on) return cut.pick(ray);
    if (on.landmark) { const m=nearPin(e.clientX-r.left,e.clientY-r.top,e.pointerType==='touch'?22:12); if (m) return m; }
    return ray.intersectObjects(visible(),false).find(h=>!(half && h.point.z>0 && /^(skull|mandible|frontal_sinus)$/.test(h.object.bone.soft||h.object.bone.id)))?.object;
  }
  // A landmark's pin is a few pixels wide: near it counts, if nothing solid stands in front of it.
  function nearPin(x,y,reach) {
    const from=camera.position, others=visible();
    const near=others.filter(m=>m.bone.on).map(m=>{ const q=onScreen(m.anchor); return [q.z<1?Math.hypot(q.x-x,q.y-y):99,m]; }).filter(([d])=>d<reach).sort((a,b)=>a[0]-b[0]);
    for (const [,m] of near) {
      const way=m.anchor.clone().sub(from), far=way.length(); ray.set(from,way.divideScalar(far));
      const h=ray.intersectObjects(others,false)[0]; if (!h || h.object===m || h.distance>far-.012) return m;
    }
  }
  let press;
  canvas.addEventListener('pointerdown',e=>{press=e.isPrimary && e.button===0 ? e : null;});
  canvas.addEventListener('pointerup',e=>{
    if (!press || Math.hypot(e.clientX-press.clientX,e.clientY-press.clientY)>5) return;
    const m=pick(e);
    if (quiz) {      // an organ lies behind others: it counts if it is anywhere under the pointer
      if (quiz.mode==='pins') { const i=quiz.pins.findIndex(q=>q.m===m); if (i>=0) atPin(i); return; }
      const t=quiz.target; if (m) quiz.click(NESTED.has(quiz.subject) && ray.intersectObjects(visible(),false).some(h=>h.object===t || h.object.bone.soft===t.bone.soft)?t:m); return; }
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
      tip.innerHTML=m.layer ? `<b>${b.name}</b><em>${b.latin}</em><small>${b.one||LAYERS[m.layer].one}</small><small>${b.action}.</small>`
        : `<b>${b.name}</b><em>${b.latin}</em><small>${title(b.region)}</small><small>${b.rows?`${b.rows[0]}.`:b.note}</small>`;
      tip.hidden=false;
      render();
    }
    if (!hot) return;
    tip.style.left=Math.max(4,Math.min(e.clientX+16,stage.clientWidth-tip.offsetWidth-6))+'px';
    tip.style.top=(e.clientY+tip.offsetHeight+20>innerHeight ? e.clientY-tip.offsetHeight-12 : e.clientY+16)+'px';
  });
  // ── Labels ── Each names a part that can be seen, with a dot on the part. They ride along while the view turns, and
  // are chosen again when it comes to rest: closer in, more parts are big enough to name.
  const SPLIT=/^(skull|mandible|frontal_sinus)$/, split=m=>SPLIT.test(m.bone.soft||m.bone.id);
  let placed=[], settle=0;
  function survey() {      // the parts in sight, and the point of each on its surface
    const items=visible(), found=sight.look(items,every,half?split:null,stage.clientWidth/stage.clientHeight);
    const point=m=>{
      const at=found.get(m); if (!at) return null;
      ray.setFromCamera(new T.Vector2(at.x,at.y),camera);
      return ray.intersectObject(m,false).find(h=>!(half && h.point.z>0 && split(m)))?.point||null;
    };
    return {items,found,point};
  }
  const onScreen=p=>{ const q=p.clone().project(camera); return {x:(q.x+1)*stage.clientWidth/2,y:(1-q.y)*stage.clientHeight/2,z:q.z}; };
  function placeLabels() {
    placed=[]; $('#tags').replaceChildren();
    if (!labels || cut.on || scope==='head') return;
    const w=stage.clientWidth, h=stage.clientHeight, {found,point}=survey(), taken=[];
    const list=[...found].filter(([m,a])=>a.size>=(m.bone.on?1:9) && m!==choice).sort((a,b)=>!!b[0].bone.on-!!a[0].bone.on || b[1].size-a[1].size).map(([m])=>m);
    if (choice) list.unshift(choice);
    for (const m of list) {
      const p=point(m) || m===choice && (m.anchor?.clone() || m.box.getCenter(new V())); if (!p) continue;
      const {x,y,z}=onScreen(p), wide=m.bone.short.length*3.7+12;
      if (z>1 || x<wide || x>w-wide || y<100 || y>h-90 || taken.some(a=>a.name===m.bone.short || Math.abs(a.y-y)<35 && Math.abs(a.x-x)<a.wide+wide)) continue;
      const tag=document.createElement('button');
      tag.className='tag'; tag.tabIndex=-1; tag.textContent=m.bone.short; tag.onclick=()=>choose(m,false);
      if (m===choice) tag.classList.add('on');
      taken.push({x,y,wide,name:m.bone.short}); placed.push({m,p,tag}); $('#tags').append(tag);
      if (taken.length>=(w<600?16:34)) break;
    }
    ride(placed.map(q=>({at:q.p,el:q.tag,m:q.m})));
  }
  function ride(list) {
    for (const {at,el,m} of list) {
      const {x,y,z}=onScreen(at);
      el.style.left=x+'px'; el.style.top=y+'px';
      el.hidden=z>1 || !m.visible || y<60 || y>stage.clientHeight-60 || x<0 || x>stage.clientWidth;
    }
  }
  $('#tags').addEventListener('wheel',e=>{ e.preventDefault(); canvas.dispatchEvent(new WheelEvent('wheel',e)); },{passive:false});
  function drawLabels() {
    if (!labels) return;
    if (!cut.on) {
      ride(placed.map(q=>({at:q.p,el:q.tag,m:q.m})));
      clearTimeout(settle); settle=setTimeout(()=>{ if (labels && dialog.open) placeLabels(); },150);
      return;
    }
    // On a cut, its faces are named, the largest first.
    placed=[];
    const occupied=[], tags=$('#tags'), w=stage.clientWidth, h=stage.clientHeight;
    tags.replaceChildren();
    const faces=new Map(cut.crossing.map(([m])=>[m,cut.middle(m)]).filter(([,c])=>c).sort((a,b)=>b[1].area-a[1].area));
    for (const m of [...(faces.has(choice)?[choice]:[]),...faces.keys()]) {
      const {x,y,z}=onScreen(faces.get(m).p), wide=m.bone.short.length*3.9+12;
      if (Math.abs(z)>1 || x<wide || x>w-wide || y<80 || y>h-180 || occupied.some(a=>Math.abs(a.y-y)<34 && Math.abs(a.x-x)<a.wide+wide)) continue;
      const tag=document.createElement('span');
      tag.className='tag face'; tag.style.left=x+'px'; tag.style.top=y+'px'; tag.textContent=m.bone.short;
      tags.append(tag); occupied.push({x,y,wide});
      if (occupied.length>=30) break;
    }
  }
  $('#labels').onclick=()=>{
    labels=!labels;
    $('#labels').setAttribute('aria-pressed',labels);
    $('#tags').replaceChildren(); placed=[];
    if (cut.on) drawLabels(); else placeLabels();
  };
  const search=$('input[type=search]'), regions=$('#regions');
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
    for (const m of soft.items.filter(m=>m.layer==='bone' && m.bone.region===region && m.bone.side!=='right')) group.append(softRow(m));
  }
  // One row for each pair; choosing it takes the side facing the camera.
  for (const layer of ['skin','muscle_sup','muscle_deep','tendon','organ','artery','vein','nerve','lymph','hoof','synovial','landmark']) {
    if (!soft.items.some(m=>m.layer===layer)) continue;
    const group=document.createElement('details'), L=LAYERS[layer];
    group.innerHTML=`<summary><i style="background:${L.color}"></i>${L.name}<small></small></summary>`;
    regions.append(group);
    const list=soft.items.filter(m=>m.layer===layer && (m.bone.side!=='right' || !soft.items.some(o=>o!==m && o.bone.soft===m.bone.soft))).sort((a,b)=>a.bone.name.localeCompare(b.bone.name));
    for (const m of list) group.append(softRow(m));
  }
  function softRow(m) {
      const b=m.bone, twin=soft.items.find(o=>o.bone.soft===b.soft && o!==m);
      if (twin) { twin.twin=m; m.twin=twin; }
      m.row=document.createElement('button');
      m.row.textContent=b.name;
      m.key=[b.name,b.latin,b.nerve,b.region,LAYERS[m.layer].name,b.soft,...(b.rows||[])].join(' ').toLowerCase();
      m.row.onclick=()=>choose(twin && !m.bone.inner && !half && camera.position.z>orbit.target.z && direction!=='Left'?twin:m,true);
      if (twin) { twin.row=m.row; twin.key=m.key; }
      return m.row;
  }
  $('#count').textContent=`${bones.length+soft.items.filter(m=>m.layer==='bone').length} ${cow?'pieces of bone, horn and tooth':'bones and fragments'}, ${soft.items.filter(m=>m.bone.side!=='right' && !m.bone.rows).length} muscles, tendons and ligaments, ${soft.items.filter(m=>m.bone.side!=='right' && VESSEL.includes(m.layer)).length} vessels and nerves, ${soft.items.filter(m=>m.layer==='organ' && !(m.twin && m.bone.side==='right')).length} organs, ${new Set(soft.items.filter(m=>m.layer==='lymph').map(m=>m.bone.soft)).size} ${cow?'lymph nodes':'groups of lymph nodes and vessels'}${cow?'':`, ${soft.items.filter(m=>m.layer==='hoof' && m.bone.side!=='right').length} parts of the hoof and other horn, ${soft.items.filter(m=>m.layer==='synovial' && m.bone.side!=='right').length} joint pouches, bursae and sheaths, ${soft.items.filter(m=>m.layer==='landmark' && m.bone.side!=='right').length} bony landmarks`}`;
  const layers=$('#layers');
  for (const [key,L] of Object.entries(LAYERS).reverse()) {
    if (key!=='bone' && !soft.items.some(m=>m.layer===key)) continue;
    const b=document.createElement('button');
    b.dataset.layer=key; b.innerHTML=`<i style="background:${L.color}"></i>${L.short||L.name}`;
    b.onclick=()=>{ setLayer(key,!on[key]); };
    layers.append(b);
  }
  function setLayer(key,value) {
    on[key]=value; above=9;
    if (choice && (choice.layer||'bone')===key && !value) choice=null;
    show(choice?scope:'all');
  }
  const empty=document.createElement('p');
  empty.textContent='Nothing matches. Try a region, a nerve or a shorter name.';
  regions.after(empty);
  search.oninput=()=>{
    const q=search.value.trim().toLowerCase();
    const has=text=>q.split(/\s+/).every(word=>text.includes(word)), named=every.some(m=>has(m.key));
    for (const m of every) m.row.hidden=!has(named?m.key:`${m.key} ${m.bone.note} ${m.bone.action} ${m.layer?'':(m.bone.rows||[]).join(' ')}`.toLowerCase());      // no part is called that: look in the notes (“sweeney”)
    for (const group of regions.children) {
      const count=group.querySelectorAll('button:not([hidden])').length;
      group.querySelector('small').textContent=count;
      group.hidden=!count;
      group.open=!!q;
    }
    empty.hidden=every.some(m=>!m.row.hidden);
  };
  function show(mode) {
    clearHover();
    scope=mode;
    skeleton.visible=mode!=='head';
    if (head) head.visible=!skeleton.visible;
    const dental=choice?.bone.region==='skull' && !choice.photo;
    // Seen through everything over it: the inside of the shoulder is shown with the limb alone, so there too.
    const clear=above===.5 && (mode==='all' || mode==='region' && (under(choice) || choice.layer==='landmark'));
    // One vessel or nerve among hundreds: the rest fade, unless it lies bare on the surface.
    // A landmark is shown on its own bone: that stays solid, and what covers it turns to glass.
    const pin=choice?.layer==='landmark', ground=pin && boneOf(choice), base=pin?ground:!choice?.layer && choice;
    const thread=(mode==='all' || mode==='region') && VESSEL.includes(choice?.layer) && !choice.bone.skin;
    for (const m of meshes) {
      const source=dental?m.artist:m.photo||m.artist;
      m.geometry=source.geometry;
      m.base=source.material;
      if(m.photo) m.box.copy(m.geometry.boundingBox || new T.Box3().setFromObject(m));
      // What a vessel feeds (`near`) stays half clear beside it, and `keep` stays solid.
      // An organ is looked at through the ribs, the limbs or the skull. The backbone stays, to place it by.
      glass(m,!cut.on && m!==choice && m!==ground && clear && (m.bone.region!=='vertebral column' || choice?.bone.spine)?.2:0);
      m.visible=m===choice || m===ground || on.bone && (mode==='all' || mode==='supply' || (mode==='region' && m.bone.region===choice.bone.region));
      if(!cow && !dental && m.bone.region==='skull' && !m.photo) m.visible=false;
      paint(m);
      m.row.setAttribute('aria-pressed',m===choice);
    }
    soft.group.visible=mode!=='head' && !sweeping;
    for (const m of soft.items) {
      m.visible=m===choice || mode==='bone' && on.landmark && base && m.bone.on===base.bone.id || mode==='supply' && supply.has(m) || on[m.layer] && !peeled.has(m) && (mode==='all' || mode==='supply' && m.layer==='bone' || (mode==='region' && m.bone.region===choice.bone.region));
      glass(m,m.layer==='landmark'?0:pin && above<9 && !cut.on && m!==choice?(m.layer==='bone'?(clear?.2:0):.05):cut.on && m.layer!=='synovial'?0:m.layer==='synovial'?(m===choice?.72:choice?.layer==='synovial'?.4:.5):m===choice || choice?.bone.keep?.includes(m.bone.soft)?0:choice?.bone.near?.includes(m.bone.soft) && mode!=='supply'?.28:thread && VESSEL.includes(m.layer)?.1:m.bone.outer && choice && (mode==='all' || mode==='region') && !(choice.bone.skin && choice.layer===m.layer) && m.box.max.x>choice.box.min.x && m.box.min.x<choice.box.max.x && m.box.max.y>choice.box.min.y && m.box.min.y<choice.box.max.y?.13:mode==='supply'?(m.layer==='bone'?0:.5):(m.layer==='organ' || m.layer==='lymph' || quiz && m.layer==='hoof') && above<9 && mode==='all'?(!choice?(m.layer==='lymph'?0:.5):choice.layer==='organ' || choice.layer==='lymph'?.05:.09):clear?(m.layer.startsWith('muscle')||m.layer==='skin'?.018:m.layer==='bone'?.2:.08):(mode==='all' ? rank(m)>above : mode==='region' && under(choice) && SLING.has(m.bone.soft))?.13:0);
      paint(m);
      m.row.setAttribute('aria-pressed',!!choice && choice.bone.soft===m.bone.soft);
    }
    for (const m of every) m.cut=undefined;
    if (half) halve();
    for (const b of layers.children) b.setAttribute('aria-pressed',on[b.dataset.layer]);
    $('#catalog').hidden=$('#labels').hidden=$('#section').hidden=mode==='head';
    if ($('#detail')) $('#detail').textContent=mode==='head'?'Skeleton':'Skull detail';
    facts.hidden=!choice && mode!=='head';
    $('aside').scrollTop=0;
    if (choice?.layer) {
      const b=choice.bone, me=choice;
      facts.innerHTML=`<h2>${b.name}</h2><em>${b.latin}</em><small>${b.one||LAYERS[me.layer].one} · ${title(b.side)}</small>
        <dl>${b.rows?LAYERS[me.layer].rows.map((h,i)=>`<dt>${h}</dt><dd>${b.rows[i]}</dd>`).join(''):`<dt>Origin</dt><dd>${b.origin}</dd><dt>Insertion</dt><dd>${b.insertion}</dd><dt>Action</dt><dd>${b.action}</dd>${b.nerve?`<dt>Nerve</dt><dd>${b.nerve}</dd>`:''}`}</dl>
        ${b.match || b.on?'<div id="supplied"></div>':''}
        ${b.note?`<p>${b.note}</p>`:''}
        <div id="actions"><button aria-pressed="${mode==='bone'}">Isolate</button><button aria-pressed="${mode==='region'}">Isolate region</button><button>Hide</button><button>Show all</button></div>`;
      const [one,region,hide,all]=facts.querySelectorAll('#actions button');
      if (b.match) suppliedBy(me,mode);
      if (b.on) links([boneOf(me)]);
      one.onclick=()=>{show('bone');frame(direction||'Left');};
      region.onclick=()=>{show('region');frame(direction||'Left');};
      // Take it off, and its twin on the other side, to see what lies under it.
      hide.onclick=()=>{ peeled.add(me); peeled.add(me.twin); choice=null; show('all'); };
      all.onclick=()=>reset(false);
    } else if (choice) {
      const b=choice.bone, marks=soft.items.filter(m=>m.bone.on===b.id);
      facts.innerHTML=`<h2>${b.name}</h2><em>${b.latin}</em>
        <small>${title(b.region)} · ${title(b.side)}</small>
        ${b.rows?`<dl>${(b.heads||LAYERS.bone.rows).map((h,i)=>`<dt>${h}</dt><dd>${b.rows[i]}</dd>`).join('')}</dl>`:''}
        ${b.note?`<p>${b.note}</p>`:''}${b.model?`<small class="model">${b.model}</small>`:''}
        ${marks.length?`<h3>Landmarks</h3><div id="supplied"></div>`:''}
        <div id="actions"><button aria-pressed="${mode==='bone'}">Isolate</button><button aria-pressed="${mode==='region'}">Isolate region</button><button>Show all</button></div>`;
      links(marks);
      const [one,region,all]=facts.querySelectorAll('#actions button');
      one.onclick=()=>{show('bone');frame(direction||'Left');};
      region.onclick=()=>{show('region');frame(direction||'Left');};
      all.onclick=()=>reset(false);
    }
    if (choice) { const me=choice, at=$('#actions'); beside.panel(me.bone,me.layer?me.bone:null,at,()=>at.isConnected && choice===me); }
    render();
  }
  // From a bone to the landmarks on it, and back.
  function links(list) {
    for (const m of list) { const n=document.createElement('button'); n.textContent=m.layer?m.bone.name.replace(/ of the (?!forearm|scapular|extensor|trochlea|dorsal|collateral|psoas).*$/,''):`On the ${m.bone.name.replace(/\s*\([^)]*\)|, (left|right|forelimb|hindlimb)/g,'').toLowerCase()}`; n.onclick=()=>choose(m,true); facts.querySelector('#supplied').append(n); }
  }
  // A nerve and its muscles: those whose facts name it, on its own side.
  const supply=new Set();
  function suppliedBy(nerve,mode) {
    supply.clear();
    const names=new RegExp(nerve.bone.match,'i');
    for (const m of soft.items) if (m.bone.nerve && names.test(m.bone.nerve) && [nerve.bone.side,'midline'].includes(m.bone.side)) supply.add(m);
    const at=facts.querySelector('#supplied'), b=document.createElement('button');
    b.textContent=supply.size>1?`Show the ${supply.size} muscles it works`:'Show the muscle it works'; b.dataset.supply=''; b.setAttribute('aria-pressed',mode==='supply');
    b.onclick=()=>{ show('supply'); frame(nerve.bone.inner?'Medial':nerve.bone.side==='right'?'Right':'Left',[nerve,...supply]); };
    at.append(b);
    for (const m of supply) { const n=document.createElement('button'); n.textContent=m.bone.short; n.onclick=()=>choose(m,true); at.append(n); }
  }
  // The inside of the shoulder faces the ribs: it is shown with the limb alone, and the muscles that sling the trunk as glass.
  const SLING=new Set(['serratus_ventralis_cervicis','serratus_ventralis_thoracis','rhomboideus','latissimus_dorsi','pectoralis_ascendens','subclavius','cleidomastoideus','omotransversarius','trapezius_cervicis','trapezius_thoracis']);
  const under=m=>!!m?.bone.inner && m.bone.region==='thoracic limb';
  // What is on the right goes when the left is looked at from inside.
  const across=m=>(m.bone.side==='right' || m.bone.soft==='nasal_septum') && m!==choice, inHalf=m=>!half || !across(m);
  function halve() {
    // A skull is one piece, so it is cut down the middle instead.
    for (const m of meshes) if (/^(skull|mandible)$/.test(m.bone.id)) for (const s of [m.photo,m.artist]) if (s) s.material.userData.halved.value=half?0:9;
    if (cow) { for (const m of soft.items) if (m.bone.soft==='frontal_sinus') { m.base.clippingPlanes=half?[new T.Plane(new T.Vector3(0,0,-1),0)]:null; m.base.needsUpdate=true; } }
    for (const m of every) if (half ? across(m) : true) {
      if (half) { m.cut=m.visible; m.visible=false; } else if (m.cut!==undefined) { m.visible=m.cut; m.cut=undefined; }
    }
  }
  function glass(m,a) {      // a: how solid, 0 for fully
    const mat=m.base; m.glass=a;
    if ((mat.userData.glass||0)===a) return;
    mat.userData.glass=a; mat.transparent=!!a; mat.opacity=a||1; mat.depthWrite=!a; mat.needsUpdate=true;
  }
  const boneOf=m=>meshes.find(o=>o.bone.id===m.bone.on);
  function choose(m,fly) {
    choice=m;
    if (fly && cut.on) {      // the cut goes to what is chosen
      above=9; peeled.delete(m); if (m.layer && !on[m.layer]) on[m.layer]=true;
      show('all'); setCut(cut.name,m.box.getCenter(new V()).getComponent(PLANES[cut.name].axis),true); return;
    }
    if (fly) { above=m.bone.skin?9:m.bone.deep?.5:rank(m); peeled.delete(m); if (m.layer && !on[m.layer]) on[m.layer]=true; }
    show(fly?(under(m) || m.bone.view && (!m.bone.deep || m.bone.on)?'region':'all'):scope);      // from below, the rest of the horse would fill the picture
    // A muscle is framed with room round it, so that the bones it runs between are in the picture.
    if (fly && m.layer==='landmark') frame(m.bone.view||(m.bone.inner?'Medial':m.bone.side==='right'?'Right':'Left'),[{box:boneOf(m).box.clone().expandByScalar(.02)}]);
    else if (fly) frame(m.bone.view||(m.bone.inner?'Medial':m.bone.side==='right'?'Right':'Left'),[m.layer?{box:m.box.clone().expandByScalar(m.bone.close?.018:Math.max(.22*m.box.getSize(new V()).length(),.09))}:{box:m.box.clone().expandByScalar(m.box.getSize(new V()).length()<.09?.05:0)}]);      // a tooth or a sesamoid gets room round it too
  }
  // ── Section ── a flat cut, moved with a slider. It starts through what is chosen, or through the middle of the chest.
  const spine=meshes.filter(m=>m.bone.region==='vertebral column');
  function level() {
    const p=PLANES[cut.name]; if (p.say) return p.say(cut.at);
    const over=spine.map(m=>[Math.abs(body(m)-cut.at),m]).sort((a,b)=>a[0]-b[0])[0];
    return over && over[0]<.12?`Level of ${over[1].bone.name.match(/\((C\d)\)|([A-Z]\w?\d+)$/)?.slice(1).find(Boolean)||'the sacrum'}`:'Through the head';
  }
  function body(m) {      // where along the back a vertebra's body lies: its spine leans away from it
    if (m.body!==undefined) return m.body;
    const p=m.geometry.attributes.position, v=new V(), low=m.box.min.y+.35*(m.box.max.y-m.box.min.y); let x=0,n=0;
    for (let i=0;i<p.count;i++) { v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld); if (v.y<low) { x+=v.x; n++; } }
    return m.body=x/n;
  }
  function setCut(name,at,look) {
    const first=!cut.on; if (half && look) { half=false; halve(); }
    cut.set(name,at); if (first) show(scope==='head'?'all':scope==='bone'?'bone':'all');
    const [lo,hi]=cut.range(whole().length?every.filter(m=>m.visible):every); at=T.MathUtils.clamp(at,lo+.001,hi-.001); cut.set(name,at);
    if (bar.hidden) {
      bar.hidden=false; bar.innerHTML=`<div>${Object.keys(PLANES).map(n=>`<button data-plane="${n}">${n}</button>`).join('')}</div><input type="range" min="0" max="1000" aria-label="Position of the cut"><small></small>`;
      for (const b of bar.querySelectorAll('button')) b.onclick=()=>setCut(b.dataset.plane,start(b.dataset.plane),true);
    }
    const slide=bar.querySelector('input'), says=()=>{ const s=level(); bar.querySelector('small').textContent=s; slide.setAttribute('aria-valuetext',s); };
    slide.value=(at-lo)/(hi-lo)*1000; slide.oninput=()=>{ cut.set(cut.name,T.MathUtils.clamp(lo+(hi-lo)*slide.value/1000,lo+.001,hi-.001)); clearHover(); says(); render(); };
    for (const b of bar.querySelectorAll('button')) b.setAttribute('aria-pressed',b.dataset.plane===name);
    $('#section').setAttribute('aria-pressed',true); says();
    if (look) frame(PLANES[name].view);
    render();
  }
  function cutFace() {      // what a view of the cut is framed on: the chosen part's face, or all of them
    const k=PLANES[cut.name].axis, own=choice && cut.cuts(choice) && cut.middle(choice);
    if (own) return [{box:new T.Box3().setFromCenterAndSize(own.p,new V().setScalar(Math.max(.16,own.size*1.7)))}];
    const faces=every.filter(m=>m.visible && cut.cuts(m)).map(m=>{ const b=m.box.clone(); b.min.setComponent(k,cut.at-.01); b.max.setComponent(k,cut.at+.01); return {box:b}; });
    return faces.length?faces:whole();
  }
  const start=name=>choice?choice.box.getCenter(new V()).getComponent(PLANES[name].axis):cow?{Sagittal:0,Transverse:every[0].box.getCenter(new V()).x,Dorsal:every[0].box.getCenter(new V()).y}[name]:{Sagittal:0,Transverse:.13,Dorsal:1.10}[name];
  function endCut(redraw=true) {
    if (!cut.on) return;
    cut.off(); bar.hidden=true; bar.replaceChildren(); $('#section').setAttribute('aria-pressed',false);
    if (redraw) show(scope);
  }
  $('#section').onclick=()=>{ if (quiz) stopQuiz(); if (cut.on) endCut(); else { if (scope==='region') show('all'); setCut('Transverse',start('Transverse'),true); } };
  // The story's links are all about bones: the soft tissue is taken off for that visit, and back on for the next.
  let kept=null, sweeping=false;
  function storyView(focus) {
    if (focus) { kept={...on}; for (const k in on) on[k]=k==='bone'; }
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
    endCut(false); choice=null; above=9; peeled.clear();
    search.value=''; search.oninput();
    if (labels) $('#labels').click();
    show('all');
    frame('Left',undefined,instant);
  }
  if (!cow) $('#detail').onclick=async()=>{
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
      endCut(false); choice=null;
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
  const box=$('#quizbox'), REGIONS=['all','skull','vertebral column','thorax','abdomen and pelvis','thoracic limb','pelvic limb'];
  const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
  const SUBJECTS={bone:'Bones',muscle_sup:'Superficial muscles',muscle_deep:'Deep muscles and tendons',nerve:'Arteries, veins and nerves',organ:'Organs',lymph:'Lymph nodes',hoof:'Hoof',synovial:'Joint pouches, bursae and sheaths',landmark:'Bony landmarks'};
  function startQuiz(mode='find',region='all',subject=quiz?.subject||'bone') {
    endCut(false);
    if (subject==='bone' && mode==='recall') mode='name';
    if (mode==='differ') region='all';
    const before=quiz?.before||{...on}; $('#pins').replaceChildren();
    above=NESTED.has(subject)?.5:9; peeled.clear();      // organs are found through everything over them, and through each other
    on.organ=subject==='organ'; on.lymph=subject==='lymph'; on.hoof=subject==='hoof'; on.synovial=subject==='synovial'; on.landmark=subject==='landmark'; on.skin=false; on.bone=true; on.muscle_sup=subject==='muscle_sup'; on.muscle_deep=on.tendon=subject.startsWith('muscle'); on.artery=on.vein=on.nerve=subject==='nerve';
    if (scope==='head') reset(true);
    choice=null; if (labels) $('#labels').click();
    show('all');
    const ask=subject==='bone'?m=>!m.layer || m.layer==='bone' && m.bone.side!=='right':subject==='muscle_sup'?m=>m.layer===subject && m.bone.side!=='right':NESTED.has(subject)||subject==='synovial'||subject==='landmark'?m=>m.layer===subject && !(mode==='find' && subject==='landmark' && m.bone.deep) && !(m.twin && m.bone.side==='right'):subject==='nerve'?m=>VESSEL.includes(m.layer) && m.bone.side!=='right':m=>(m.layer==='muscle_deep'||m.layer==='tendon') && m.bone.side!=='right';
    const has=new Set(every.filter(ask).map(m=>m.bone.region)); if (!has.has(region)) region='all';
    if (subject==='landmark') for (const m of every) if (m.bone.region==='thorax' && !has.has('thorax')) m.visible=false;      // the ribs would hide the inner side of the forelimb
    const pool=visible().filter(m=>ask(m) && (region==='all'||m.bone.region===region));
    quiz={mode,region,subject,before,has,pool,deck:shuffle(pool.slice()),score:0,asked:0,streak:0,target:null,answered:false,click:quizClick};
    if (mode==='differ') quiz.deck=shuffle(DIFFER.slice());
    $('#quiz').setAttribute('aria-pressed','true');
    $('#catalog').hidden=true; facts.hidden=true; box.hidden=false;
    nextQuestion();
  }
  function stopQuiz() {
    Object.assign(on,quiz.before); quiz=null; $('#pins').replaceChildren(); mark=null; ghost(false); box.hidden=true; box.innerHTML='';
    $('#quiz').setAttribute('aria-pressed','false'); $('#catalog').hidden=false;
    for (const m of every) paint(m);
    reset(false);
  }
  // Name it: everything but the lit bone goes translucent, so a bone behind the scapula or inside the ribcage
  // still shows. ghost(false) puts every material back.
  function ghost(on,keep) {
    const own=keep?.bone.on && boneOf(keep);
    for (const m of every) for (const mat of new Set([m.material,m.base])) {
      if (!mat) continue;
      const g=on && m!==keep && m!==own;
      if (!on) { if (mat.userData.op) { [mat.transparent,mat.opacity,mat.depthWrite]=mat.userData.op; delete mat.userData.op; mat.needsUpdate=true; } continue; }
      if (mat.userData.op===undefined) mat.userData.op=[mat.transparent,mat.opacity,mat.depthWrite];
      const [tr,op,dw]=mat.userData.op;
      mat.transparent=g||tr; mat.opacity=g?.22:op; mat.depthWrite=g?false:dw; mat.needsUpdate=true;
    }
  }
  function setMark(m,good=false) { const prev=mark; mark=m; markGood=good; if(prev)paint(prev); if(m)paint(m); render(); }
  function head2() {
    const r=quiz.region==='all'?'All regions':title(quiz.region);
    return `<div class="qtop"><h2>Quiz</h2><button data-q="stop">Done</button></div>
      <div class="qmodes"><button data-q="find" aria-pressed="${quiz.mode==='find'}">Find it</button><button data-q="name" aria-pressed="${quiz.mode==='name'}">Name it</button><button data-q="type" aria-pressed="${quiz.mode==='type'}">Type it</button><button data-q="pins" aria-pressed="${quiz.mode==='pins'}">Pins</button>${quiz.subject==='bone'?'':`<button data-q="recall" aria-pressed="${quiz.mode==='recall'}">Recall</button>`}<button data-q="differ" aria-pressed="${quiz.mode==='differ'}">Horse or cow</button></div>
      ${quiz.mode==='differ'?'':`<select aria-label="Subject" data-q="subject">${Object.entries(SUBJECTS).filter(([k])=>!['organ','lymph','hoof','synovial','landmark'].includes(k) || every.filter(m=>m.layer===k && m.bone.side!=='right').length>3).map(([k,v])=>`<option value="${k}"${k===quiz.subject?' selected':''}>${v}</option>`).join('')}</select>
      <select aria-label="Region" data-q="region">${REGIONS.filter(x=>x==='all'||quiz.has.has(x)).map(x=>`<option value="${x}"${x===quiz.region?' selected':''}>${x==='all'?'All regions':title(x)}</option>`).join('')}</select>`}
      <small class="qscore">${quiz.score} / ${quiz.asked}${quiz.streak>2?` · streak ${quiz.streak}`:''}${quiz.mode==='differ'?'':` · ${r}`}</small>`;
  }
  function wire() {
    box.querySelector('[data-q=stop]').onclick=stopQuiz;
    for (const b of box.querySelectorAll('[data-q=find],[data-q=name],[data-q=type],[data-q=pins],[data-q=recall],[data-q=differ]')) b.onclick=()=>startQuiz(b.dataset.q,quiz.region);
    if (quiz.mode!=='differ') {
      box.querySelector('[data-q=region]').onchange=e=>startQuiz(quiz.mode,e.target.value);
      box.querySelector('[data-q=subject]').onchange=e=>startQuiz(quiz.mode,quiz.region,e.target.value);
    }
    const nx=box.querySelector('[data-q=next]'); if (nx) nx.onclick=nextQuestion;
  }
  function nextQuestion() {
    if (quiz.mode==='pins') return setPins(true);
    if (quiz.mode==='differ') return differ();
    if (!quiz.deck.length) quiz.deck=shuffle(quiz.pool.slice());
    const t=quiz.target=quiz.deck.pop(); quiz.answered=false;
    if (quiz.mode==='find') {
      setMark(null); ghost(false);
      box.innerHTML=head2()+`<p class="qask">Find</p><p class="qname">${t.bone.name}</p><p class="qhint">${quiz.subject==='bone'?'Click it on the skeleton.':quiz.subject==='landmark'?'Click its pin or line. Some can only be seen from the inside, the front or the back.':'Click it on either side.'} Orbit and zoom as needed.</p>`;
      quiz.room=t.bone.on?quiz.pool.filter(m=>m.bone.region===t.bone.region):undefined;
      frame(direction||'Left',quiz.room);      // pins are small: the right limb fills the picture
    } else if (quiz.mode==='recall') recall(t);
    else if (quiz.mode==='type') typed(t);
    else {
      setMark(t); ghost(true,t);
      const same=quiz.pool.filter(m=>m!==t && m.bone.region===t.bone.region);
      const mirror=same.filter(m=>m.bone.group===t.bone.group && m.bone.side!==t.bone.side);
      const pickFrom=shuffle(same.filter(m=>!mirror.includes(m)));
      const opts=shuffle([t,...mirror.slice(0,1),...pickFrom].filter((m,i,a)=>a.indexOf(m)===i).slice(0,4));
      // A small region (one or two muscles) borrows its wrong answers from the rest of the horse.
      for (const o of shuffle((quiz.pool.length>3?quiz.pool:visible()).filter(m=>(quiz.subject==='bone')===(!m.layer||m.layer==='bone') && (m.bone.side!=='right' || (NESTED.has(m.layer) || m.layer==='synovial') && !m.twin)))) { if (opts.length>=4) break; if (!opts.includes(o) && !(o.layer && o.bone.soft===t.bone.soft)) opts.push(o); }
      box.innerHTML=head2()+`<p class="qask">Name the lit ${quiz.subject==='bone'?'bone':quiz.subject==='landmark'?'landmark':'part'}</p><div class="qopts">${opts.map(o=>`<button data-id="${o.bone.id}">${o.bone.name}</button>`).join('')}</div>`;
      for (const b of box.querySelectorAll('.qopts button')) b.onclick=()=>answer(every.find(m=>m.bone.id===b.dataset.id),b);
      frame(look(t),near(t));
    }
    wire();
  }
  // Pins, as on a laid-out specimen: numbered pins stand in what can be seen, and a sheet is filled in and then marked.
  // New pins go into whatever is facing the reader, so turning the animal gives another set.
  let looked=0;
  function setPins(first) {
    setMark(null); ghost(false); quiz.target=null; quiz.answered=false; quiz.pins=[]; quiz.marked=false;
    const pool=new Set(quiz.pool), marks=quiz.subject==='landmark'; let mine=m=>pool.has(m) || pool.has(m.twin);
    if (marks) {      // landmarks: one bone at a time, from the side that shows the most of them
      if (!quiz.bones?.length) quiz.bones=shuffle([...new Set(quiz.pool.map(m=>m.bone.on))].map(id=>{ const own=quiz.pool.filter(m=>m.bone.on===id && !m.bone.deep), by={}; for (const m of own) (by[look(m)]??=[]).push(m); return Object.entries(by).sort((a,b)=>b[1].length-a[1].length)[0]; }).filter(x=>x && x[1].length>1));
      const [from,own]=quiz.bones.pop(); mine=m=>m.bone.on===own[0].bone.on;
      quiz.room=near(own[0]); frame(from,quiz.room,true);
    } else if (first) frame(direction==='Medial'||!direction?'Left':direction,quiz.region==='all'?undefined:quiz.pool,true);
    const w=stage.clientWidth, h=stage.clientHeight, {found,point}=survey(), done=quiz.done??=new Set(), room=w<600?34:46;
    const list=[...found].filter(([m,a])=>mine(m) && a.size>=(marks?1:14)).map(([m])=>m), fresh=list.filter(m=>!done.has(m.bone.soft||m.bone.id));
    if (fresh.length<4) done.clear();
    const kinds=new Set();
    for (const m of [...shuffle(fresh),...shuffle(list.filter(m=>!fresh.includes(m)))]) {
      const name=m.bone.soft||m.bone.id, p=!kinds.has(name) && point(m); if (!p) continue;
      const {x,y}=onScreen(p);
      if (x<24 || x>w-24 || y<76 || y>h-100 || quiz.pins.some(q=>Math.hypot(q.x-x,q.y-y)<room)) continue;
      kinds.add(name); done.add(name); quiz.pins.push({m,p,x,y});
      if (quiz.pins.length>=10) break;
    }
    quiz.pins.sort((a,b)=>a.x-b.x);
    $('#pins').replaceChildren(...quiz.pins.map((q,i)=>{ const b=q.el=document.createElement('button'); b.textContent=i+1; b.setAttribute('aria-label','Pin '+(i+1)); b.onclick=()=>atPin(i); return b; }));
    box.innerHTML=head2()+(quiz.pins.length?`<p class="qask">Name each pin</p><form class="qsheet"><ol>${quiz.pins.map((q,i)=>`<li><button type="button" data-pin="${i}" aria-label="Pin ${i+1}">${i+1}</button><input type="text" aria-label="Name of pin ${i+1}" placeholder="English or Latin" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="${i<quiz.pins.length-1?'next':'done'}"><p hidden></p></li>`).join('')}</ol><div><button>Check the sheet</button><button type="button" data-q="pins2">New pins</button></div></form>`
      :'<p class="qask">Nothing here to pin</p><button data-q="pins2">New pins</button>')+`<p class="qhint">${marks?'New pins takes you to the next bone.':'Turn the animal or zoom in, then press New pins, to be asked about that side.'}</p>`;
    wire(); box.querySelector('[data-q=pins2]').onclick=()=>setPins();
    const form=box.querySelector('form'); if (!form) return render();
    const fields=[...form.querySelectorAll('input')];
    form.querySelectorAll('[data-pin]').forEach((b,i)=>b.onclick=()=>atPin(i));
    fields.forEach((f,i)=>{ f.onfocus=()=>atPin(i,true); f.onkeypress=e=>{ if (e.key==='Enter' && fields[i+1]) { e.preventDefault(); fields[i+1].focus(); } }; });      // keypress: the game keeps keydown to itself
    form.onsubmit=e=>{ e.preventDefault(); if (!quiz.marked) markSheet(fields); };
    render();
    if (first && matchMedia('(pointer:fine)').matches) fields[0].focus({preventScroll:true});
  }
  function atPin(i,typing) {
    quiz.pins.forEach((q,j)=>q.el.classList.toggle('on',i===j));
    if (quiz.marked) { setMark(quiz.pins[i].m,quiz.pins[i].right); return; }      // once marked, the whole part lights up
    if (!typing) box.querySelectorAll('.qsheet input')[i].focus({preventScroll:innerWidth>850});
  }
  function markSheet(fields) {
    mark_??=marker([...new Set(every.map(m=>m.bone))]); quiz.marked=true; let right=0;
    fields.forEach((f,i)=>{
      const q=quiz.pins[i], got=f.value.trim()?mark_(q.m.bone,f.value):'no', ok=got==='ok'||got==='close'; q.right=ok; right+=ok;
      const say=document.createElement('b'); say.textContent=q.m.bone.name;
      const note=ok?(got==='close'?'Correct. The spelling is ':''):{part:'Only part of the name: ',side:'Wrong side: ',limb:'Wrong limb: '}[got]||'';
      const p=f.nextElementSibling; p.hidden=false; p.append(note,say); if (f.value.trim() && !ok) { const s=document.createElement('s'); s.textContent=f.value.trim(); p.append(' ',s); }
      f.remove(); p.parentElement.className=q.el.className=ok?'right':'wrong';
    });
    quiz.score+=right; quiz.asked+=quiz.pins.length;
    box.querySelector('.qscore').textContent=`${right} of ${quiz.pins.length} on this sheet · ${quiz.score} / ${quiz.asked} in all`;
    box.querySelector('.qask').textContent='Marked'; box.querySelector('.qhint').textContent='Press a number to light up the whole part.';
    box.querySelector('.qsheet>div>button').remove(); $('aside').scrollTop=0;
  }
  function drawPins() {
    if (quiz?.mode!=='pins' || !quiz.pins) return;
    ride(quiz.pins.map(q=>({at:q.p,el:q.el,m:q.m})));
    clearTimeout(looked); looked=setTimeout(()=>{      // a pin on the far side fades
      if (quiz?.mode!=='pins' || !dialog.open) return;
      const {items}=survey();
      for (const q of quiz.pins) { const c=q.p.clone().project(camera); q.el.classList.toggle('behind',!sight.shows(items,q.m,c.x,c.y)); }
    },150);
  }
  // Recall: the part is named and lit, and the question is which nerve works it or what it does. The wrong answers
  // share no telling words with the right one, so that only one can be right.
  const PLAIN=new Set('nerve nerves branch branches ventral dorsal from with that this them into over under part muscle muscles first last upper lower through which their other cranial caudal lateral medial'.split(' '));
  const words=x=>new Set(x.toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>3 && !PLAIN.has(w)));
  // The muscles of a head share two or three nerves, so its wrong answers come from the rest of the cranial nerves.
  const CRANIAL=['Facial nerve (VII)','Mandibular nerve (V)','Hypoglossal nerve (XII)','Oculomotor nerve (III)','Glossopharyngeal nerve (IX)','Vagus nerve (X)','Accessory nerve (XI)','Infraorbital nerve (V)'].map((nerve,i)=>({bone:{id:'cranial-'+i,nerve,name:nerve,side:''}}));
  function recall(t) {
    const what=t.bone.nerve && Math.random()<.5?'nerve':'action', said=m=>m.bone[what];
    const mine=words(said(t)), clash=m=>[...words(said(m))].some(w=>mine.has(w));
    const others=[...shuffle(quiz.pool.filter(m=>m.bone.region===t.bone.region)),...shuffle(quiz.pool.slice()),...shuffle(soft.items.filter(m=>m.layer===t.layer))];
    const opts=[t]; quiz.asks=what;
    const heads=cow && what==='nerve' && t.bone.region==='skull';
    for (const strict of heads?[true]:[true,false]) for (const o of heads?shuffle(CRANIAL.slice()):others) if (opts.length<4 && o!==t && said(o) && !opts.some(p=>said(p)===said(o)) && !(strict && clash(o))) opts.push(o);
    setMark(t); ghost(true,t);
    const ask=what==='nerve'?'Which nerve works it?':{artery:'What does it supply?',nerve:'What does it supply?',vein:'What does it drain?',lymph:'What does it drain?',synovial:'Where is it?',landmark:'What attaches here or lies against it?'}[t.layer]||'What does it do?';
    box.innerHTML=head2()+`<p class="qask">${ask}</p><p class="qname">${t.bone.name}</p><div class="qopts">${shuffle(opts).map(o=>`<button data-id="${o.bone.id}">${said(o)}</button>`).join('')}</div>`;
    for (const b of box.querySelectorAll('.qopts button')) b.onclick=()=>answer(opts.find(m=>m.bone.id===b.dataset.id),b);
    frame(look(t),near(t));
  }
  // Horse or cow: a part both have is lit, one fact about it is told, and the question is whose it is. The same questions in both atlases.
  function differ() {
    if (!quiz.deck.length) quiz.deck=shuffle(DIFFER.slice());
    const q=quiz.fact=quiz.deck.pop(), whose=quiz.whose=Math.random()<.5?'horse':'cow'; quiz.answered=false;
    const is=m=>(m.bone.soft||m.bone.id.replace(/_[lr]$/,''))===q.id && m.bone.side!=='right', layer=soft.items.find(is)?.layer;
    ghost(false); setMark(null); peeled.clear(); above=NESTED.has(layer)?.5:9;
    for (const k in on) on[k]=k==='bone'||k===layer; show('all'); $('#catalog').hidden=true; facts.hidden=true;
    const t=quiz.target=visible().find(is)||every.find(is); setMark(t); ghost(true,t);
    box.innerHTML=head2()+`<p class="qask">Horse or cow?</p><p class="qname">${q.name||t.bone.name}</p><p class="qfact">${q[whose]}</p><div class="qopts two"><button data-kind="horse">Horse</button><button data-kind="cow">Cow</button></div>`;
    for (const b of box.querySelectorAll('[data-kind]')) b.onclick=()=>{
      const right=b.dataset.kind===whose; quiz.answered=true; quiz.asked++;
      if (right) { quiz.score++; quiz.streak++; } else { quiz.streak=0; quiz.deck.splice(Math.max(0,quiz.deck.length-4),0,q); }
      for (const o of box.querySelectorAll('[data-kind]')) { o.disabled=true; if (o.dataset.kind===whose) o.classList.add('right'); }
      if (!right) b.classList.add('wrong');
      setMark(t,right);
      box.querySelector('.qscore').textContent=`${quiz.score} / ${quiz.asked}${quiz.streak>2?` · streak ${quiz.streak}`:''}`;
      box.insertAdjacentHTML('beforeend',`<div class="qresult ${right?'ok':'no'}"><p>${right?'Correct.':`That's the ${whose}.`}</p><p class="qnote"><b>Horse:</b> ${q.horse}</p><p class="qnote"><b>Cow:</b> ${q.cow}</p>${right?'':'<small class="qback">It will come up again.</small>'}<button data-q="next">Next</button></div>`);
      wire(); box.querySelector('[data-q=next]').focus({preventScroll:true});
    };
    const o=new T.Vector3(); t.box.getSize(o); frame(t.bone.inner?'Medial':'Left',[{box:t.box.clone().expandByScalar(Math.max(.02,.17-o.length()/2))}]);      // room enough round a small part to see where it is
    wire();
  }
  // Type it, as in a practical exam: a part is lit and its name is written in. grade.js marks it. Half a name, or the wrong
  // side or limb, is pointed out and can be put right.
  let mark_;
  function typed(t) {
    setMark(t); ghost(true,t);
    box.innerHTML=head2()+`<p class="qask">Name the lit ${quiz.subject==='bone'?'bone':quiz.subject==='landmark'?'landmark':'part'}</p><form class="qtype"><input type="text" aria-label="Your answer" placeholder="English or Latin" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done"><button>Check</button></form><p class="qhint" role="status">Small spelling slips are forgiven.</p><button data-q="shown">Show the answer</button>`;
    const say=box.querySelector('input'), hint=box.querySelector('.qhint');
    mark_??=marker([...new Set(every.map(m=>m.bone))]);
    box.querySelector('form').onsubmit=e=>{
      e.preventDefault(); if (quiz.answered || !say.value.trim()) return;
      const got=mark_(t.bone,say.value), again={part:'Right so far, but that is not the whole name.',side:'The name is right. Check the side.',limb:'The name is right. Check which limb.'}[got];
      if (again) { hint.textContent=again; hint.classList.add('again'); say.select(); return; }
      answer(got==='no'?null:t,null,got==='close'?`Correct. The spelling is <b>${t.bone.name}</b>.`:got==='ok'?`Correct: <b>${t.bone.name}</b>.`:`Not that one. It's the <b>${t.bone.name}</b>.`);
    };
    box.querySelector('[data-q=shown]').onclick=()=>answer(null,null,`It's the <b>${t.bone.name}</b>.`);
    frame(look(t),near(t));
    if (matchMedia('(pointer:fine)').matches) say.focus({preventScroll:true});      // on a tablet the keyboard would cover the part before it had been seen
  }
  // The bone with its neighbours: close enough to see it, wide enough to know where it is.
  const look=t=>t.layer==='landmark' && t.bone.view || (t.bone.inner?'Medial':t.bone.side==='right'?'Right':'Left');
  function near(t) {
    if (t.bone.on) return [{box:boneOf(t).box.clone().expandByScalar(.02)}];      // a landmark, with the whole of its bone
    const c=new T.Vector3(),o=new T.Vector3(); t.box.getCenter(c);
    const r=Math.max(.32,t.box.getSize(o).length()*1.6);
    return quiz.pool.filter(m=>m===t || m.box.getCenter(o).distanceTo(c)<r);
  }
  function quizClick(m) { if (quiz.mode==='find' && !quiz.answered && (quiz.subject!=='landmark' || m.bone.on)) { answer(m); if (quiz.target.bone.on && m!==quiz.target && m!==quiz.target.twin) frame(look(quiz.target),near(quiz.target)); } }
  function answer(m,btn,told) {
    const t=quiz.target; quiz.answered=true; quiz.asked++;
    const right=m===t || !!m?.layer && m.bone.soft===t.bone.soft;
    if (right) { quiz.score++; quiz.streak++; } else { quiz.streak=0; quiz.deck.splice(Math.max(0,quiz.deck.length-4),0,t); }      // a missed one comes round again after four others
    setMark(t,right);
    let msg;
    if (told) { msg=told; box.querySelectorAll('.qtype,.qhint,[data-q=shown]').forEach(e=>e.remove()); }
    else if (quiz.mode==='find') msg=right?'Correct.':`That's the <b>${m.bone.name}</b>. The ${t.bone.name.toLowerCase()} is lit.`;
    else {
      for (const b of box.querySelectorAll('.qopts button')) { b.disabled=true; if (b.dataset.id===t.bone.id) b.classList.add('right'); }
      if (!right && btn) btn.classList.add('wrong');
      msg=right?'Correct.':quiz.mode==='recall'?`It's <b>${t.bone[quiz.asks]}</b>.`:`It's the <b>${t.bone.name}</b>.`;
    }
    const old=box.querySelector('.qresult'); old?.remove();
    box.querySelector('.qscore').outerHTML=`<small class="qscore">${quiz.score} / ${quiz.asked}${quiz.streak>2?` · streak ${quiz.streak}`:''} · ${quiz.region==='all'?'All regions':title(quiz.region)}</small>`;
    box.insertAdjacentHTML('beforeend',`<div class="qresult ${right?'ok':'no'}"><p>${msg}</p><em>${t.bone.latin}</em><small>${t.bone.rows?t.bone.rows.map((x,i)=>`${(t.bone.heads||LAYERS[t.layer||'bone'].rows)[i]}: ${x}.`).join('<br>'):t.layer?`Origin: ${t.bone.origin}.<br>Insertion: ${t.bone.insertion}.<br>Action: ${t.bone.action}.${t.bone.nerve?`<br>Nerve: ${t.bone.nerve}.`:''}`:`${title(t.bone.region)}${t.bone.note?` · ${t.bone.note}`:''}`}</small>${(t.layer||t.bone.rows) && t.bone.note?`<p class="qnote">${t.bone.note}</p>`:''}${right?'':'<small class="qback">It will come up again.</small>'}<button data-q="next">Next</button></div>`);
    wire();
    box.querySelector('[data-q=next]').focus({preventScroll:true});
    if (quiz.mode==='find' && !right) frame(t.bone.side==='right'?'Right':'Left',near(t));
  }
  $('#quiz').onclick=()=>quiz?stopQuiz():startQuiz('find','all',on.muscle_sup?'muscle_sup':on.muscle_deep?'muscle_deep':on.nerve||on.artery||on.vein?'nerve':'bone');
  dialog.quizName=()=>quiz?.target?.bone.name;
  dialog.pinAt=id=>{ const m=soft.items.find(o=>o.bone.id===id), q=onScreen(m.anchor), r=canvas.getBoundingClientRect(), {items,found}=survey(), c=m.anchor.clone().project(camera); return {x:q.x+r.left,y:q.y+r.top,size:found.get(m)?.size||0,seen:items.includes(m) && sight.shows(items,m,c.x,c.y)}; };   // tests
  dialog.quizState=()=>quiz && {mode:quiz.mode,target:quiz.target?.bone.id,score:quiz.score,asked:quiz.asked,whose:quiz.whose,fact:quiz.fact?.id,pins:quiz.pins?.map(q=>q.m.bone.name)};   // tests
  dialog.addEventListener('keydown',e=>{ if (quiz?.answered && (e.key==='Enter'||e.key===' ') && !e.target.closest('select')) { e.preventDefault(); nextQuestion(); } });
  // A dialog can't fill the screen itself, so what is inside it does. (An iPhone allows this for video only: no button there.)
  const full=$('#full'), page=$('main'), ask=page.requestFullscreen||page.webkitRequestFullscreen, filled=()=>(document.fullscreenElement||document.webkitFullscreenElement)===page;
  full.hidden=!(ask && (document.fullscreenEnabled||document.webkitFullscreenEnabled));
  full.onclick=()=>filled()?(document.exitFullscreen||document.webkitExitFullscreen).call(document):Promise.resolve(ask.call(page)).catch(()=>{});
  for (const e of ['fullscreenchange','webkitfullscreenchange']) document.addEventListener(e,()=>{ const f=filled(); full.setAttribute('aria-pressed',f); page.classList.toggle('full',f); });
  $('#about').onclick=()=>$('dialog').showModal();
  $('#return').onclick=()=>{ if (filled()) full.onclick(); back(); };
  for (const b of dialog.querySelectorAll('#animal button')) {
    b.setAttribute('aria-pressed',b.dataset.animal===kind);
    b.onclick=async()=>{
      if (b.dataset.animal===kind || b.disabled) return;
      const name=b.textContent; b.disabled=true; b.textContent='Loading…';
      try { await change(b.dataset.animal,undefined,n=>b.textContent=`Loading ${n}%`); } catch (error) { console.error(error); b.textContent=`${name}: retry`; b.disabled=false; }
    };
  }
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
  // Laid on from the inside out: tendons, deep muscles, then the superficial ones.
  function layOn() {
    if (reduced()) return;
    const start=performance.now();
    const step=now=>{
      const t=now-start, done=t>1150 || choice || quiz || sweeping || !dialog.open;
      for (const m of soft.items) if (!sweeping) m.visible=inHalf(m) && (done||t>rank(m)*230+(1-(m.anchor.x+1.1)/2.1)*300) && (m===choice || on[m.layer] && !peeled.has(m));
      if (done) { if (!sweeping && dialog.open) show(scope); return; }
      render(); requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  dialog.sectionState=()=>({on:cut.on,name:cut.name,at:cut.at,faces:cut.crossing.map(([m])=>m.bone.id)});   // tests
  dialog.atlasState=()=>({on:{...on},choice:choice?.bone.id,glass:soft.items.filter(m=>m.glass && m.layer!=='synovial').length,half,shown:soft.items.filter(m=>m.visible && m.layer!=='bone' && soft.group.visible).length});   // tests
  return {
    kind, fit, reduced:()=>cow || reduced(),      // the scan through the coat is the horse's; the cow fades in
    dispose(){ renderer.dispose(); renderer.forceContextLoss(); dialog.remove(); },
    open(){ if (kept) { Object.assign(on,kept); kept=null; } if (quiz) stopQuiz(); dialog.showModal();resize();reset();},
    transition(skip,A,quick,enter){
      $('main').inert=true;
      $('#skip').hidden=false;
      $('#skip').onclick=skip;
      $('#skip').focus();
      if(quick) return 0;
      sweeping=true; soft.group.visible=false;      // the scan is of the bones; the rest is laid on after it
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
    ready(focus){setTimeout(()=>dialog.open && ahead(cow?'horse':'cow'),2500);sweeping=false;normalLayout();storyView(focus);show(choice?scope:'all');if(!focus)layOn();$('main').inert=false;$('#skip').hidden=true;$('#return').focus();},
    close(){dialog.close();normalLayout();},
    pick({id,side,open}){      // arriving from the same part in the other animal
      const is=every.filter(m=>(m.bone.soft||m.bone.id)===id), m=is.find(m=>m.bone.side===side)||is[0]; if (!m) return;
      beside.setOpen(!!open); choose(m,true); m.row.closest('details').open=true;
    }
  };
}
