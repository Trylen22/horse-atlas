// The Lab's study view (E while playing the dog), built the way the horse's is (atlas.js): its own page over the
// game, the dog copied in as a see-through shell in the pose he was frozen in, and the Canine Head Atlas's skull and
// soft tissue registered inside his head. The catalogue, layers and selection follow the horse's atlas panel and
// reuse its stylesheet. Not ported from the Canine Head Atlas: the bisected, tray and calvaria-off views (stencil
// cuts), the quiz, the baked skull shading and the outlined patches of openings; the panel links to the full atlas.
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Parts, LAYERS } from './stage.js';
import { loadHead } from './content.js';
import { LAYER_SWATCH } from './materials.js';
import { buildBody } from './skeleton.js';
import { finish } from './bones.js';

const VERSION = '20261213d', FULL = 'https://trylen22.github.io/canine-head-atlas/';
const V = T.Vector3, M = T.Matrix4, ss = T.MathUtils.smoothstep, lerp = T.MathUtils.lerp, clamp = T.MathUtils.clamp;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const LAYER_NAME = { bone: 'Bone', nv_sup: 'Nerves & vessels · superficial', nv_deep: 'Nerves & vessels · deep', ms_sup: 'Muscles & other · superficial', ms_deep: 'Muscles & other · deep' };
const LAYER_LONG = { bone: '1. Bone', nv_sup: '2a. Nerves & blood vessels, superficial', nv_deep: '2b. Nerves & blood vessels, deep', ms_sup: '3a. Muscles & other structures, superficial', ms_deep: '3b. Muscles & other structures, deep' };

// ---------------------------------------------------------------------------------------------------- registration
// Atlas coordinates (x to the nose, y up, z to the dog's right, the skull 2.12 units long) into the Lab's `head`
// bone. The head mesh is not square to that bone, so the frame below is the mesh's own: its plane of symmetry
// (fitted to the head vertices) gives `right`, the bone's long axis squared to it gives `fwd`. `at` is where the
// atlas origin (between the orbits, at the level of the hard palate) sits in the bone; `unit` is bone units per
// atlas unit; `wide` and `tall` stretch the skull to this model's broad, deep head; `pitch` tips the nose up (rad);
// `gape` is how far the model's mouth already hangs open in its rest pose (rad), which the mandible has to match.
// Numbers are in the model's own units (he is drawn at 0.6 of them). They were found by fitting the skull inside
// the head mesh with the orbits on his eyes, the incisive bone just behind his nose leather, the
// skull roof and zygomatic arches about 7 mm under the skin and the mandible in his lower jaw, then checked from
// the side, front and top with the coat half see-through (docs/world/lab-study).
export const FIT = {
  right: [0.9778, 0.2024, 0.0535], fwd: [-0.2021, 0.9793, -0.0103], up: [-0.0544, -0.0007, 0.9985],
  at: [-0.0056, 0.165, 0.007], unit: 0.142, wide: 1.23, tall: 1.25, pitch: -0.10, gape: 0.26,
};
// The mandible, and the soft parts lying on it, swing with the dog's `jaw` bone about the skull's own jaw joint
// (the condylar processes).
const TMJ = new V(-0.4436, -0.1474, 0);

export function fitMatrix(f = FIT) {
  const r = new V(...f.right).normalize(), w = new V(...f.fwd).normalize(), u = new V(...f.up).normalize();
  const basis = new M().makeBasis(w, u, r);                                    // atlas x, y, z -> fwd, up, right
  return new M().makeTranslation(...f.at).multiply(basis).multiply(new M().makeRotationZ(f.pitch))
    .multiply(new M().makeScale(f.unit, f.unit * f.tall, f.unit * f.wide));
}

// ---------------------------------------------------------------------------------------------------- the page
const VIEWS = { Head: [0.8, 0.32, -0.85], Left: [0.02, 0.1, -1], Right: [-0.02, 0.1, 1], Front: [1, 0.08, -0.03], Top: [-0.02, 1, -0.03], 'Whole dog': [0.55, 0.3, -1] };
const layout = `
<main>
  <article>
    <canvas aria-label="The Lab: skeleton, and the nerves, vessels and muscles of his head"></canvas>
    <div id="tags"></div>
    <header>
      <button id="return">← Back to the Lab</button>
      <button id="fit" aria-keyshortcuts="F" title="Fit to view (F)">Fit</button>
      <button id="coat" aria-pressed="true" title="Show or hide his coat">Coat</button>
      <button id="labels" aria-pressed="false">Labels</button>
    </header>
    <footer>
      <nav aria-label="Camera view">${Object.keys(VIEWS).map(v => `<button>${v}</button>`).join('')}</nav>
      <small>Drag to orbit　·　Scroll to zoom　·　Right-drag to pan</small>
    </footer>
    <output hidden></output>
  </article>
  <aside>
    <div id="facts" hidden></div>
    <div id="catalog">
      <h1>Canine Head Atlas</h1>
      <small id="count"></small>
      <div id="layers" role="group" aria-label="Layers"></div>
      <input type="search" aria-label="Search terms" placeholder="Search terms" autocomplete="off" spellcheck="false">
      <div id="regions"></div>
    </div>
    <p id="more"><a href="${FULL}" target="_blank" rel="noopener">Open the full Canine Head Atlas ↗</a><small>Quiz, bisected and calvaria-off views.</small></p>
    <p id="credits"><small>Skull and mandible: “Dog Skull” CT, NIH 3D Print Exchange 3DPX-000282 (public domain), scaled to a Labrador.
      Bone regions fitted from Cornell specimen CUHL 9 (Hooker et al. 2025, <i>MorphoMuseuM</i> 11(4), M3#1858/1859).
      Soft tissue: schematic study models after Evans &amp; de Lahunta and <i>Miller and Evans’ Anatomy of the Dog</i>.
      Body skeleton: modelled for this project from the standard descriptions (Evans &amp; de Lahunta), schematic in its detail.
      The skull and skeleton are fitted to this game model, not to a real dog. Check against your course materials and cadaver.</small></p>
  </aside>
</main>
<button id="skip">Skip transition</button>`;

async function styles() {
  // The horse's atlas stylesheet, re-addressed to this dialog, then the few rules of our own.
  const link = document.querySelector('link[href*="atlas.css"]');
  const [base, own] = await Promise.all([fetch(link.href).then(r => r.text()), fetch(new URL(`./study.css?v=${VERSION}`, import.meta.url)).then(r => r.text())]);
  const style = document.createElement('style'); style.id = 'labStudyStyle';
  style.textContent = base.replaceAll('#atlas', '#labStudy') + '\n' + own;
  document.head.append(style);
}

// source: { group, model } of the dog in the game (dog.js); back(): leave the study.
export async function createStudy({ source, back }) {
  const stage = new Parts();
  const [app] = await Promise.all([loadHead(stage), styles()]);
  const dialog = document.createElement('dialog');
  dialog.id = 'labStudy'; dialog.setAttribute('aria-label', 'Canine Head Atlas: the Lab');
  dialog.innerHTML = layout;
  const $ = s => dialog.querySelector(s);
  const canvas = $('canvas'), article = $('article'), tip = $('output'), facts = $('#facts'), tags = $('#tags');
  const renderer = new T.WebGLRenderer({ canvas, antialias: false });
  renderer.setPixelRatio(Math.min(Math.max(1.4, devicePixelRatio), 1.75));       // supersample, as the horse's atlas does
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(34, 1, .01, 60), scanCamera = new T.PerspectiveCamera(34, 1, .01, 200);
  scene.add(camera);
  { const env = new RoomEnvironment(), pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, .04).texture; scene.environmentIntensity = .5; env.dispose(); pm.dispose(); }
  scene.add(new T.HemisphereLight(0xf5f7ff, 0xc99878, 0.3));
  for (const [x, y, z, power, color] of [[1.2, 2.6, 2.2, 2.1, 0xfff1dc], [-1.6, 1.6, -1.2, 0.7, 0xfff3e2]]) { const l = new T.DirectionalLight(color, power); l.position.set(x, y, z); scene.add(l); }
  // a cool fill and rim ride with the camera, so no view of the specimen is unlit
  for (const [x, y, z, power, color] of [[0.8, 0.2, 2, 0.5, 0xe0edff], [-2.7, 1.7, -6.8, 1.3, 0xd1eaff]]) { const l = new T.DirectionalLight(color, power); l.position.set(x, y, z); camera.add(l, l.target); l.target.position.set(0, 0, -4); }
  const orbit = new OrbitControls(camera, canvas);
  orbit.minDistance = .04; orbit.maxDistance = 9; orbit.zoomToCursor = true;

  // ------------------------------------------------------------------------------------------------ the dog
  // His skinned meshes again, on copies of his joints: the game keeps its scene, skeleton and materials.
  const shell = new T.Group(), plane = { value: -5 }, shellAlpha = { value: 1 }, skins = new Map(), sources = [];
  shell.renderOrder = 2000;
  function shellMaterial(src, mouth) {
    const m = src.clone(), inner = src.onBeforeCompile;
    m.transparent = true; m.depthWrite = true;
    m.customProgramCacheKey = () => 'lab-shell' + (mouth ? '-mouth' : '') + (src.customProgramCacheKey?.() || '');
    m.onBeforeCompile = (shader, r) => {
      inner?.call(src, shader, r);                                              // his painted coat stays as it is
      shader.uniforms.cut = plane; shader.uniforms.shellAlpha = shellAlpha;
      shader.vertexShader = 'varying float axial;\n' + shader.vertexShader.replace('#include <project_vertex>', `
        axial=(modelMatrix*vec4(transformed,1.)).z;
        #include <project_vertex>`);
      shader.fragmentShader = 'varying float axial; uniform float cut,shellAlpha;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
        float d=axial-cut;
        float edge=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),2.2);
        float pulse=exp(-abs(d)*64.);
        float revealed=smoothstep(-.006,.006,d);
        outgoingLight=mix(outgoingLight,vec3(.09,.46,.48)+edge*vec3(.36,.63,.63),revealed);
        outgoingLight+=pulse*vec3(.52,2.,1.75);
        diffuseColor.a=mix(1.,${mouth ? '0.' : 'min(1.,.05+.5*edge+pulse)*shellAlpha'},revealed);
        if(diffuseColor.a<.004) discard;
        #include <opaque_fragment>`);
    };
    return m;
  }
  source.model.traverse(o => {
    if (!o.isSkinnedMesh) return;
    let skin = skins.get(o.skeleton);
    if (!skin) { skin = { from: o.skeleton, joints: o.skeleton.bones.map(() => new T.Bone()) }; skin.skeleton = new T.Skeleton(skin.joints, o.skeleton.boneInverses); skins.set(o.skeleton, skin); }
    const copy = new T.SkinnedMesh(o.geometry, shellMaterial(o.material, o.material.name === 'Labrador_Mouth'));
    copy.bind(skin.skeleton, o.bindMatrix); copy.frustumCulled = false; copy.renderOrder = 2000;
    shell.add(copy); sources.push(o);
  });
  const rig = sources[0].skeleton, bone = name => rig.bones.find(b => b.name === name), inverseOf = name => rig.boneInverses[rig.bones.findIndex(b => b.name === name)];
  const headBone = bone('head'), jawBone = bone('jaw');
  const jawRest = inverseOf('head').clone().multiply(inverseOf('jaw').clone().invert()).invert();   // (the jaw in the head at rest), inverted
  stage.group.matrixAutoUpdate = false;
  scene.add(stage.group, shell);
  // His body skeleton (skeleton.js): modelled bones laid out in the rig's bind pose, posed with his joints. They
  // join the head's parts in the same stage, so layers, selection, picking and labels treat them alike.
  const body = buildBody({ coat: sources[0], headFit: fitMatrix() });
  await finish(() => new Promise(requestAnimationFrame));
  const pins = new Map();                                                          // term id -> the anchor its label and camera use
  for (const t of body.terms) { t.id = 'body-' + t.id; app.terms.push(t); app.byId.set(t.id, t); }
  for (const p of body.parts) {
    p.part = stage.addPart({ geometry: p.g, kind: p.kind, layer: 'bone', termId: 'body-' + (p.termId || p.id), name: 'body:' + p.id, tag: 'body' });
    const id = p.part.termId, pin = pins.get(id);
    if (!pin || /^cc6/.test(p.id)) { const a = { pos: new V(), normal: new V(), side: 'left', part: p.part, lateral: /l$/.test(p.id) ? 1 : /r$/.test(p.id) ? -1 : 0 }; pins.set(id, a); app.anchors.set(id, [a]); }
  }
  const skinM = new M(), groupInverse = new M();
  const frame0 = new M(), inverse = new M(), tmp = new M(), unit = { value: 0.1 }, fitM = fitMatrix(), q = new T.Quaternion(), s3 = new V(), p3 = new V();
  let jawAngle = 0;
  // Copy the pose he is frozen in. The study's ground frame is his own: origin at his feet, +z the way he faces.
  function pose() {
    source.group.updateMatrixWorld(true);
    frame0.makeRotationY(source.group.rotation.y).setPosition(source.group.position); inverse.copy(frame0).invert();
    for (const { from, joints } of skins.values()) joints.forEach((b, i) => b.matrixWorld.multiplyMatrices(inverse, from.bones[i].matrixWorld));
    stage.group.matrix.multiplyMatrices(inverse, headBone.matrixWorld).multiply(fitM);
    stage.group.matrixWorldNeedsUpdate = true; stage.group.updateMatrixWorld(true);
    unit.value = new V().setFromMatrixColumn(stage.group.matrix, 0).length();
    // how far his jaw is open: the turn of the jaw bone in the head since rest, about the side-to-side axis
    tmp.copy(headBone.matrixWorld).invert().multiply(jawBone.matrixWorld).multiply(jawRest).decompose(p3, q, s3);
    const r = new V(...FIT.right).normalize();
    jawAngle = 2 * Math.atan2(q.x * r.x + q.y * r.y + q.z * r.z, q.w);
    jawAngle = Math.atan2(Math.sin(jawAngle), Math.cos(jawAngle));
    jawM.copy(jawMatrix());
    for (const p of app.jawParts) stage.setMatrix(p, tmp.multiplyMatrices(jawM, p.base));
    // the body skeleton, in the stage's (the head's) coordinates
    const skin = [...skins.values()].find(k => k.from === rig);
    body.pose(i => skinM.multiplyMatrices(skin.joints[i].matrixWorld, rig.boneInverses[i]));
    groupInverse.copy(stage.group.matrix).invert();
    for (const p of body.parts) stage.setMatrix(p.part, tmp.multiplyMatrices(groupInverse, p.world));
    for (const a of pins.values()) {                                              // label and camera: from his side, or from above and the camera's side for the midline
      a.pos.copy(a.part.sphere.center);
      a.normal.set(a.lateral || side * 0.8, a.lateral ? 0.15 : 0.6, 0).normalize().transformDirection(groupInverse);
    }
  }
  const jawM = new M(), jawMatrix = () => new M().makeTranslation(TMJ.x, TMJ.y, 0).multiply(new M().makeRotationZ(jawAngle - FIT.gape)).multiply(new M().makeTranslation(-TMJ.x, -TMJ.y, 0));
  const toWorld = (v, onJaw) => { if (onJaw) v.applyMatrix4(jawM); return v.applyMatrix4(stage.group.matrixWorld); };
  const dirWorld = v => v.transformDirection(stage.group.matrixWorld);

  // ------------------------------------------------------------------------------------------------ camera
  let flight = null, direction = 'Head', side = 1, selected = null, labels = false, scanning = false, hot = null;
  const buttons = [...dialog.querySelectorAll('nav button')];
  function markView(view) { direction = view; buttons.forEach(b => b.setAttribute('aria-pressed', b.textContent === view)); }
  orbit.addEventListener('start', () => { flight = null; markView(null); clearHover(); });
  const room = () => Math.max(.3, 1 - (article.clientWidth < 600 ? 120 : 150) / Math.max(1, article.clientHeight));
  const reach = radius => radius / (Math.tan(camera.fov * Math.PI / 360) * Math.min(room(), camera.aspect * .92));
  function fly(center, eye, distance, instant) {
    const end = new T.Spherical().setFromVector3(eye.clone().setLength(distance));
    end.phi = clamp(end.phi, 0.06, Math.PI - 0.06);
    const start = new T.Spherical().setFromVector3(camera.position.clone().sub(orbit.target));
    const aim = orbit.target.clone(), time = performance.now(), turn = end.theta - start.theta, arc = Math.atan2(Math.sin(turn), Math.cos(turn));
    const move = now => {
      if (flight !== move) return;
      const t = instant || reduced() ? 1 : ss(now - time, 0, 620);
      orbit.target.lerpVectors(aim, center, t);
      camera.position.setFromSphericalCoords(lerp(start.radius, end.radius, t), lerp(start.phi, end.phi, t), start.theta + arc * t).add(orbit.target);
      orbit.update();
      if (t < 1) requestAnimationFrame(move); else flight = null;
    };
    flight = move; move(time);
  }
  // The named views are the head's own (his head may be turned or lowered in the frozen pose).
  function view(name, instant) {
    clearHover(); markView(name);
    const d = VIEWS[name] || VIEWS.Head, eye = new V(d[0], d[1], d[2] * side);
    if (name === 'Whole dog') {
      const box = new T.Box3(); for (const { joints } of skins.values()) for (const j of joints) box.expandByPoint(p3.setFromMatrixPosition(j.matrixWorld));
      const c = box.getCenter(new V()); return fly(c, new V(side, .28, .62), reach(box.getSize(new V()).length() * .56), instant);
    }
    const whole = name === 'Head';                                               // head and neck, from the front quarter
    const c = toWorld(new V(whole ? -0.12 : 0.14, whole ? -0.08 : -0.03, 0));
    fly(c, dirWorld(eye.normalize()), reach((whole ? 1.72 : name === 'Front' ? 0.86 : 1.34) * unit.value), instant);
  }
  buttons.forEach(b => b.onclick = () => view(b.textContent));
  function focus(id) {
    const a = app.anchorFor(id), own = [...app.ownParts(id)];
    let r = 0; for (const p of own) r = Math.max(r, p.sphere.radius);
    if (!a && !own.length) return;
    const onJaw = app.onMandible(id);
    const at = a ? toWorld(a.pos.clone(), onJaw) : toWorld(own[0].sphere.center.clone());
    const cur = camera.position.clone().sub(orbit.target).normalize();
    let n = cur;
    if (a) { n = a.normal.clone(); if (a.side === 'median' && Math.abs(n.z) < 0.3) n.z -= 0.5 * side; if (Math.abs(n.y) > 0.92) n.x += 0.12; n = dirWorld(n.normalize()).lerp(cur, 0.18).normalize(); }
    if (!r && a && a.outline) r = Math.max(0.28, a.outline.a * 1.6);
    // atlas units, as the atlas frames a term, then further back: here the point is to see where it lies in his head
    const whole = app.byId.get(id).body;                                           // a body bone: its size sets the distance
    const dist = (a && a.tag ? 0.62 : Math.min(whole ? 3.2 : 2.2, Math.max(whole ? 0.5 : 0.9, r ? r * 3.4 : 1.25))) * 1.75;
    markView(null);
    fly(at, n, dist * unit.value / Math.min(1, camera.aspect * 1.25), false);
  }
  function fit() { if ($('main').inert) return; if (selected) focus(selected); else view(direction || 'Head'); }
  $('#fit').onclick = fit;
  function resize() {
    if (!dialog.open || !article.clientHeight) return;
    const w = article.clientWidth, h = article.clientHeight;
    if (scanning) renderer.setSize(innerWidth, innerHeight, false); else renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(article);

  // ------------------------------------------------------------------------------------------------ picking
  const ray = new T.Raycaster();
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((e.clientX - r.left) * 2 / r.width - 1, 1 - (e.clientY - r.top) * 2 / r.height), camera);
    const h = stage.cast(ray.ray); return h && h.part.termId && app.byId.has(h.part.termId) ? h.part.termId : null;
  }
  function clearHover() { tip.hidden = true; canvas.style.cursor = ''; if (hot) { hot = null; stage.setHover([]); } }
  let press;
  canvas.addEventListener('pointerdown', e => { press = e.isPrimary && e.button === 0 ? e : null; });
  canvas.addEventListener('pointerup', e => {
    if (!press || Math.hypot(e.clientX - press.clientX, e.clientY - press.clientY) > 5) return;
    const id = pick(e); if (id) select(id, false);
  });
  canvas.addEventListener('pointerleave', clearHover);
  canvas.addEventListener('pointermove', e => {
    if (e.buttons || flight || e.pointerType === 'touch') return;
    const id = pick(e);
    if (id !== hot) {
      clearHover(); if (!id) return;
      hot = id; stage.setHover([...app.ownParts(id)].filter(p => p.termId === id));
      const t = app.byId.get(id);
      tip.innerHTML = `<b></b><small></small>`; tip.firstChild.textContent = t.term; tip.lastChild.textContent = LAYER_LONG[t.layer];
      tip.hidden = false; canvas.style.cursor = 'pointer';
    }
    if (!hot) return;
    tip.style.left = Math.max(4, Math.min(e.clientX + 16, article.clientWidth - tip.offsetWidth - 6)) + 'px';
    tip.style.top = (e.clientY + tip.offsetHeight + 20 > innerHeight ? e.clientY - tip.offsetHeight - 12 : e.clientY + 16) + 'px';
  });

  // ------------------------------------------------------------------------------------------------ labels
  const sizeOf = new Map();
  function drawLabels() {
    if (scanning || (!labels && !selected)) { if (tags.childElementCount) tags.replaceChildren(); return; }
    const w = article.clientWidth, h = article.clientHeight, occupied = [], out = [], eye = camera.position;
    const list = [];
    if (selected) list.push(app.byId.get(selected));
    if (labels) {
      const section = selected && app.byId.get(selected).section;
      const rest = app.terms.filter(t => t.id !== selected && !t.heading && stage.layers[t.layer].visible);
      for (const t of rest) if (!sizeOf.has(t.id)) { let r = 0; for (const p of app.ownParts(t.id)) r = Math.max(r, p.sphere.radius); sizeOf.set(t.id, Math.min(1, r)); }
      rest.sort((a, b) => (b.section === section) - (a.section === section) || sizeOf.get(b.id) - sizeOf.get(a.id));
      list.push(...rest);
    }
    const seen = new Set();
    for (const t of list) {
      const a = app.anchorFor(t.id); if (!a) continue;
      const own = [...app.ownParts(t.id)];
      if (t.id !== selected) {
        if (seen.has(t.term) || (own.length && !own.some(p => p.mesh.visible))) continue;
        const n = dirWorld(a.normal.clone()), at = toWorld(a.pos.clone(), app.onMandible(t.id));
        if (n.dot(p3.copy(eye).sub(at).normalize()) < 0.2) continue;            // pins on the far side stay unlabelled
        p3.copy(at);
      } else toWorld(p3.copy(a.pos), app.onMandible(t.id));
      const p = p3.project(camera), x = (p.x + 1) * w / 2, y = (1 - p.y) * h / 2, half = Math.min(150, t.term.length * 3.6 + 12);
      if (Math.abs(p.z) > 1) continue;
      if (t.id !== selected && (x < half || x > w - half || y < 70 || y > h - 90 || occupied.some(o => Math.abs(o.y - y) < 30 && Math.abs(o.x - x) < o.half + half))) continue;
      seen.add(t.term); occupied.push({ x, y, half });
      const tag = document.createElement('span'); tag.className = 'tag' + (t.id === selected ? ' sel' : '');
      tag.style.left = clamp(x, 8, w - 8) + 'px'; tag.style.top = (y - (t.id === selected ? 26 : 0)) + 'px'; tag.textContent = t.term;
      out.push(tag);
      if (out.length >= 15) break;
    }
    tags.replaceChildren(...out);
  }
  $('#labels').onclick = () => { labels = !labels; $('#labels').setAttribute('aria-pressed', labels); };
  $('#coat').onclick = () => { shell.visible = !shell.visible; $('#coat').setAttribute('aria-pressed', shell.visible); };

  // ------------------------------------------------------------------------------------------------ catalogue
  const search = $('input'), regions = $('#regions'), rows = new Map(), layerButtons = new Map();
  const placedCount = app.terms.filter(t => app.placed(t.id)).length;
  $('#count').textContent = `Labrador retriever · ${app.terms.length - body.terms.length} head terms as written in the list · ${app.built} structures on a CT skull · ${body.parts.filter(p => p.kind === 'bone').length} body bones modelled`;
  for (const k of LAYERS) {
    const b = document.createElement('button'); b.dataset.layer = k; b.title = LAYER_LONG[k];
    b.innerHTML = `<i style="background:${LAYER_SWATCH[k]}"></i>`; b.append(LAYER_NAME[k]);
    b.onclick = () => setLayer(k, !stage.layers[k].visible);
    $('#layers').append(b); layerButtons.set(k, b);
  }
  function setLayer(k, on) {
    stage.setLayer(k, { visible: on }); layerButtons.get(k).setAttribute('aria-pressed', on);
    if (selected && !on && app.byId.get(selected).layer === k) select(null);
  }
  const sections = new Map();
  for (const t of app.terms) { if (!sections.has(t.section)) sections.set(t.section, []); sections.get(t.section).push(t); }
  for (const [name, list] of sections) {
    const group = document.createElement('details');
    const summary = document.createElement('summary'), n = document.createElement('small');
    summary.append(name, n); group.append(summary); regions.append(group);
    for (const t of list) {
      const row = document.createElement('button'); row.title = LAYER_LONG[t.layer];
      const dot = document.createElement('i'); dot.style.background = LAYER_SWATCH[t.layer];
      row.append(dot, t.term);
      if (!app.placed(t.id)) { row.classList.add('unplaced'); const np = document.createElement('small'); np.textContent = 'not placed yet'; row.append(np); }
      if (t.heading) row.classList.add('heading');
      row.onclick = () => select(t.id, true);
      row.key = (t.term + ' ' + t.section + ' ' + LAYER_LONG[t.layer]).toLowerCase();
      group.append(row); rows.set(t.id, row);
    }
  }
  const empty = document.createElement('p'); empty.textContent = 'No term matches. Try a shorter word.'; regions.after(empty);
  search.oninput = () => {
    const words = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let any = false;
    for (const row of rows.values()) row.hidden = !words.every(w => row.key.includes(w));
    for (const group of regions.children) {
      const count = group.querySelectorAll('button:not([hidden])').length;
      group.querySelector('small').textContent = count; group.hidden = !count; group.open = !!words.length && count > 0; any = any || count > 0;
    }
    empty.hidden = any;
  };

  // ------------------------------------------------------------------------------------------------ selection
  // A term with a structure lights that structure; a term that is a place on the bone (a foramen, a process)
  // drops a ring and arrow at its pin. Either way its name is pinned there and the camera goes to it.
  function select(id, reveal, mode) {
    clearHover();
    if (selected) rows.get(selected)?.setAttribute('aria-pressed', false);
    selected = id; facts.hidden = !id;
    if (!id) { stage.isolate(null); stage.setXray(false); stage.setSelected([]); stage.setMarker(null); return; }
    const t = app.byId.get(id), row = rows.get(id);
    row.setAttribute('aria-pressed', true);
    if (reveal) {
      if (!stage.layers[t.layer].visible) setLayer(t.layer, true);
      const first = (app.anchors.get(id) || [])[0];
      if (first && first.tag && !app.tagOn(first.tag)) app.setEyecut(first.tag === 'eye:cut');
      row.parentElement.open = true;
    }
    const a = app.anchorFor(id), parts = [...app.ownParts(id)];
    // things inside the skull or under other layers: fade the rest so they can be seen (the full atlas bisects instead)
    mode ??= a && a.inside ? 'xray' : 'all';
    stage.isolate(mode === 'only' ? parts : null); stage.setXray(mode === 'xray');
    stage.setSelected(parts);
    stage.setMarker(a && !parts.length ? { pos: a.pos, normal: a.normal, r: a.ring || 0.02, matrix: app.onMandible(id) ? jawM : null } : null);
    facts.replaceChildren();
    const h = document.createElement('h2'), em = document.createElement('em'), sm = document.createElement('small');
    h.textContent = t.term; em.textContent = LAYER_LONG[t.layer]; sm.textContent = t.section;
    facts.append(h, em, sm);
    const note = document.createElement('p');
    note.textContent = !a && !parts.length ? 'Not placed yet: this term has no pin or structure in the model so far.'
      : !parts.length ? 'A place on the specimen: the ring marks its pin.'
      : a && a.inside ? 'Inside the head. The rest is faded so it shows; the full atlas has a bisected view.'
      : t.body ? 'Body skeleton: a study model drawn from the standard descriptions and fitted to this dog, not a scan.' : '';
    if (note.textContent) facts.append(note);
    if (a || parts.length) {
      const actions = document.createElement('div'); actions.id = 'actions';
      for (const [label, m] of [['See through the rest', 'xray'], ...(parts.length ? [['Isolate', 'only']] : [])]) {
        const b = document.createElement('button'); b.textContent = label; b.setAttribute('aria-pressed', mode === m);
        b.onclick = () => select(id, false, mode === m ? 'all' : m); actions.append(b);
      }
      const all = document.createElement('button'); all.textContent = 'Show all'; all.onclick = () => { select(null); view('Head'); };
      actions.append(all); facts.append(actions);
    }
    if (reveal) { $('aside').scrollTop = 0; focus(id); }
  }

  // ------------------------------------------------------------------------------------------------ open and close
  $('#return').onclick = back;
  dialog.oncancel = e => { e.preventDefault(); if ($('main').inert) $('#skip').click(); else back(); };
  document.body.append(dialog);
  for (const k of LAYERS) setLayer(k, k === 'bone');                             // he opens on the bone; the rest is one tap away
  search.oninput();

  let raf = 0;
  function loop(now) {
    if (!dialog.open) { raf = 0; return; }
    raf = requestAnimationFrame(loop);
    if (scanning) return;                                                        // sweep() draws those frames
    stage.tick(now / 1000);
    renderer.render(scene, camera);
    drawLabels();
  }
  function normalLayout() {
    scanning = false; dialog.classList.remove('scanning');
    dialog.style.opacity = ''; dialog.style.removeProperty('--panels'); dialog.style.removeProperty('--catalog');
    plane.value = -5;
    if (dialog.open) resize();
  }
  const gp = new V(), gt = new V(), sph0 = new T.Spherical(), sph1 = new T.Spherical(), target = new V();
  const api = {
    reduced, fit, stage, app, camera, orbit, select, view, setLayer, pose, shellAlpha, plane, body, shell, renderer, scene,
    get selected() { return selected; }, get jawAngle() { return jawAngle; },
    refit(f) { Object.assign(FIT, f); fitM.copy(fitMatrix()); pose(); },          // for tuning the registration from the console
    // Which side of him the game camera is on (+1 his left), so the study opens from that side.
    open(camSide = 1) {
      side = camSide >= 0 ? 1 : -1;
      pose(); dialog.showModal(); resize();
      select(null); search.value = ''; search.oninput(); if (labels) $('#labels').click();
      if (!shell.visible) $('#coat').click();
      view('Head', true);
      if (!raf) raf = requestAnimationFrame(loop);
    },
    transition(skip, quick, enter) {
      $('main').inert = true; $('#skip').hidden = false; $('#skip').onclick = skip; $('#skip').focus();
      if (quick || enter) return 0;
      // pull back from a close-up before the scan runs in reverse
      const pos = camera.position.clone(), aim = orbit.target.clone();
      select(null); view('Head', true);
      if (pos.distanceTo(camera.position) < .004 && aim.distanceTo(orbit.target) < .004) return 0;
      camera.position.copy(pos); orbit.target.copy(aim); orbit.update();
      view('Head');
      return 640;
    },
    // k: 0 the game as it was, 1 the study. `game` is the game camera, `aim` the point it looks at.
    sweep(k, quick, game, aim) {
      if (quick) { dialog.style.opacity = k; return; }
      if (!scanning) { scanning = true; flight = null; view('Head', true); tags.replaceChildren(); dialog.classList.add('scanning'); renderer.setSize(innerWidth, innerHeight, false); }
      const settle = ss(k, .765, 1);
      dialog.style.opacity = ss(k, .205, .30);
      dialog.style.setProperty('--panels', ss(k, .87, 1));
      dialog.style.setProperty('--catalog', ss(k, .38, .65));
      const swept = clamp((k - .30) / .45, 0, 1);
      plane.value = swept >= 1 ? -5 : lerp(.72, -.95, swept);                    // from ahead of his nose to behind his tail
      const w = innerWidth, h = innerHeight, from = document.querySelector('#view').getBoundingClientRect(), to = article.getBoundingClientRect();
      const left = lerp(from.left, to.left, settle), top = lerp(from.top, to.top, settle), width = lerp(from.width, to.width, settle), height = lerp(from.height, to.height, settle);
      gp.copy(game.position).applyMatrix4(inverse); gt.copy(aim).applyMatrix4(inverse);
      sph0.setFromVector3(gp.sub(gt)); sph1.setFromVector3(target.copy(camera.position).sub(orbit.target));
      const turn = sph1.theta - sph0.theta, arc = Math.atan2(Math.sin(turn), Math.cos(turn));
      target.lerpVectors(gt, orbit.target, settle);
      scanCamera.position.setFromSphericalCoords(lerp(sph0.radius, sph1.radius, settle), lerp(sph0.phi, sph1.phi, settle), sph0.theta + arc * settle).add(target);
      scanCamera.lookAt(target);
      scanCamera.fov = lerp(game.fov, camera.fov, settle); scanCamera.aspect = width / height;
      scanCamera.setViewOffset(width, height, -left, -top, w, h);
      stage.tick(performance.now() / 1000);
      renderer.render(scene, scanCamera);
    },
    ready() { normalLayout(); $('main').inert = false; $('#skip').hidden = true; $('#return').focus(); },
    close() { if (dialog.open) dialog.close(); normalLayout(); },
    get isOpen() { return dialog.open; },
  };
  return api;
}
