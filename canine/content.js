// Loads the Canine Head Atlas content into a Parts set: the CT skull (named bone regions and the mandible), the 115
// soft-tissue records of structures.json built by the atlas's own builders, the 272 terms, and where each term's
// pin sits. Ported from the Canine Head Atlas's js/main.js (loadSkull, buildStructure, loadAnchors, ownParts).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { kindOf } from './materials.js';
import { V, buildTube, buildBelly, buildMuscle, buildSheet, buildBlob } from './builders.js';
import { buildModel, tracheaParts } from './models.js';

const VERSION = '20261213b';
const MIRROR = new THREE.Matrix4().makeScale(1, 1, -1);
const json = name => fetch(`data/canine/${name}.json?v=${VERSION}`).then(r => { if (!r.ok) throw new Error(name + '.json: ' + r.status); return r.json(); });
const breathe = () => new Promise(requestAnimationFrame);

export async function loadHead(stage) {
  const [terms, anchorsRaw, structsRaw, gltf] = await Promise.all([
    json('terms'), json('anchors'), json('structures'), new GLTFLoader().loadAsync(`assets/canine/skull.glb?v=${VERSION}`),
  ]);
  const app = { terms, byId: new Map(terms.map(t => [t.id, t])), anchors: new Map(), meshOf: new Map(), named: new Map(), modelAnchors: new Map(), eyecut: false, built: 0, failed: 0 };

  // ---------------------------------------------------------------- skull
  gltf.scene.updateMatrixWorld(true);
  const box = new THREE.Box3();
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    const name = o.name || 'bone', src = o.geometry.attributes.position, P = new Float32Array(src.count * 3), v = new THREE.Vector3();
    for (let i = 0; i < src.count; i++) { v.fromBufferAttribute(src, i).applyMatrix4(o.matrixWorld); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; }   // 16-bit grid -> atlas units
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(o.geometry.index);
    g.computeVertexNormals();
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(src.count * 3).fill(1), 3));
    g.computeBoundingBox(); box.union(g.boundingBox);
    let termId = null; const m = /^bone:?(.+)$/.exec(name);
    if (m && app.byId.has(m[1])) termId = m[1]; else if (name === 'mandible') termId = 'mandibles'; else if (app.byId.has(name)) termId = name;
    stage.addPart({ geometry: g, kind: 'bone', layer: 'bone', termId, name: m ? 'bone:' + m[1] : name, tag: 'skull' });
  });
  box.getCenter(stage.center); stage.center.z = 0; box.getSize(stage.size); stage.radius = stage.size.length() * 0.5 * 0.86;
  stage.finishBone();
  await breathe();

  // ---------------------------------------------------------------- structures
  const boneRay = new THREE.Ray(), _dr = new THREE.Ray();
  const ctx = {
    // Lift a point that would sit under the bone surface back on top of it (looking along -n).
    // `pull` > 0 also draws a point floating above the bone down onto it (shrink-wrap for membranes).
    drape(p, n, lift = 0.004, reach = 0.09, pull = 0) {
      boneRay.origin.copy(p).addScaledVector(n, reach); boneRay.direction.copy(n).negate();
      let best = reach + pull;
      for (const b of stage.parts) { if (!(b.tag === 'skull' || (ctx.over && ctx.over(b))) || b.side === 'R' || !boneRay.intersectsSphere(b.sphere)) continue;
        _dr.copy(boneRay).applyMatrix4(b.inv); const h = b.geometry.boundsTree.raycastFirst(_dr, THREE.DoubleSide); if (h) { const d = h.point.applyMatrix4(b.matrix).distanceTo(boneRay.origin); if (d < best) best = d; } }
      return best < reach + pull ? p.clone().addScaledVector(n, reach - best + lift) : p;
    },
    sheet: rec => buildSheet(rec, ctx),
  };
  function termOf(rec) {
    for (const c of [rec.term, rec.id]) { if (c && app.byId.has(c)) return c; }
    if (rec.term) { const t = terms.find(t => t.term.toLowerCase() === String(rec.term).toLowerCase()); if (t) return t.id; }
    return null;
  }
  function addBoth(spec, mirror) {
    const a = stage.addPart(spec);
    if (mirror) stage.addPart({ ...spec, matrix: MIRROR.clone().multiply(spec.matrix || new THREE.Matrix4()), anchor: null });
    return a;
  }
  function buildStructure(rec) {
    if (!rec || !rec.type && !rec.kind) return;
    const type = rec.type || (rec.points ? 'tube' : rec.path ? 'muscle' : rec.outline || rec.grid ? 'sheet' : rec.center ? 'blob' : rec.parts ? 'model' : null);
    const termId = termOf(rec), term = termId && app.byId.get(termId), layer = rec.layer || (term && term.layer) || 'ms_deep';
    const opts = rec.color ? { color: rec.color } : undefined;
    const base = { termId, layer, name: rec.id, opts };
    if (type === 'tube') {
      if (rec.kind === 'trachea') {
        const t = tracheaParts(rec.points, rec.r ?? 0.085, rec.rings || {});
        const n = V(0, 0, -1);
        addBoth({ ...base, geometry: t.wall, kind: 'mucosa', opts: { color: rec.color || 0xd8cbc4 }, anchor: { pos: t.mid.clone().add(V(0, 0, -t.r)), normal: n } }, false);
        addBoth({ ...base, name: rec.id + ':trachealis', geometry: t.trachealis, kind: 'esophagus', opts: { color: 0xc59286 } }, false);
        const rt = rec.rings && rec.rings.term && app.byId.has(rec.rings.term) ? rec.rings.term : null;
        addBoth({ ...base, termId: rt, name: rec.id + ':rings', geometry: t.rings, kind: 'cartilage', opts: { color: 0xd3dcdf }, anchor: { pos: t.mid.clone().add(V(0.04, -t.r * 0.8, -t.r * 0.7)), normal: n } }, false);
        return;
      }
      const b = buildTube(rec);
      addBoth({ ...base, geometry: b.geometry, kind: kindOf(rec.kind, 'duct'), anchor: b.anchor }, rec.mirror);
    } else if (type === 'belly') {
      for (const side of rec.sides) stage.addPart({ ...base, geometry: buildBelly(side), opts: { ...opts, belly: true }, kind: 'muscle' });
    } else if (type === 'muscle') {
      ctx.lift = layer === 'ms_sup'; const b = buildMuscle(rec, ctx);
      addBoth({ ...base, geometry: b.geometry, kind: kindOf(rec.kind, 'muscle'), anchor: b.anchor }, rec.mirror);
    } else if (type === 'sheet') {
      const sup = layer === 'ms_sup' || layer === 'nv_sup';
      ctx.over = sup ? (p => (p.kind === 'muscle' || p.kind === 'gland') && !p.isSheet && p.layer !== 'bone') : null;
      const b = buildSheet({ wrap: sup ? 0.3 : 0.1, ...rec }, ctx); ctx.over = null;
      const isMuscle = term ? /\bm{1,2}\.(\s|$)/.test(term.term) : true;
      const kind = rec.kind ? kindOf(rec.kind, 'muscle') : isMuscle ? 'muscle' : /palate/.test(termId || '') ? 'mucosa' : 'fascia';
      const sp = addBoth({ ...base, geometry: b.geometry, kind, opts: { ...opts, sheet: true }, anchor: b.anchor }, rec.mirror); sp.isSheet = true;
    } else if (type === 'blob') {
      const b = buildBlob(rec);
      addBoth({ ...base, geometry: b.geometry, kind: kindOf(rec.kind, 'gland'), anchor: b.anchor }, rec.mirror);
    } else if (type === 'model') {
      const m = buildModel(rec, ctx); if (!m) { console.warn('unknown model kind', rec.kind); return; }
      const map = rec.parts || {}, I = new THREE.Matrix4();
      const tid = key => { const v = map[key]; return v && app.byId.has(v) ? v : null; };
      for (const p of m.parts) {
        const key = p.termKey || p.key; if (map[key] === null || map[key] === false) continue;
        const t = tid(key), M = p.world ? I : m.matrix;
        const spec = { geometry: p.geometry, kind: p.kind, opts: p.opts, tag: p.tag, noPick: p.noPick, termId: t, layer: (t && rec.layer == null ? app.byId.get(t).layer : rec.layer) || 'ms_deep', name: rec.id + ':' + p.key, matrix: M };
        stage.addPart(spec);
        if (p.mirrorLocal) stage.addPart({ ...spec, matrix: M.clone().multiply(MIRROR) });
        if (rec.mirror) { stage.addPart({ ...spec, matrix: MIRROR.clone().multiply(M) }); if (p.mirrorLocal) stage.addPart({ ...spec, matrix: MIRROR.clone().multiply(M).multiply(MIRROR) }); }
      }
      for (const [key, list] of Object.entries(m.anchors || {})) {
        const t = tid(key); if (!t) continue;
        const nm = new THREE.Matrix3().getNormalMatrix(m.matrix);
        app.modelAnchors.set(t, list.map(a => ({ pos: a.world ? a.pos.clone() : a.pos.clone().applyMatrix4(m.matrix), normal: a.world ? a.normal.clone().normalize() : a.normal.clone().applyMatrix3(nm).normalize(), tag: a.tag || null, model: rec.id })));
      }
    }
  }
  const structs = Array.isArray(structsRaw) ? structsRaw : (structsRaw && structsRaw.structures) || [];
  // membranes and skin go last so they can be laid over everything beneath them
  const late = r => r && (r.type === 'sheet' || (r.type === 'model' && r.kind === 'lips'));
  let slice = performance.now();
  for (const rec of [...structs.filter(r => !late(r)), ...structs.filter(late)]) {
    try { buildStructure(rec); app.built++; } catch (e) { app.failed++; console.warn('structure', rec && rec.id, e); }
    if (performance.now() - slice > 12) { await breathe(); slice = performance.now(); }    // the game keeps drawing while this builds
  }
  app.records = structs.length;
  for (const p of stage.parts) { if (!app.named.has(p.name)) app.named.set(p.name, []); app.named.get(p.name).push(p); }

  // ---------------------------------------------------------------- anchors
  // app.anchors: term id -> [{ pos, normal, side, tag?, ring?, outline? }]; the first whose tag is active wins.
  const radial = pos => { const n = new THREE.Vector3(0, pos.y - stage.center.y, pos.z); if (n.lengthSq() < 1e-4) n.set(0, 1, 0); n.normalize(); if (pos.x > stage.center.x + stage.radius * 0.62) n.x += 0.8; return n.normalize(); };
  for (const t of terms) {
    const r = anchorsRaw[t.id], list = [];
    const side = (r && r.side) || 'left';
    if (r && r.mesh) app.meshOf.set(t.id, r.mesh);
    if (app.modelAnchors.has(t.id)) for (const a of app.modelAnchors.get(t.id)) list.push({ ...a, side: Math.abs(a.pos.z) < 0.004 ? 'median' : a.pos.z > 0 ? 'right' : 'left' });
    if (r && Array.isArray(r.pos)) {
      const pos = V(r.pos), o = r.outline;
      list.push({ pos, normal: r.normal ? V(r.normal).normalize() : radial(pos), hasNormal: !!r.normal, side, given: true,
        inside: t.view === 'bisected' || (Array.isArray(r.views) && r.views.length > 0 && !r.views.includes('surface')),
        ring: typeof r.ring === 'number' ? r.ring : o && o.a ? Math.min(+o.a, +(o.b || o.a)) : null, outline: o && o.a ? { a: +o.a, b: +(o.b || o.a) } : null });
    }
    if (!list.length) { const ps = (stage.byTerm.get(t.id) || []).filter(p => p.anchor); if (ps.length) list.push({ pos: ps[0].anchor.pos.clone(), normal: ps[0].anchor.normal.clone(), side: 'left' }); }
    if (list.length) app.anchors.set(t.id, list);
  }
  // a repeated term borrows the placement of its twin
  for (const t of terms) if (!app.anchors.has(t.id) && t.sameAs) for (const o of t.sameAs) if (app.anchors.has(o)) { app.anchors.set(t.id, app.anchors.get(o)); break; }

  const tagOn = tag => !tag || (tag === 'eye:cut' ? app.eyecut : tag === 'eye:whole' ? !app.eyecut : true);
  app.tagOn = tagOn;
  app.anchorFor = id => {
    const l = app.anchors.get(id); if (!l) return null;
    // a part that only exists in one state of the eye is not labelled from a stand-in pin in the other
    const tagged = l.some(a => a.tag);
    for (const a of l) if (tagOn(a.tag) && (a.tag || !tagged)) return a;
    return null;
  };
  const ownCache = new Map();
  app.ownParts = id => {
    let s = ownCache.get(id);
    if (!s) {
      s = new Set(stage.byTerm.get(id) || []);
      const t = app.byId.get(id); if (t && t.sameAs) for (const o of t.sameAs) for (const p of stage.byTerm.get(o) || []) s.add(p);
      const mesh = app.meshOf.get(id);
      if (mesh) { for (const p of app.named.get(mesh) || []) s.add(p); for (const p of stage.parts) if (p.name === mesh || p.name.startsWith(mesh + ':')) s.add(p); }
      ownCache.set(id, s);
    }
    return s;
  };
  app.placed = id => app.anchors.has(id) || app.ownParts(id).size > 0;
  app.setEyecut = on => { app.eyecut = on; stage.setTagHidden('eye:cut', !on); stage.setTagHidden('eye:whole', on); };
  // What swings with the mandible when the dog's jaw is open: the bone itself, and the soft parts that lie on it
  // (closer to it than to the cranium). Muscles that span the joint stay with the bone their bulk is on.
  const mandible = stage.parts.find(p => p.name === 'mandible'), _cp = {}, jawCache = new Map();
  const nearer = (point, soft) => {
    let dm = Infinity, dc = Infinity;
    for (const p of stage.parts) { if (p.tag !== 'skull') continue; const h = p.geometry.boundsTree.closestPointToPoint(point, _cp); if (!h) continue; if (p === mandible) dm = Math.min(dm, h.distance); else dc = Math.min(dc, h.distance); }
    return dm < dc * (soft ? 0.55 : 1);                                       // soft parts ride only when they are clearly the mandible's
  };
  app.jawParts = new Set(mandible ? [mandible] : []);
  if (mandible) for (const p of stage.parts) if (p.tag !== 'skull' && p.layer !== 'bone' && nearer(p.sphere.center, true)) app.jawParts.add(p);
  for (const p of stage.parts) p.base = p.matrix.clone();
  app.onMandible = id => {
    if (jawCache.has(id)) return jawCache.get(id);
    const a = (app.anchors.get(id) || [])[0], own = [...app.ownParts(id)]; let r = false;
    if (mandible && own.length) r = own.some(p => app.jawParts.has(p));
    else if (mandible && a && app.byId.get(id).section !== 'Hyoid bones') r = nearer(a.pos);
    jawCache.set(id, r); return r;
  };
  app.mandible = mandible;
  app.setEyecut(false);
  return app;
}
