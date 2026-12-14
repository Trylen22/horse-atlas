// X-ray break moment. On a hard wreck the horse turns radiographic for a beat: the coat becomes a faint
// blue-white film, the SA Anatomy skeleton (assets/skeleton-bones.glb, CC BY 4.0) is posed inside it with the
// same registration the Examine scan uses (registration.js createScan), and the injured bones crack, displace
// and are labelled with their anatomical names. Self-contained; the game wires it in:
//
//   const xray = createXray(scene, camera, renderer);
//   await xray.load();                       // optional; show() loads on first use
//   await xray.show(A, injuries, opts);      // resolves when the moment has eased back out
//
// A: a horse rig from index.html (A.B joints, A.REST, A.group, A.mesh, A.skel, A.hoofMeshes, A.eyeMeshes).
// injuries: [{bone, kind, side}] where bone is a data/bones.json id ('metacarpal_3_l'), its exact name
//   ('Third metacarpal bone (cannon bone), left') or a name without the side/parentheses plus side
//   ('Third metacarpal bone', side 'left'); kind is fracture | comminuted | fissure | luxation | contusion |
//   open fracture. Optional per injury: at (0..1 along the bone's long axis, default .5).
// opts: { timeScale(s): called every frame with the playback speed the game should use (1 → ~.04 → 1),
//   hold: seconds at full X-ray (default 2.4), push: camera push-in strength (default 1, 0 = none),
//   labels: show labels (default true) }
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createScan } from './registration.js';

const V = T.Vector3, M = T.Matrix4;
const smooth = (t, a, b) => T.MathUtils.smoothstep(t, a, b);
const SEVERITY = { 'open fracture': 6, comminuted: 5, fracture: 4, luxation: 3, fissure: 2, contusion: 1 };
const KIND_LABEL = { 'open fracture': 'open fracture', comminuted: 'comminuted fracture', fracture: 'fracture',
  fissure: 'fissure fracture', luxation: 'luxation', contusion: 'bone contusion' };
const stripParens = s => { let o; do { o = s; s = s.replace(/\s*\([^()]*\)/g, ''); } while (s !== o); return s; };
const norm = s => stripParens(String(s).toLowerCase()).replace(/[^a-z0-9]+/g, ' ').trim();

const CSS = `
.xr-layer{position:fixed;inset:0;pointer-events:none;z-index:6;overflow:hidden;contain:strict}
.xr-flash{position:absolute;inset:0;background:radial-gradient(circle at var(--fx,50%) var(--fy,50%),#eaf4ff 0,#b9d4ff66 38%,#0000 75%);opacity:0}
.xr-lines{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.xr-lines line{stroke:#f1e6d4;stroke-width:1.25;stroke-opacity:.85}
.xr-lines circle{fill:none;stroke:#ff8a4c;stroke-width:1.5}
.xr-label{position:absolute;left:0;top:0;max-width:min(330px,52vw);padding:7px 11px 8px;border-radius:8px;
  background:#070c12d9;border:1px solid #f1e6d433;color:#f4ede2;box-shadow:0 4px 18px #0008;
  opacity:0;transform:translateY(6px);transition:opacity .22s,transform .22s;will-change:left,top}
.xr-label.on{opacity:1;transform:none}
.xr-label b{display:block;font:600 16px/1.25 Georgia,serif;letter-spacing:-.1px}
.xr-label b em{font-style:normal;color:#ff9a5c}
.xr-label i{display:block;margin-top:2px;font:italic 12.5px/1.3 system-ui,sans-serif;color:#c9c1b4}
.xr-tag{position:absolute;left:var(--edge,18px);bottom:calc(var(--bottom,18px) + 64px);font:600 12px/1 system-ui,sans-serif;
  letter-spacing:.28em;color:#cfe1ff;opacity:0;transition:opacity .3s;text-shadow:0 0 12px #6aa0ff}
.xr-tag.on{opacity:.9}
@media (max-width:600px){.xr-label b{font-size:15px}.xr-label{padding:6px 9px 7px}}
`;

// ---------- shaders ----------
const boneVertex = `
varying vec3 vN, vV, vP;
void main(){
  vP = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  vV = -mv.xyz;
  vN = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}`;
const boneFragment = `
uniform float uFade, uFlash, uPulse, uGlow, uCut, uLine, uAmp, uPer, uGap, uSeed2, uSect;
uniform int uPiece;
uniform vec3 uC, uN, uU, uV, uTint;
varying vec3 vN, vV, vP;
float tri(float x){ return abs(fract(x) - .5) * 4. - 1.; }
float jag(vec3 q, float s){
  float a = dot(q, uU) / uPer, b = dot(q, uV) / uPer;
  return uAmp * (.68 * tri(a + .37 * b + s) + .32 * tri(1.9 * b - .6 * a + 1.7 * s));
}
void main(){
  vec3 q = vP - uC;
  float ax = dot(q, uN);
  float edge = 1e3;
  if (uCut > .5) {
    float f1 = ax + uGap + jag(q, 0.), f2 = ax - uGap + jag(q, uSeed2);
    if (uPiece == 1) { if (f1 >= 0.) discard; edge = -f1; }
    else if (uPiece == 2) { if (f2 <= 0.) discard; edge = f2; }
    else {
      if (f1 < 0. || f2 > 0.) discard;
      edge = min(f1, -f2);
      float ang = atan(dot(q, uV), dot(q, uU)) + .45 * tri(ax / (4. * uGap) + .25);
      float s = fract(ang / 6.28318 + .5) * uSect;
      if (int(floor(s)) != uPiece - 3) discard;
      float r = length(q - uN * ax);
      edge = min(edge, min(fract(s), 1. - fract(s)) * 6.28318 / uSect * r);
    }
  } else if (uLine > .5) edge = abs(ax + jag(q, 0.));
  vec3 n = normalize(vN), v = normalize(vV);
  bool inside = !gl_FrontFacing;
  if (inside) n = -n;
  float ndv = max(dot(n, v), 0.);
  vec3 key = normalize(vec3(.35, .75, .55));
  float diff = .34 + .66 * max(dot(n, key), 0.);
  float rim = pow(1. - ndv, 3.);
  vec3 col = uTint * diff + rim * vec3(1., .87, .68) * .5;
  // exposed cancellous bone and marrow inside a broken shaft
  if (inside && uCut > .5) col = vec3(.42, .17, .13) * (.55 + .45 * diff);
  float w = uPer * (uLine > .5 ? .22 : .4);
  float crack = 1. - smoothstep(0., w, edge);
  col = mix(col, col * vec3(1.35, .62, .42) + vec3(.32, .07, .02), uPulse);
  col += crack * uGlow * mix(vec3(1., .42, .12), vec3(1.2, 1.1, 1.), uFlash);
  if (uLine > .5) col = mix(col, vec3(.08, .03, .02), crack * .35 * (1. - uFlash));
  col = mix(col, vec3(1.25, 1.22, 1.18), uFlash * .8);
  gl_FragColor = vec4(col, uFade);
}`;
const filmVertex = `
#include <common>
#include <skinning_pars_vertex>
varying vec3 vN, vV, vW;
void main(){
  #include <skinbase_vertex>
  #include <begin_vertex>
  #include <beginnormal_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vec4 world = modelMatrix * vec4(transformed, 1.);
  vW = world.xyz;
  vec4 mv = viewMatrix * world;
  vV = -mv.xyz;
  vN = normalize(normalMatrix * objectNormal);
  gl_Position = projectionMatrix * mv;
}`;
const filmFragment = `
uniform float uFade;
uniform vec4 uWound[2];
varying vec3 vN, vV, vW;
void main(){
  vec3 n = normalize(vN), v = normalize(vV);
  float edge = pow(1. - abs(dot(n, v)), 2.1);
  vec3 col = vec3(.6, .78, 1.) * (.55 + .7 * edge);
  float a = .035 + .5 * edge;
  for (int i = 0; i < 2; i++) {
    float d = distance(vW, uWound[i].xyz);
    float r = uWound[i].w * (1. - smoothstep(.0, .075, d));
    float core = uWound[i].w * (1. - smoothstep(.0, .022, d));
    col = mix(col, mix(vec3(.62, .05, .04), vec3(.3, .01, .01), core), min(1., r * 1.15));
    a = max(a, r * .82);
  }
  gl_FragColor = vec4(col, a * uFade);
}`;
const veilVertex = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const veilFragment = `
uniform float uA; varying vec2 vUv;
void main(){
  float r = length((vUv - .5) * vec2(1.25, 1.));
  float a = uA * (.82 + .17 * smoothstep(.25, .78, r));
  gl_FragColor = vec4(.012, .026, .045, a);
}`;

// ---------- bone shape: principal axis, crack plane, sizes (bone-local SA metres) ----------
function shapeOf(mesh) {
  if (mesh.shape) return mesh.shape;
  const p = mesh.geometry.attributes.position, n = p.count, mean = new V(), v = new V();
  for (let i = 0; i < n; i++) mean.add(v.fromBufferAttribute(p, i));
  mean.divideScalar(n);
  const C = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(p, i).sub(mean);
    const a = v.toArray();
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) C[r * 3 + c] += a[r] * a[c];
  }
  const mul = x => new V(C[0] * x.x + C[1] * x.y + C[2] * x.z, C[3] * x.x + C[4] * x.y + C[5] * x.z, C[6] * x.x + C[7] * x.y + C[8] * x.z);
  const power = (deflate) => {
    let x = new V(.31, .83, .46);
    for (let k = 0; k < 60; k++) {
      x = mul(x);
      if (deflate) x.addScaledVector(deflate, -x.dot(deflate));
      x.normalize();
    }
    return x;
  };
  const axis = power();
  if (Math.abs(axis.y) > .45 ? axis.y > 0 : axis.x > 0) axis.negate();   // points distal (down), else caudal
  const u = power(axis), w = new V().crossVectors(axis, u);
  let tmin = Infinity, tmax = -Infinity;
  for (let i = 0; i < n; i++) {
    const t = v.fromBufferAttribute(p, i).sub(mean).dot(axis);
    tmin = Math.min(tmin, t); tmax = Math.max(tmax, t);
  }
  return (mesh.shape = { mean, axis, u, w, tmin, tmax, len: tmax - tmin });
}

// The crack centre on the bone itself (a curved rib's chord midpoint is off the bone), and the section width there.
function crackSite(mesh, at) {
  const s = shapeOf(mesh), p = mesh.geometry.attributes.position, v = new V();
  const t0 = T.MathUtils.lerp(s.tmin, s.tmax, at), slab = Math.max(.004, s.len * .03);
  const c = new V();
  let k = 0;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).sub(s.mean);
    if (Math.abs(v.dot(s.axis) - t0) < slab) { c.add(v); k++; }
  }
  c.divideScalar(Math.max(1, k)).add(s.mean);
  if (!k) c.copy(s.mean).addScaledVector(s.axis, t0);
  let ru = 0, rw = 0;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).sub(c);
    if (Math.abs(v.dot(s.axis)) < slab) { ru = Math.max(ru, Math.abs(v.dot(s.u))); rw = Math.max(rw, Math.abs(v.dot(s.w))); }
  }
  const width = 2 * Math.max(ru, rw, .006);
  const tc = c.clone().sub(s.mean).dot(s.axis);
  return { c, width, proximal: s.tmin - tc, distal: s.tmax - tc };
}

const rotAbout = (pivot, axis, angle, shift) => new M().makeTranslation(shift.x + pivot.x, shift.y + pivot.y, shift.z + pivot.z)
  .multiply(new M().makeRotationAxis(axis, angle)).multiply(new M().makeTranslation(-pivot.x, -pivot.y, -pivot.z));

export function createXray(scene, camera, renderer) {
  let data = null, loading = null, scan = null, holder = null, run = null, style = null, layer = null;
  const ivory = new T.Color(0xeadcc4);
  const shared = { uFade: { value: 0 } };
  const ivoryMat = boneMat({ uTint: { value: ivory.clone() } }, true);
  const filmMat = new T.ShaderMaterial({
    vertexShader: filmVertex, fragmentShader: filmFragment, transparent: true, depthWrite: false,
    uniforms: { uFade: { value: 0 }, uWound: { value: [new T.Vector4(), new T.Vector4()] } }
  });
  const veil = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    vertexShader: veilVertex, fragmentShader: veilFragment, transparent: true, depthTest: false, depthWrite: false,
    uniforms: { uA: { value: 0 } }
  }));
  veil.frustumCulled = false;
  veil.renderOrder = 9000;
  // Haemorrhage at an open fracture's exit wound: a soft dark-red stain drawn over the film.
  let bloodMap = null;
  const bloodMat = () => {
    if (!bloodMap) {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d'), grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, 'rgba(96,6,6,.95)'); grad.addColorStop(.35, 'rgba(140,14,10,.7)');
      grad.addColorStop(.7, 'rgba(150,20,14,.22)'); grad.addColorStop(1, 'rgba(150,20,14,0)');
      g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
      bloodMap = new T.CanvasTexture(c);
      bloodMap.colorSpace = T.SRGBColorSpace;
    }
    return new T.SpriteMaterial({ map: bloodMap, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, opacity: 0 });
  };

  function boneMat(extra, isShared) {
    const m = new T.ShaderMaterial({
      vertexShader: boneVertex, fragmentShader: boneFragment, transparent: true, side: T.DoubleSide,
      uniforms: {
        uFade: shared.uFade, uFlash: { value: 0 }, uPulse: { value: 0 }, uGlow: { value: 0 }, uCut: { value: 0 },
        uLine: { value: 0 }, uAmp: { value: .005 }, uPer: { value: .02 }, uGap: { value: 0 }, uSeed2: { value: 0 },
        uSect: { value: 3 }, uPiece: { value: 0 }, uC: { value: new V() }, uN: { value: new V(0, 1, 0) },
        uU: { value: new V(1, 0, 0) }, uV: { value: new V(0, 0, 1) }, uTint: { value: ivory.clone() }, ...extra
      }
    });
    m.userData.shared = isShared;
    return m;
  }

  async function load() {
    if (data) return data;
    loading ??= (async () => {
      const [{ bones }, gltf] = await Promise.all([
        fetch('data/bones.json').then(r => r.json()), new GLTFLoader().loadAsync('assets/skeleton-bones.glb')]);
      const root = gltf.scene;
      root.updateMatrixWorld(true);
      holder = new T.Group();
      holder.name = 'xray-skeleton';
      const meshes = [];
      for (const bone of bones) {
        const m = root.getObjectByName(bone.id);
        if (!m?.isMesh) continue;
        if (!m.matrixWorld.equals(new M())) m.geometry.applyMatrix4(m.matrixWorld);
        m.material?.dispose?.();
        m.material = ivoryMat;
        m.bone = bone;
        m.renderOrder = 9001;
        m.castShadow = m.receiveShadow = false;
        meshes.push(m);
      }
      holder.add(...meshes);
      for (const m of meshes) { m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1); }
      root.traverse(o => { if (o.isMesh && !meshes.includes(o)) { o.geometry.dispose(); o.material.dispose?.(); } });
      data = { bones, meshes, byId: Object.fromEntries(meshes.map(m => [m.bone.id, m])) };
      return data;
    })();
    return loading;
  }

  function resolve(inj) {
    const want = String(inj.bone ?? ''), side = inj.side === 'left' || inj.side === 'right' ? inj.side : null;
    let m = data.byId[want] || data.meshes.find(x => x.bone.name === want);
    if (!m) {
      const n = norm(want);
      const hits = data.meshes.filter(x => { const b = norm(x.bone.name); return b === n || b.startsWith(n + ' ') || norm(x.bone.id) === n; });
      m = hits.find(x => !side || x.bone.side === side) || hits[0];
    }
    if (!m) return null;
    if (side && m.bone.side !== side && m.bone.side !== 'median') {   // asked for the other side
      const twin = data.meshes.find(x => x !== m && norm(stripParens(x.bone.name).replace(/\b(left|right)\b/, '')) ===
        norm(stripParens(m.bone.name).replace(/\b(left|right)\b/, '')) && x.bone.side === side);
      if (twin) m = twin;
    }
    return m;
  }

  // Pieces of one injured bone: children of its mesh (which is hidden by layers), each with an animated local matrix.
  function injure(mesh, inj, index) {
    const kind = KIND_LABEL[inj.kind] ? inj.kind : 'fracture';
    const s = shapeOf(mesh), site = crackSite(mesh, inj.at ?? .5);
    const { c, width } = site;
    // Displacement and exit side: craniolateral, so it reads from the side views the game camera uses.
    const out = new V(.75, 0, mesh.bone.side === 'right' ? .66 : mesh.bone.side === 'left' ? -.66 : 0);
    out.addScaledVector(s.axis, -out.dot(s.axis));
    if (out.lengthSq() < .05) out.copy(s.u);
    out.normalize();
    // Rotating by +angle about (axis x out) swings the axis (distal direction) toward +out.
    const bend = new V().crossVectors(s.axis, out).normalize();
    const per = T.MathUtils.clamp(width / 2.6, .006, .03), amp = T.MathUtils.clamp(width * .2, .0025, .012);
    const cut = kind === 'fracture' || kind === 'comminuted' || kind === 'open fracture';
    const base = { uC: { value: c.clone() }, uN: { value: s.axis.clone() }, uU: { value: s.u.clone() }, uV: { value: s.w.clone() },
      uPer: { value: per }, uAmp: { value: amp }, uCut: { value: cut ? 1 : 0 }, uLine: { value: kind === 'fissure' ? 1 : 0 } };
    const pieces = [];
    const add = (piece, pivot, axis, angle, shift) => {
      const mat = boneMat(Object.fromEntries(Object.entries(base).map(([k, u]) => [k, { value: u.value.clone ? u.value.clone() : u.value }])));
      mat.uniforms.uPiece.value = piece;
      if (kind === 'comminuted') { mat.uniforms.uGap.value = T.MathUtils.clamp(s.len * .1, .012, .045); mat.uniforms.uSeed2.value = .41; mat.uniforms.uSect.value = 3; }
      const m = new T.Mesh(mesh.geometry, mat);
      m.matrixAutoUpdate = false;
      m.renderOrder = 9001;
      m.frustumCulled = false;
      mesh.add(m);
      pieces.push({ m, mat, pivot: pivot.clone(), axis: axis.clone(), angle, shift: shift.clone() });
    };
    const zero = new V();
    const proxEnd = c.clone().addScaledVector(s.axis, site.proximal);
    const sharp = Math.max(.022, width * .8);
    if (kind === 'fracture') {
      // Transverse/short oblique shaft fracture: distal fragment displaced about half a shaft width laterally,
      // overriding (shortened) by ~1 cm and angulated ~10 degrees.
      add(1, c, bend, 0, zero);
      add(2, c, bend, .21, out.clone().multiplyScalar(sharp).addScaledVector(s.axis, -.012));
    } else if (kind === 'comminuted') {
      add(1, c, bend, 0, zero);
      add(2, c, bend, -.2, out.clone().multiplyScalar(-sharp * .8).addScaledVector(s.axis, -.012));
      for (let k = 0; k < 3; k++) {
        const a = (k + .5) / 3 * Math.PI * 2 - Math.PI;
        const radial = s.u.clone().multiplyScalar(Math.cos(a)).addScaledVector(s.w, Math.sin(a));
        add(3 + k, c, new V().crossVectors(s.axis, radial).normalize(), .3 + .12 * k,
          radial.multiplyScalar(.016 + .008 * k).addScaledVector(s.axis, (k - 1) * .006));
      }
    } else if (kind === 'open fracture') {
      // Proximal fragment levers about its joint so its sharp end exits laterally through the skin;
      // the distal fragment drops medially and overrides.
      const lever = Math.max(.05, c.distanceTo(proxEnd));
      add(1, proxEnd, bend, Math.atan2(.07, lever), zero);
      add(2, c, bend, -.12, out.clone().multiplyScalar(-sharp * .9).addScaledVector(s.axis, -.016));
    } else if (kind === 'luxation') {
      add(0, proxEnd, bend, .14, out.clone().multiplyScalar(.012).addScaledVector(s.axis, .008));
    } else add(0, c, bend, 0, zero);   // fissure, contusion
    const savedMask = mesh.layers.mask;
    mesh.layers.disableAll();
    return { mesh, inj, kind, index, pieces, c, out, savedMask, tip: c.clone(), severity: SEVERITY[kind] || 0,
      wound: kind === 'open fracture' ? new T.Sprite(bloodMat()) : null };
  }

  function pieceMatrix(p, k) { return rotAbout(p.pivot, p.axis, p.angle * k, p.shift.clone().multiplyScalar(k)); }

  function labelFor(inj) {
    const b = inj.mesh.bone;
    const name = stripParens(b.name).replace(/\s+,/g, ',').trim();
    const el = document.createElement('div');
    el.className = 'xr-label';
    el.innerHTML = `<b></b><i></i>`;
    el.querySelector('b').append(name + ': ');
    const em = document.createElement('em');
    em.textContent = KIND_LABEL[inj.kind];
    el.querySelector('b').append(em);
    el.querySelector('i').textContent = b.latin || '';
    return el;
  }

  function ensureDom() {
    if (!style) {
      style = document.createElement('style');
      style.textContent = CSS;
      document.head.append(style);
    }
    layer = document.createElement('div');
    layer.className = 'xr-layer';
    layer.innerHTML = `<div class="xr-flash"></div><svg class="xr-lines"></svg><div class="xr-tag">X-RAY</div>`;
    document.body.append(layer);
  }

  // Hide the live horse's body (the film replaces it), by layers so children such as tack keep drawing.
  function bodyParts(A) {
    const parts = [A.mesh, ...A.hoofMeshes, ...A.eyeMeshes];
    for (const child of A.group.children) if (child.skeleton === A.skel && child !== A.mesh) parts.push(child);
    for (const ear of [A.B.earL, A.B.earR]) ear?.traverse(m => { if (m.isMesh && m.material === A.coatMat) parts.push(m); });
    return [...new Set(parts)];
  }

  function end(r) {
    if (!r || r.done) return;
    r.done = true;
    cancelAnimationFrame(r.raf);
    if (scene.onBeforeRender === r.before) scene.onBeforeRender = r.prevBefore;
    if (scene.onAfterRender === r.after) scene.onAfterRender = r.prevAfter;
    r.restoreCamera();
    for (const [o, mask] of r.hidden) o.layers.mask = mask;
    for (const f of r.films) { f.removeFromParent(); if (f.isSkinnedMesh) f.skeleton = null; }
    for (const inj of r.injured) {
      inj.mesh.layers.mask = inj.savedMask;
      if (inj.wound) { inj.wound.removeFromParent(); inj.wound.material.dispose(); }
      for (const p of inj.pieces) { p.m.removeFromParent(); p.mat.dispose(); }
    }
    holder.removeFromParent();
    veil.removeFromParent();
    layer?.remove(); layer = null;
    shared.uFade.value = 0;
    r.opts.timeScale?.(1);
    if (run === r) run = null;
    r.resolve();
  }

  async function show(A, injuries = [], opts = {}) {
    if (run) end(run);
    await load();
    if (!scan || scan.animal !== A) { scan?.dispose(); scan = createScan(A, data.meshes, { value: -5 }); }
    const hold = opts.hold ?? 2.4, push = opts.push ?? 1, reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tIn = .45, tOut = tIn + hold, tEnd = tOut + .65, tBreak = .5;
    const r = { opts, done: false, hidden: [], films: [], injured: [], labels: [], start: performance.now(), t: 0 };
    const promise = new Promise(res => { r.resolve = res; });
    // injuries → bones, worst first
    const seen = new Set();
    for (const inj of injuries) {
      const mesh = resolve(inj);
      if (!mesh || seen.has(mesh)) { if (!mesh) console.warn('xray: no bone for', inj); continue; }
      seen.add(mesh);
      r.injured.push(injure(mesh, inj, r.injured.length));
    }
    r.injured.sort((a, b) => b.severity - a.severity);
    r.injured.forEach((x, i) => { x.index = i; x.tBreak = tBreak + .12 * i; });
    // skeleton inside the rig, film over it
    A.group.add(holder);
    scene.add(veil);
    const parts = bodyParts(A);   // before the film joins the group: it shares the skeleton
    const film = new T.SkinnedMesh(A.mesh.geometry, filmMat);
    film.bind(A.skel, A.mesh.bindMatrix);
    film.frustumCulled = false;
    film.renderOrder = 9002;
    film.position.copy(A.mesh.position); film.quaternion.copy(A.mesh.quaternion); film.scale.copy(A.mesh.scale);
    A.mesh.parent.add(film);
    r.films.push(film);
    for (const m of parts) if (m !== A.mesh && !m.isSkinnedMesh && !A.eyeMeshes.includes(m)) {
      const f = new T.Mesh(m.geometry, filmMat);
      f.renderOrder = 9002;
      m.add(f);
      r.films.push(f);
    }
    ensureDom();
    const flash = layer.querySelector('.xr-flash'), svg = layer.querySelector('.xr-lines'), tag = layer.querySelector('.xr-tag');
    if (opts.labels !== false) for (const inj of r.injured) {
      inj.label = labelFor(inj);
      layer.append(inj.label);
      inj.line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      inj.dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      inj.dot.setAttribute('r', 5);
      svg.append(inj.line, inj.dot);
    }
    // camera push: applied only for the duration of each render, so the game's orbit controls never see it
    const saved = { pos: new V(), quat: new T.Quaternion(), on: false }, look = new M(), aimQ = new T.Quaternion();
    r.restoreCamera = () => { if (saved.on) { camera.position.copy(saved.pos); camera.quaternion.copy(saved.quat); camera.updateMatrixWorld(); saved.on = false; } };
    const world = new V(), tmp = new V();
    let hiddenNow = false;
    r.prevBefore = scene.onBeforeRender; r.prevAfter = scene.onAfterRender;
    r.before = scene.onBeforeRender = function (rend, sc, cam, target) {
      r.prevBefore?.call(this, rend, sc, cam, target);
      if (r.done) return;
      scan.pose(1);
      holder.updateMatrixWorld(true);
      // wound: where the proximal fragment's end leaves the skin
      const wounds = filmMat.uniforms.uWound.value;
      wounds[0].set(0, 0, 0, 0); wounds[1].set(0, 0, 0, 0);
      let w = 0;
      for (const inj of r.injured) {
        if (!inj.cracked && r.t >= inj.tBreak) { inj.cracked = true; r.opts.onBreak?.(inj); }   // the sound of it, on the flash
        inj.anchor = (inj.anchor || new V()).copy(inj.c).applyMatrix4(inj.mesh.matrixWorld);
        if (inj.wound && w < 2) {
          const p = inj.pieces[0];
          tmp.copy(inj.c).applyMatrix4(p.m.matrix).applyMatrix4(inj.mesh.matrixWorld);
          inj.anchor.copy(tmp);
          world.copy(inj.c).applyMatrix4(inj.mesh.matrixWorld);
          const k = smooth(r.t, inj.tBreak + .05, inj.tBreak + .4) * r.vis;
          wounds[w++].set(...world.lerp(tmp, .9).toArray(), k);
          if (!inj.wound.parent) { scene.add(inj.wound); inj.wound.renderOrder = 9003; }
          inj.wound.position.copy(world);
          inj.wound.scale.setScalar(.05 + .09 * smooth(r.t, inj.tBreak + .05, inj.tBreak + 1.2));
          inj.wound.material.opacity = .9 * k;
          inj.wound.updateMatrixWorld();
        }
      }
      if (cam !== camera) return;
      const worst = r.injured[0];
      const k = reduced ? 0 : push * r.push;
      if (worst && k > 0) {
        saved.pos.copy(camera.position); saved.quat.copy(camera.quaternion); saved.on = true;
        const d = camera.position.distanceTo(worst.anchor);
        camera.position.lerp(worst.anchor, Math.min(.24, .9 / Math.max(1, d)) * k * Math.min(1, d / 1.2));
        aimQ.setFromRotationMatrix(look.lookAt(camera.position, worst.anchor, camera.up));
        camera.quaternion.slerp(aimQ, .3 * k);
        camera.updateMatrixWorld();
      }
      placeLabels();
    };
    r.after = scene.onAfterRender = function (rend, sc, cam, target) {
      r.restoreCamera();
      r.prevAfter?.call(this, rend, sc, cam, target);
    };
    function placeLabels() {
      if (!layer) return;
      const rect = renderer.domElement.getBoundingClientRect(), W = innerWidth, H = innerHeight;
      const items = [];
      // labels go out from the body: to the side of the anchor away from the horse's centre on screen
      A.group.localToWorld(tmp.set(-.1, 1.1, 0)).project(camera);
      const middle = rect.left + (tmp.x * .5 + .5) * rect.width;
      for (const inj of r.injured) {
        if (!inj.label) continue;
        tmp.copy(inj.anchor).project(camera);
        const off = tmp.z > 1 || Math.abs(tmp.x) > .97 || Math.abs(tmp.y) > .97;
        inj.label.style.visibility = inj.line.style.visibility = inj.dot.style.visibility = off ? 'hidden' : '';
        if (off) continue;
        const x = rect.left + (tmp.x * .5 + .5) * rect.width, y = rect.top + (-tmp.y * .5 + .5) * rect.height;
        items.push({ inj, x, y, w: inj.label.offsetWidth, h: inj.label.offsetHeight });
      }
      items.sort((a, b) => a.y - b.y);
      let floor = 58;
      for (const it of items) {
        const right = it.x >= middle ? it.x + 46 + it.w < W - 8 : it.x - 46 - it.w < 8;
        let lx = right ? it.x + 46 : it.x - 46 - it.w;
        lx = T.MathUtils.clamp(lx, 8, W - it.w - 8);
        let ly = Math.max(floor, it.y - it.h - 22);
        ly = Math.min(ly, H - it.h - 90);
        floor = ly + it.h + 8;
        it.inj.label.style.left = lx + 'px';
        it.inj.label.style.top = ly + 'px';
        const ex = right ? lx : lx + it.w, ey = ly + it.h / 2;
        it.inj.line.setAttribute('x1', it.x); it.inj.line.setAttribute('y1', it.y);
        it.inj.line.setAttribute('x2', ex); it.inj.line.setAttribute('y2', ey);
        it.inj.dot.setAttribute('cx', it.x); it.inj.dot.setAttribute('cy', it.y);
        const on = it.inj.label.classList.contains('on') ? 1 : 0;
        it.inj.line.style.opacity = it.inj.dot.style.opacity = on;
      }
    }
    // timeline
    const tick = now => {
      if (r.done) return;
      const t = r.t = (now - r.start) / 1000;
      const vis = r.vis = smooth(t, 0, tIn) * (1 - smooth(t, tOut, tEnd));
      opts.timeScale?.(T.MathUtils.lerp(1, .04, smooth(vis, 0, 1)));
      veil.material.uniforms.uA.value = .92 * vis;
      shared.uFade.value = smooth(vis, .15, .8);
      filmMat.uniforms.uFade.value = vis;
      r.push = smooth(t, .12, .95) * (1 - smooth(t, tOut, tEnd));
      const hide = vis > .5;
      if (hide !== hiddenNow) {
        hiddenNow = hide;
        if (hide) for (const m of parts) { r.hidden.push([m, m.layers.mask]); m.layers.disableAll(); }
        else { for (const [o, mask] of r.hidden) o.layers.mask = mask; r.hidden.length = 0; }
      }
      const worstAnchor = r.injured[0]?.anchor;
      if (worstAnchor) {
        tmp.copy(worstAnchor).project(camera);
        flash.style.setProperty('--fx', ((tmp.x * .5 + .5) * 100).toFixed(1) + '%');
        flash.style.setProperty('--fy', ((-tmp.y * .5 + .5) * 100).toFixed(1) + '%');
      }
      flash.style.opacity = (.5 * Math.exp(-(((t - .24) / .08) ** 2)) + .35 * Math.exp(-(((t - tBreak - .02) / .06) ** 2)) +
        .3 * Math.exp(-(((t - (tOut + tEnd) / 2) / .08) ** 2))).toFixed(3);
      tag.classList.toggle('on', vis > .6);
      for (const inj of r.injured) {
        const dt = t - inj.tBreak;
        const split = smooth(dt, 0, .16);
        for (const p of inj.pieces) {
          p.m.matrix.copy(pieceMatrix(p, split));
          p.m.matrixWorldNeedsUpdate = true;
          const u = p.mat.uniforms;
          u.uFlash.value = dt > 0 ? Math.exp(-dt / .1) : 0;
          u.uPulse.value = dt > 0 ? .65 * Math.exp(-dt / 1.1) * (.55 + .45 * Math.cos(dt * Math.PI * 2 * 1.4)) : 0;
          u.uGlow.value = dt > 0 ? .9 + 1.4 * Math.exp(-dt / .25) : 0;
        }
        inj.label?.classList.toggle('on', dt > .15 + .14 * inj.index && t < tOut);
      }
      if (t >= tEnd) { end(r); return; }
      r.raf = requestAnimationFrame(tick);
    };
    run = r;
    r.raf = requestAnimationFrame(tick);
    return promise;
  }

  return {
    load,
    show,
    hide() { if (run) end(run); },
    get busy() { return !!run; },
    dispose() {
      if (run) end(run);
      scan?.dispose(); scan = null;
      if (data) for (const m of data.meshes) m.geometry.dispose();
      data = null; loading = null;
      ivoryMat.dispose(); filmMat.dispose(); bloodMap?.dispose(); veil.geometry.dispose(); veil.material.dispose();
      style?.remove(); style = null;
    }
  };
}
