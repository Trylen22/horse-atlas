// The canine head as a set of named parts inside one group: the skull regions and every soft-tissue structure, each
// with its own material so it can be shown by layer, highlighted and picked. This is the part of the Canine Head
// Atlas's js/scene.js (Stage) the Lab's study view needs; the bisected, tray and floor views and their stencil caps
// are not ported. The group is placed in the dog's head by study.js, so everything here is in atlas coordinates
// (x to the nose, y up, z to the dog's right, about 10 units to the metre).
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { makeMaterial } from './materials.js';

export const LAYERS = ['bone', 'nv_sup', 'nv_deep', 'ms_sup', 'ms_deep'];
const EPS_SIDE = 0.004;
const AMBER = new THREE.Color(0xff9d2e), FILL = new THREE.Color(0xff7a00), ZAXIS = new THREE.Vector3(0, 0, 1);
const _box = new THREE.Box3(), _ray = new THREE.Ray(), _local = new THREE.Ray(), _m = new THREE.Matrix4(), _grey = new THREE.Color();

export class Parts {
  constructor() {
    this.group = new THREE.Group();
    this.parts = []; this.byTerm = new Map();
    this.layers = {}; for (const k of LAYERS) this.layers[k] = { visible: true, opacity: 1 };
    this.selParts = new Set(); this.hovParts = new Set(); this.only = null; this.xray = false;
    this.outlines = []; this.marker = null; this.pulse = 1;
    this.center = new THREE.Vector3(0.14, 0, 0); this.radius = 1.25; this.size = new THREE.Vector3(2.1, 1, 1.1);
  }

  // spec: { geometry, kind, termId, layer, matrix?, name?, noPick?, opts?, anchor?, tag? }
  addPart(spec) {
    const g = spec.geometry;
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.boundingBox) g.computeBoundingBox();
    if (!g.boundsTree) g.boundsTree = new MeshBVH(g, { maxLeafTris: 8 });
    const matrix = spec.matrix ? spec.matrix.clone() : new THREE.Matrix4();
    _box.copy(g.boundingBox).applyMatrix4(matrix);
    const side = _box.max.z <= EPS_SIDE ? 'L' : _box.min.z >= -EPS_SIDE ? 'R' : 'X';
    const layer = LAYERS.includes(spec.layer) ? spec.layer : 'ms_deep';
    const mat = makeMaterial(spec.kind, spec.opts, g);
    mat.vertexColors = !!g.attributes.color && spec.kind !== 'cartilage';   // the pinna carries skin tints
    mat.transmission = 0;                                                    // no second pass for see-through tissue here
    mat.userData.baseColor = mat.color.clone();
    const mesh = new THREE.Mesh(g, mat); mesh.matrixAutoUpdate = false; mesh.matrix.copy(matrix);
    const part = {
      id: this.parts.length, name: spec.name || spec.termId || spec.kind, termId: spec.termId || null, layer, kind: spec.kind,
      geometry: g, matrix, inv: matrix.clone().invert(), side, mat, mesh, noPick: !!spec.noPick,
      sphere: _box.getBoundingSphere(new THREE.Sphere()), box: _box.clone(), anchor: spec.anchor || null, tag: spec.tag || null,
      hidden: false, baseOpacity: mat.userData.baseOpacity,
    };
    mesh.userData.part = part; this.group.add(mesh);
    this.parts.push(part);
    if (part.termId) { if (!this.byTerm.has(part.termId)) this.byTerm.set(part.termId, []); this.byTerm.get(part.termId).push(part); }
    this._apply(part);
    return part;
  }
  // Move a part (the mandible, with the dog's jaw).
  setMatrix(p, matrix) {
    p.matrix.copy(matrix); p.inv.copy(matrix).invert(); p.mesh.matrix.copy(matrix);
    p.box.copy(p.geometry.boundingBox).applyMatrix4(matrix); p.box.getBoundingSphere(p.sphere);
  }

  visible(p) { return this.layers[p.layer].visible && !p.hidden && (!this.only || this.only.has(p) || (p.tag === 'skull' && this.onlyBone)); }
  _apply(p) {
    const L = this.layers[p.layer], sel = this.selParts.has(p), hov = this.hovParts.has(p), dim = !sel && this.selParts.size > 0;
    // faded: the skull kept faintly behind an isolated structure, or everything else while looking inside the head
    const ghost = this.only ? !this.only.has(p) : this.xray && !sel;
    const op = L.opacity * p.baseOpacity * (ghost ? 0.16 : 1), m = p.mat, base = m.userData.baseColor;
    m.userData.glow.value = sel ? .7 : hov ? .45 : 0;
    m.opacity = op; m.transparent = op < 0.999; m.depthWrite = p.baseOpacity > 0.6 && !ghost;
    if (sel) { m.color.copy(base).lerp(FILL, 0.67); m.emissive.copy(FILL).multiplyScalar(0.1 + 0.2 * this.pulse); }
    else if (dim) { const l = base.r * 0.3 + base.g * 0.59 + base.b * 0.11; m.color.copy(base).lerp(_grey.setRGB(l, l, l), 0.25).multiplyScalar(0.55); m.emissive.copy(m.userData.baseEmissive).multiplyScalar(0.55); if (hov) m.emissive.lerp(AMBER, 0.2); }
    else { m.color.copy(base); m.emissive.copy(m.userData.baseEmissive); if (hov) m.emissive.lerp(AMBER, 0.13); }
    p.mesh.visible = this.visible(p); p.mesh.renderOrder = ghost ? 5 : 0;
  }
  refresh() {
    for (const p of this.parts) this._apply(p);
    for (const o of this.outlines) o.visible = o.userData.src.visible;
  }
  setLayer(key, st) { Object.assign(this.layers[key], st); this.refresh(); }
  setTagHidden(tag, hidden) { for (const p of this.parts) if (p.tag === tag) p.hidden = hidden; this.refresh(); }
  // Show only these parts, with the skull as a faint ghost for bearings (null: everything again).
  isolate(parts, bone = true) { this.only = parts && parts.length ? new Set(parts) : null; this.onlyBone = bone; this.refresh(); }
  setXray(on) { this.xray = !!on; this.refresh(); }
  setHover(parts) { this.hovParts = new Set(parts || []); this.refresh(); }
  setSelected(parts) {
    this.selParts = new Set(parts || []);
    for (const o of this.outlines) { o.removeFromParent(); o.material.dispose(); }
    this.outlines = [];
    for (const p of this.selParts) {
      if (p.baseOpacity >= 0.5) {
        // inverted hull: the same mesh pushed out along its normals, back faces only, in flat amber
        const sc = Math.cbrt(Math.abs(p.matrix.determinant())) || 1, th = 0.004 / sc;
        const m = new THREE.MeshBasicMaterial({ color: 0xffb453, side: THREE.BackSide, toneMapped: false });
        m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize( normal ) * ${th.toFixed(6)};`); };
        m.customProgramCacheKey = () => 'hull' + th.toFixed(6);
        const o = new THREE.Mesh(p.geometry, m); o.matrixAutoUpdate = false; o.matrix.copy(p.matrix); o.userData.src = p.mesh; this.group.add(o); this.outlines.push(o);
      }
      // and a faint copy drawn through whatever covers it, so a deep structure can be found under the others
      const gm = new THREE.MeshBasicMaterial({ color: 0xffb964, toneMapped: false, transparent: true, opacity: 0.16, depthTest: false, depthWrite: false });
      const o = new THREE.Mesh(p.geometry, gm); o.matrixAutoUpdate = false; o.matrix.copy(p.matrix); o.renderOrder = 900; o.userData.src = p.mesh; this.group.add(o); this.outlines.push(o);
    }
    this.refresh();
  }
  // A ring and an arrow at a point term (a foramen, a landmark) that has no mesh of its own.
  setMarker(spec) {
    if (this.marker) { this.marker.removeFromParent(); this.marker.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); this.marker = null; }
    if (!spec) return;
    const r = spec.r || 0.02, n = spec.normal.clone().normalize(), g = new THREE.Group();
    const solid = () => new THREE.MeshBasicMaterial({ color: 0xff9d2e, toneMapped: false });
    const ghost = () => new THREE.MeshBasicMaterial({ color: 0xffb964, toneMapped: false, transparent: true, opacity: 0.3, depthTest: false, depthWrite: false });
    const tube = Math.max(0.0022, r * 0.1), ring = new THREE.TorusGeometry(r, tube, 10, 48);
    const q = new THREE.Quaternion().setFromUnitVectors(ZAXIS, n);
    const add = (geo, mat, order) => { const m = new THREE.Mesh(geo, mat); m.quaternion.copy(q); m.renderOrder = order; g.add(m); return m; };
    add(ring, ghost(), 1000); add(ring, solid(), 1001);
    g.userData.pulse = add(new THREE.TorusGeometry(r, tube * 0.7, 8, 48), new THREE.MeshBasicMaterial({ color: 0xffc27a, toneMapped: false, transparent: true, opacity: 0.8, depthWrite: false }), 1002);
    const len = Math.max(0.03, r * 1.9), cone = new THREE.ConeGeometry(Math.max(0.008, r * 0.42), len, 16); cone.rotateX(-Math.PI / 2); cone.translate(0, 0, len / 2 + Math.max(0.006, r * 0.35));
    add(cone, ghost(), 1000); add(cone, solid(), 1001);
    g.position.copy(spec.pos).addScaledVector(n, 0.002);
    if (spec.matrix) { g.matrixAutoUpdate = false; g.updateMatrix(); g.matrix.premultiply(spec.matrix); }
    this.group.add(g); this.marker = g;
  }
  tick(time) {
    this.pulse = 0.5 + 0.5 * Math.sin(time * 4.2);
    for (const p of this.selParts) p.mat.emissive.copy(FILL).multiplyScalar(0.1 + 0.2 * this.pulse);
    const pm = this.marker?.userData.pulse;
    if (pm) { const k = (time * 0.9) % 1; pm.scale.setScalar(1 + 0.7 * k); pm.material.opacity = 0.8 * (1 - k); }
  }

  // Nearest visible surface along a world ray: { dist, point (world), part }.
  cast(ray, skip) {
    _ray.copy(ray).applyMatrix4(_m.copy(this.group.matrixWorld).invert());
    let best = null;
    for (const p of this.parts) {
      if (p.noPick || !p.mesh.visible || (skip && skip(p)) || !_ray.intersectsSphere(p.sphere)) continue;
      _local.copy(_ray).applyMatrix4(p.inv);
      const h = p.geometry.boundsTree.raycastFirst(_local, THREE.FrontSide); if (!h) continue;
      const w = h.point.clone().applyMatrix4(p.matrix).applyMatrix4(this.group.matrixWorld), dist = w.distanceTo(ray.origin);
      if (!best || dist < best.dist) best = { dist, point: w, part: p };
    }
    return best;
  }

  // The regions of the skull were cut from one surface: give the seams one shared normal so they do not show.
  finishBone() {
    const bones = this.parts.filter(p => p.kind === 'bone' && p.tag === 'skull');
    const acc = new Map(), key = (x, y, z) => Math.round(x * 2e4) + '_' + Math.round(y * 2e4) + '_' + Math.round(z * 2e4);
    for (const p of bones) { const P = p.geometry.attributes.position, N = p.geometry.attributes.normal;
      for (let i = 0; i < P.count; i++) { const k = key(P.getX(i), P.getY(i), P.getZ(i)); let a = acc.get(k); if (!a) acc.set(k, a = [0, 0, 0]); a[0] += N.getX(i); a[1] += N.getY(i); a[2] += N.getZ(i); } }
    for (const p of bones) { const P = p.geometry.attributes.position, N = p.geometry.attributes.normal;
      for (let i = 0; i < P.count; i++) { const a = acc.get(key(P.getX(i), P.getY(i), P.getZ(i))); const l = Math.hypot(a[0], a[1], a[2]) || 1; N.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); }
      N.needsUpdate = true; }
  }
}
