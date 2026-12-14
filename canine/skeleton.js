// The Lab's body skeleton: where every bone of canine/bones.js sits in this dog, and how it follows his rig.
//
// Everything is laid out once in the rig's bind pose (model units, x to his left, y up, z to his nose), fitted to the
// coat mesh: the limb joints come from the rig's joints and from cross-sections of the limbs, the vertebral column,
// ribs and sternum from the measured top line, chest and belly. Each bone then carries a binding:
//   rot:  the rig joints (weighted) whose rotation it takes
//   p/pw: a point of the bone and the joints that carry that point (the bone is pinned there)
//   d/dw: for a long bone, the far joint centre; the bone is swung (and stretched by the few per cent the skin
//         stretches) so it still reaches from p to d in any pose. Joints therefore stay together when the rig's
//         pivot is not at the anatomical joint (his elbow and stifle pivots lie on the caudal skin).
// Vertebrae take the weights of the skin over them, so the column bends where his back bends.
import * as THREE from 'three';
import { geometry, BAKE } from './bones.js';
import { sweep } from './builders.js';

const V = THREE.Vector3, M = THREE.Matrix4, Q = THREE.Quaternion;
const v3 = (x, y, z) => new V(x, y, z), lerp = (a, b, t) => a + (b - a) * t;
const UNIT = 0.142;                                    // model units per unit of the head atlas (study.js FIT.unit)
const AXIAL = /^(pelvis|spine0\d|neck0\d|head|tail0\d)$/, TRUNK = /^(pelvis|spine0\d|neck01|sternum|belly)$/;
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

export function buildBody({ coat, headFit }) {
  const rig = coat.skeleton, names = rig.bones.map(b => b.name), idx = n => { const i = names.indexOf(n); if (i < 0) throw new Error('no joint ' + n); return i; };
  const J = n => new V().setFromMatrixPosition(rig.boneInverses[idx(n)].clone().invert());
  const P = coat.geometry.attributes.position, SI = coat.geometry.attributes.skinIndex, SW = coat.geometry.attributes.skinWeight;
  const W = (...a) => { const w = []; let sum = 0; for (let i = 0; i < a.length; i += 2) { w.push([idx(a[i]), a[i + 1] ?? 1]); sum += a[i + 1] ?? 1; } for (const e of w) e[1] /= sum; return w; };
  // The weights of the skin nearest a point, kept to the joints that match `allow`.
  function skinW(point, allow, k = 10) {
    const best = [];
    for (let i = 0; i < P.count; i++) {
      const d = (P.getX(i) - point.x) ** 2 + (P.getY(i) - point.y) ** 2 + (P.getZ(i) - point.z) ** 2;
      if (best.length < k || d < best[best.length - 1][0]) { best.push([d, i]); best.sort((a, b) => a[0] - b[0]); if (best.length > k) best.pop(); }
    }
    const acc = new Map(); let sum = 0;
    for (const [d, i] of best) for (let q = 0; q < 4; q++) { const b = SI.getComponent(i, q), w = SW.getComponent(i, q) / (d + 1e-4); if (w > 0 && allow.test(names[b])) { acc.set(b, (acc.get(b) || 0) + w); sum += w; } }
    if (!sum) throw new Error('no skin weights near ' + point.toArray());
    return [...acc].map(([b, w]) => [b, w / sum]).filter(e => e[1] > 0.02);
  }
  // The box round the part of the coat carried by the joints matching `re`, in a slab at height y.
  function slice(re, y, dy = 0.015) {
    const s = { x0: 9, x1: -9, z0: 9, z1: -9, n: 0 }, on = names.map(n => re.test(n));
    for (let i = 0; i < P.count; i++) {
      if (Math.abs(P.getY(i) - y) > dy) continue;
      let w = 0; for (let q = 0; q < 4; q++) if (on[SI.getComponent(i, q)]) w += SW.getComponent(i, q);
      if (w < 0.5) continue;
      const x = P.getX(i), z = P.getZ(i); s.n++; s.x0 = Math.min(s.x0, x); s.x1 = Math.max(s.x1, x); s.z0 = Math.min(s.z0, z); s.z1 = Math.max(s.z1, z);
    }
    return s;
  }

  const parts = [], terms = [];
  // spec: { id, term, section, g (geometry), rest (geometry -> bind space), bind, kind }
  function add(spec) {
    spec.kind ??= 'bone';
    if (spec.term) terms.push({ id: spec.id, term: spec.term, section: spec.section, layer: 'bone', parent: null, view: 'surface', body: true });
    parts.push(spec); return spec;
  }
  const bake = new M().makeScale(1 / BAKE, 1 / BAKE, 1 / BAKE), MIRROR = new M().makeScale(-1, 1, 1);
  // A bone drawn from p to d (its own frame, left side) laid from P to D in the dog; `ref` is where the bone's
  // cranial face (+z) should look; girth thickens or thins it across; side -1 mirrors it for the right limb.
  function span(design, Pb, Db, { ref = v3(0, 0, 1), girth = 1, side = 1 } = {}) {
    const p = new V(...design.p), d = new V(...design.d); if (side < 0) { p.x = -p.x; d.x = -d.x; }
    const a = d.clone().sub(p), l = a.length(); a.normalize();
    const c = v3(0, 0, 1).addScaledVector(a, -a.z).normalize(), from = new M().makeBasis(a, c, new V().crossVectors(a, c));
    const A = Db.clone().sub(Pb), L = A.length(); A.normalize();
    const C = ref.clone().addScaledVector(A, -ref.dot(A)).normalize(), to = new M().makeBasis(A, C, new V().crossVectors(A, C));
    const s = L / l, m = new M().makeTranslation(Pb.x, Pb.y, Pb.z).multiply(to).multiply(new M().makeScale(s, s * girth, s * girth)).multiply(from.transpose()).multiply(new M().makeTranslation(-p.x, -p.y, -p.z));
    if (side < 0) m.multiply(MIRROR);
    return m;
  }
  const baked = m => m.clone().multiply(bake);

  // ================================================================================================ vertebral column
  const SEC_V = 'Vertebral column', SEC_R = 'Ribs and sternum', SEC_T = 'Thoracic limb', SEC_P = 'Pelvic limb';
  const headRest = rig.boneInverses[idx('head')].clone().invert();
  const magnum = v3(-0.82, -0.08, 0).applyMatrix4(headFit).applyMatrix4(headRest);          // foramen magnum of the skull, in bind space
  const occiput = v3(-0.905, 0.285, 0).applyMatrix4(headFit).applyMatrix4(headRest);
  const hipL = J('thighL'), hipR = J('thighR'), hip = v3((hipL.x - hipR.x) / 2, (hipL.y + hipR.y) / 2 + buildBody.LAYOUT.pelvis.socket[0], (hipL.z + hipR.z) / 2 + buildBody.LAYOUT.pelvis.socket[1]);   // the acetabulum, made symmetric
  const tail = [1, 2, 3, 4, 5, 6, 7, 8].map(i => J('tail0' + i));
  const path = pts => new THREE.CatmullRomCurve3(pts.map(p => v3(p[2] ?? 0, p[1], p[0])), false, 'centripetal');           // [z, y, x?]
  const LAY = buildBody.LAYOUT;
  const neckBase = LAY.t1, sacrumFront = LAY.sacrum[0], sacrumBack = LAY.sacrum[1];
  const regions = {
    cervical: path([[magnum.z - 0.004, magnum.y - 0.002], ...LAY.neck.map(([t, lift]) => [lerp(magnum.z, neckBase[0], t), lerp(magnum.y, neckBase[1], t) + lift]), neckBase]),
    thoracic: path([neckBase, ...LAY.thoracic]),
    lumbar: path([LAY.thoracic[LAY.thoracic.length - 1], ...LAY.lumbar, sacrumFront]),
    caudal: path([sacrumBack, [lerp(sacrumBack[0], tail[0].z, 0.55), lerp(sacrumBack[1], tail[0].y, 0.5) + 0.004, tail[0].x * 0.5], ...tail.map(t => [t.z, t.y + LAY.tailLift, t.x]), LAY.tailTip(tail[7])]),
  };
  const vertebraFrame = (pos, cranial, k, girth = 1) => {
    const t = cranial.clone().normalize(), n = v3(0, 1, 0).addScaledVector(t, -t.y).normalize(), x = new V().crossVectors(n, t);
    return new M().makeBasis(x, n, t).scale(v3(k * girth, k * girth, k)).setPosition(pos);
  };
  const column = [];                                  // { id, centre, weights, frame, len }, cranial to caudal
  function layVertebrae(curve, list, { gap = 0.07, girth = 1 } = {}) {
    const total = list.reduce((s, e) => s + e.len * (1 + gap), 0), L = curve.getLength(), k = L / total; let s = 0;
    for (const e of list) {
      const u = Math.min(1, (s + e.len * (1 + gap) * 0.5) * k / L), pos = curve.getPointAt(u), tan = curve.getTangentAt(u).multiplyScalar(-1);    // curves run cranial to caudal
      const frame = vertebraFrame(pos, tan, k, girth), w = e.w || skinW(pos.clone().add(v3(0, 0.03, 0)), AXIAL);
      column.push({ ...e, centre: pos, weights: w, frame, k });
      add({ id: e.id, term: e.term, section: SEC_V, g: e.g, rest: baked(frame), bind: { rot: w, p: pos, pw: w } });
      s += e.len * (1 + gap);
    }
    return k;
  }
  layVertebrae(regions.cervical, [
    { id: 'c1', term: 'Atlas (C1)', len: 15, g: geometry('atlas'), w: W('head', 0.6, 'neck02', 0.4) },
    { id: 'c2', term: 'Axis (C2)', len: 40, g: geometry('axis') },
    ...[3, 4, 5, 6, 7].map(i => ({ id: 'c' + i, term: `Cervical vertebra ${i} (C${i})`, len: lerp(30, 21, (i - 3) / 4), g: geometry('cervical', i) })),
  ], { gap: 0.04, girth: LAY.girth.cervical });
  layVertebrae(regions.thoracic, Array.from({ length: 13 }, (_, n) => ({ id: 't' + (n + 1), term: `Thoracic vertebra ${n + 1} (T${n + 1})` + (n === 10 ? ', anticlinal' : ''), len: lerp(17, 21, n / 12), g: geometry('thoracic', n + 1) })), { girth: LAY.girth.thoracic });
  layVertebrae(regions.lumbar, [25, 26.5, 28, 29, 29.5, 29, 24].map((len, n) => ({ id: 'l' + (n + 1), term: `Lumbar vertebra ${n + 1} (L${n + 1})`, len, g: geometry('lumbar', n + 1) })), { girth: LAY.girth.lumbar });
  // the sacrum is fixed between the hip bones, so it takes their binding (below)
  const pelvisRot = W('pelvis', LAY.pelvisFollow, 'spine01', 1 - LAY.pelvisFollow), pelvisPin = { rot: pelvisRot, p: v3(0, hip.y, hip.z), pw: W('pelvis') };
  {
    const a = v3(0, sacrumFront[1], sacrumFront[0]), b = v3(0, sacrumBack[1], sacrumBack[0]), mid = a.clone().lerp(b, 0.5), k = a.distanceTo(b) / 40;
    add({ id: 'sacrum', term: 'Sacrum (S1–S3)', section: SEC_V, g: geometry('sacrum'), rest: baked(vertebraFrame(mid, a.clone().sub(b), k)), bind: pelvisPin });
    column.push({ id: 'sacrum', centre: mid, weights: pelvisRot });
  }
  const NCD = 20;
  layVertebrae(regions.caudal, Array.from({ length: NCD }, (_, n) => { const i = n + 1; return { id: 'cd' + i, term: `Caudal vertebra ${i} (Cd${i})`, len: i < 6 ? lerp(15, 21, (i - 1) / 5) : lerp(21, 9, (i - 6) / (NCD - 6)), g: geometry('caudal', i, NCD) }; }), { gap: 0.05 });

  // ================================================================================================ ribs and sternum
  const T = n => column.find(c => c.id === 't' + n);
  const sternumLine = path(LAY.sternum), stL = sternumLine.getLength();
  const sternebrae = [];
  {
    const cuts = LAY.sternebrae; let u0 = 0;
    for (let i = 0; i < 8; i++) {
      const u1 = cuts[i], a = sternumLine.getPointAt(u0), b = sternumLine.getPointAt(u1), mid = a.clone().lerp(b, 0.5), len = a.distanceTo(b), r = lerp(0.0125, 0.0095, i / 7);
      const kind = i === 0 ? 'manubrium' : i === 7 ? 'xiphoid' : 'body', mm = 1 / 600, dl = Math.round(len / mm * (i === 0 ? 0.74 : i === 7 ? 0.62 : 0.96)), dr = +(r / mm).toFixed(1);
      const w = skinW(mid.clone().add(v3(0, -0.03, 0)), TRUNK);
      // design z = cranial; the manubrium is set back so its tip reaches the front of the span, the xiphoid forward
      const centre = i === 0 ? a.clone().lerp(b, 0.63) : i === 7 ? a.clone().lerp(b, 0.31) : mid;
      const frame = vertebraFrame(centre, a.clone().sub(b), mm); frame.multiply(new M().makeRotationZ(Math.PI));      // sternebrae lie belly-down: their keel is ventral
      add({ id: 'st' + (i + 1), term: i === 0 ? 'Manubrium of the sternum (sternebra 1)' : i === 7 ? 'Xiphoid process (sternebra 8)' : `Sternebra ${i + 1}`, section: SEC_R, g: geometry('sternebra', dl, dr, kind), rest: baked(frame), bind: { rot: w, p: mid, pw: w } });
      sternebrae.push({ a, b, mid, w }); u0 = u1;
    }
  }
  const U = 1 / UNIT, toModel = new M().makeScale(UNIT, UNIT, UNIT);
  const ribTube = (pts, size, up) => sweep(new THREE.CatmullRomCurve3(pts.map(p => p.clone().multiplyScalar(U)), false, 'centripetal'), { n: Math.max(10, pts.length * 7), m: 10, up, round: true, size: t => { const s = size(t); return [s[0] * U, s[1] * U]; } });
  const cartEnds = [];
  for (let i = 1; i <= 13; i++) {
    const R = LAY.rib(i), v = T(i), prev = i > 1 ? T(i - 1) : null;
    const zh = prev ? (v.centre.z + prev.centre.z) / 2 : v.centre.z + 0.017, yv = prev ? (v.centre.y + prev.centre.y) / 2 : v.centre.y;
    const head = v3(0.013, yv + 0.004, zh), end = v3(R.end[0], R.end[1], R.end[2]);
    const drop = yv - end.y, dz = end.z - zh;
    const pts = [head, v3(0.031, yv + 0.017, zh - 0.006), v3(Math.min(R.w, 0.062) * 0.98, yv + 0.004, zh - 0.012 + dz * 0.04),
      v3(lerp(Math.min(R.w, 0.07), R.w, 0.75), yv - drop * 0.24, zh + dz * 0.2 - R.bow * 0.7), v3(R.w, yv - drop * 0.52, zh + dz * 0.5 - R.bow), v3(lerp(R.w, end.x, 0.55), yv - drop * 0.8, zh + dz * 0.8 - R.bow * 0.6), end];
    const wide = i === 1 ? 0.0085 : 0.0072, g = ribTube(pts, t => [lerp(wide * 0.8, wide, Math.min(1, t * 4)) * (t > 0.9 ? lerp(1, 1.12, (t - 0.9) * 10) : 1), t < 0.07 ? 0.006 : lerp(0.0048, 0.0036, t)], [1, 0.25, 0]);
    const endW = skinW(end.clone().add(v3(0.035, -0.01, 0)), TRUNK);
    // costal cartilage: on to the sternum (ribs 1-9), to the cartilage in front (10-12), or a short free tip (13)
    let to, toW, knee;
    if (i <= 9) { const s = sternebrae[Math.min(i - 1, 7)], at = i === 1 ? s.a.clone().lerp(s.b, 0.45) : i === 9 ? sternebrae[7].a.clone().lerp(sternebrae[7].b, 0.12) : s.a; to = v3(0.011, at.y + 0.004, at.z); toW = s.w;
      knee = v3(end.x * 0.62, lerp(end.y, to.y, 0.72), lerp(end.z, to.z, i < 3 ? 0.5 : 0.3)); }
    else if (i <= 12) { const c = cartEnds[i - 2]; to = c.from.clone().lerp(c.knee, 0.55); toW = c.fromW; knee = end.clone().lerp(to, 0.5).add(v3(0, -0.004, -0.004)); }
    else { to = end.clone().add(v3(-0.012, -0.022, 0.016)); toW = endW; knee = end.clone().lerp(to, 0.5).add(v3(0.002, -0.002, 0)); }
    cartEnds.push({ from: end, knee, fromW: endW });
    const cg = ribTube([end, knee, to], t => [lerp(0.0066, i > 9 ? 0.0036 : 0.0052, t), lerp(0.0036, 0.003, t)], [1, 0.4, 0]);
    for (const s of [1, -1]) {
      const sx = p => v3(p.x * s, p.y, p.z), name = s > 0 ? 'Left' : 'Right', rest = s > 0 ? toModel : MIRROR.clone().multiply(toModel);
      const kindOfRib = i <= 9 ? 'sternal' : i < 13 ? 'asternal' : 'floating';
      add({ id: `rib${i}${s > 0 ? 'l' : 'r'}`, term: `${name} rib ${i} (${kindOfRib})`, section: SEC_R, g, rest, bind: { rot: v.weights, p: sx(head), pw: v.weights, d: sx(end), dw: endW } });
      add({ id: `cc${i}${s > 0 ? 'l' : 'r'}`, termId: `cc${s > 0 ? 'l' : 'r'}`, section: SEC_R, g: cg, rest, kind: 'cartilage', bind: { rot: v.weights, p: sx(end), pw: endW, d: sx(to), dw: toW } });
    }
  }
  for (const s of ['l', 'r']) terms.push({ id: 'cc' + s, term: `${s === 'l' ? 'Left' : 'Right'} costal cartilages (1–13)`, section: SEC_R, layer: 'bone', parent: null, view: 'surface', body: true });
  { const last = sternebrae[7], a = last.b, b = v3(0, LAY.xiphoidTip[1], LAY.xiphoidTip[0]), w = last.w;
    const g = ribTube([a.clone().add(v3(0, 0, 0.012)), a.clone().lerp(b, 0.5), b], t => [lerp(0.007, 0.0125, Math.sin(Math.min(1, t * 1.25) * Math.PI / 2)) * (t > 0.85 ? lerp(1, 0.6, (t - 0.85) / 0.15) : 1), 0.0022], [0, 1, 0]);
    add({ id: 'xiphoid-cartilage', term: 'Xiphoid cartilage', section: SEC_R, g, rest: toModel, kind: 'cartilage', bind: { rot: w, p: a, pw: w } }); }

  // ================================================================================================ limbs
  for (const s of [1, -1]) {
    const Sd = s > 0 ? 'L' : 'R', name = s > 0 ? 'Left' : 'Right', sd = s > 0 ? 'l' : 'r', lat = x => x * s;
    const limbBone = (id, term, section, g, design, Pb, Db, bind, opts = {}) => add({ id: id + sd, term: `${name} ${term}`, section, g, rest: baked(span(design, Pb, Db, { side: s, ...opts })), bind });
    const half = (a, b) => W(a + Sd, 0.5, b + Sd, 0.5), own = a => W(a + Sd);

    // ---------------------------------------------------------------------------------------------- thoracic limb
    {
      const F = LAY.fore, scapJ = J('scapula' + Sd), armJ = J('upperarm' + Sd), elbowJ = J('forearm' + Sd), C = J('hand' + Sd), pawJ = J('frontpaw' + Sd);
      const S = armJ.clone().add(v3(lat(F.shoulder[0]), F.shoulder[1], F.shoulder[2]));
      const top = scapJ.clone().add(v3(lat(F.scapTop[0]), F.scapTop[1], F.scapTop[2]));
      const e = slice(new RegExp(`^(upperarm|forearm|axila)${Sd}$`), elbowJ.y), E = v3((e.x0 + e.x1) / 2 + lat(F.elbowOut), elbowJ.y + F.elbowUp, lerp(e.z0, e.z1, F.elbowFwd));
      const sc = geometry('scapula'), hu = geometry('humerus'), ra = geometry('radius'), ul = geometry('ulna');
      limbBone('scapula', 'scapula', SEC_T, sc, { p: [0, 97, -4], d: sc.userData.d }, top, S, { rot: own('scapula'), p: S, pw: own('scapula') }, { girth: F.scapGirth });
      const wS = half('scapula', 'upperarm'), wE = half('upperarm', 'forearm'), wC = half('forearm', 'hand');
      limbBone('humerus', 'humerus', SEC_T, hu, hu.userData, S, E, { rot: own('upperarm'), p: S, pw: wS, d: E, dw: wE }, { girth: F.girth });
      limbBone('radius', 'radius', SEC_T, ra, ra.userData, E, C, { rot: own('forearm'), p: E, pw: wE, d: C, dw: wC }, { girth: F.girth });
      limbBone('ulna', 'ulna', SEC_T, ul, ul.userData, E, C, { rot: own('forearm'), p: E, pw: wE, d: C, dw: wC }, { girth: F.girth });
      // manus
      const pw = slice(new RegExp(`^(hand|frontpaw)${Sd}$`), 0.04, 0.02), px = (pw.x0 + pw.x1) / 2;
      const K = v3((px + C.x) / 2, F.mcp[0], C.z + F.mcp[1]), manus = span({ p: [0, 0, 0], d: [0, -100, 0] }, C, K, { side: s, girth: F.manusGirth });
      const hand = own('hand'), paw = own('frontpaw'), wK = half('hand', 'frontpaw');
      const carpals = [['radial', 'radial carpal bone (intermedioradial)'], ['ulnar', 'ulnar carpal bone'], ['accessory', 'accessory carpal bone'], ['c1', 'carpal bone I'], ['c2', 'carpal bone II'], ['c3', 'carpal bone III'], ['c4', 'carpal bone IV']];
      for (const [k, term] of carpals) add({ id: 'carpal-' + k + sd, term: `${name} ${term}`, section: SEC_T, g: geometry('carpal', k), rest: baked(manus), bind: { rot: hand, p: C, pw: hand } });
      digits({ s, sd, name, section: SEC_T, foot: 'meta' + 'carpal', K, manus, hand, paw, wK, D: F.digits, bases: [[-15, -19], [-9, -20], [-1.8, -20.5], [5.4, -20.5], [11.5, -20]], first: F.dewclaw, C });
    }
    // ---------------------------------------------------------------------------------------------- pelvic limb
    {
      const H = LAY.hind, A = v3(lat(hip.x), hip.y, hip.z), stifleJ = J('shin' + Sd), footJ = J('foot' + Sd);
      const hk = slice(new RegExp(`^(shin|foot)${Sd}$`), footJ.y), Tc = v3((hk.x0 + hk.x1) / 2, footJ.y, lerp(hk.z0, hk.z1, H.hockFwd));
      const k = LAY.pelvis.scale, mid = Math.round(hip.x / k - 4.6), converge = Math.round(mid + 4.6 - LAY.pelvis.sacral / k);
      const coxal = new M().makeTranslation(A.x, A.y, A.z).multiply(new M().makeRotationX(-LAY.pelvis.pitch)).multiply(new M().makeScale(k, k, k)).multiply(new M().makeTranslation(-4.6 * s, 0.4, 0));
      if (s < 0) coxal.multiply(MIRROR);
      for (const b of ['ilium', 'ischium', 'pubis']) add({ id: b + sd, term: `${name} ${b}`, section: SEC_P, g: geometry('coxal:' + b, mid, converge), rest: baked(coxal), bind: { rot: pelvisRot, p: A, pw: W('pelvis') } });
      const st = slice(new RegExp(`^(thigh|shin)${Sd}$`), stifleJ.y), Kn = v3((s > 0 ? st.x1 : st.x0) - lat(H.stifleIn), stifleJ.y + H.stifleUp, st.z1 - H.stifleBack);
      const fe = geometry('femur'), ti = geometry('tibia'), fi = geometry('fibula'), wKn = half('thigh', 'shin'), wT = half('shin', 'foot');
      const femur = span(fe.userData, A, Kn, { side: s, girth: H.girth });
      add({ id: 'femur' + sd, term: `${name} femur`, section: SEC_P, g: fe, rest: baked(femur), bind: { rot: own('thigh'), p: A, pw: W('pelvis'), d: Kn, dw: wKn } });
      const pat = new V(...fe.userData.patella); pat.x *= s; const patAt = pat.clone().applyMatrix4(femur);
      add({ id: 'patella' + sd, term: `${name} patella`, section: SEC_P, g: geometry('patella'), rest: baked(femur.clone().multiply(new M().makeTranslation(pat.x, pat.y, pat.z))), bind: { rot: wKn, p: patAt, pw: wKn } });
      limbBone('tibia', 'tibia', SEC_P, ti, ti.userData, Kn, Tc, { rot: own('shin'), p: Kn, pw: wKn, d: Tc, dw: wT }, { girth: H.girth });
      limbBone('fibula', 'fibula', SEC_P, fi, fi.userData, Kn, Tc, { rot: own('shin'), p: Kn, pw: wKn, d: Tc, dw: wT }, { girth: H.girth });
      const pw = slice(new RegExp(`^(foot|hindpaw)${Sd}$`), 0.04, 0.02), px = (pw.x0 + pw.x1) / 2;
      const K = v3((px + Tc.x) / 2, H.mtp[0], Tc.z + H.mtp[1]), pes = span({ p: [0, 0, 0], d: [0, -100, 0] }, Tc, K, { side: s, girth: H.pesGirth });
      const foot = own('foot'), paw = own('hindpaw'), wK = half('foot', 'hindpaw');
      const tarsals = [['calcaneus', 'calcaneus'], ['talus', 'talus'], ['central', 'central tarsal bone'], ['t1', 'tarsal bone I'], ['t2', 'tarsal bone II'], ['t3', 'tarsal bone III'], ['t4', 'tarsal bone IV']];
      for (const [k2, term] of tarsals) add({ id: 'tarsal-' + k2 + sd, term: `${name} ${term}`, section: SEC_P, g: geometry('tarsal', k2), rest: baked(pes), bind: { rot: foot, p: Tc, pw: wT } });
      digits({ s, sd, name, section: SEC_P, foot: 'meta' + 'tarsal', K, manus: pes, hand: foot, paw, wK, D: H.digits, bases: [null, [-5.6, -24.5], [-1.6, -25.5], [2.6, -25.5], [6.6, -25]], first: null, C: Tc });
    }
  }
  // Metacarpals / metatarsals and phalanges of one paw. Digits are numbered I (medial) to V.
  function digits({ s, sd, name, section, foot, K, manus, hand, paw, wK, D, bases, first, C }) {
    const mp = geometry('metapodial'), ph = geometry('phalanx'), un = geometry('ungual'), up = v3(0, 1, 0), fwd = v3(0, 0, 1);
    for (let n = 1; n < 5; n++) {
      const d = D[n === 1 || n === 4 ? 'outer' : 'inner'], sign = (n < 2.5 ? -1 : 1) * s, R = ROMAN[n];        // digits II, III medial of the paw's axis
      const at = (o, from) => from.clone().add(v3(sign * o[0], o[1], o[2]));
      const mcp = at(d.mcp, K), pip = at(d.pip, mcp), dip = at(d.dip, pip), tip = at(d.tip, dip);
      const base = v3(bases[n][0], bases[n][1], 0).applyMatrix4(manus);
      add({ id: `${foot}-${n + 1}${sd}`, term: `${name} ${foot} ${R}`, section, g: mp, rest: baked(span(mp.userData, base, mcp, { side: s, ref: fwd, girth: d.girth[0] })), bind: { rot: hand, p: base, pw: hand } });
      add({ id: `${foot}-p1-${n + 1}${sd}`, term: `${name} proximal phalanx, digit ${R}`, section, g: ph, rest: baked(span(ph.userData, mcp, pip, { side: s, ref: up, girth: d.girth[1] })), bind: { rot: hand, p: mcp, pw: hand, d: pip, dw: wK } });
      add({ id: `${foot}-p2-${n + 1}${sd}`, term: `${name} middle phalanx, digit ${R}`, section, g: ph, rest: baked(span(ph.userData, pip, dip, { side: s, ref: up, girth: d.girth[2] })), bind: { rot: paw, p: pip, pw: wK, d: dip, dw: paw } });
      add({ id: `${foot}-p3-${n + 1}${sd}`, term: `${name} distal phalanx (ungual), digit ${R}`, section, g: un, rest: baked(span(un.userData, dip, tip, { side: s, ref: up, girth: d.girth[3] })), bind: { rot: paw, p: dip, pw: paw } });
    }
    if (!first) return;
    // digit I, the dewclaw: a short metacarpal and two phalanges, carried by the hand
    const at = o => C.clone().add(v3(-s * o[0], o[1], o[2])), base = v3(bases[0][0], bases[0][1], -3).applyMatrix4(manus), a = at(first[0]), b = at(first[1]), c = at(first[2]);
    add({ id: `${foot}-1${sd}`, term: `${name} ${foot} I`, section, g: mp, rest: baked(span(mp.userData, base, a, { side: s, ref: fwd, girth: 1.7 })), bind: { rot: hand, p: C, pw: hand } });
    add({ id: `${foot}-p1-1${sd}`, term: `${name} proximal phalanx, digit I`, section, g: ph, rest: baked(span(ph.userData, a, b, { side: s, ref: fwd, girth: 1.1 })), bind: { rot: hand, p: C, pw: hand } });
    add({ id: `${foot}-p3-1${sd}`, term: `${name} distal phalanx (ungual), digit I`, section, g: un, rest: baked(span(un.userData, b, c, { side: s, ref: fwd, girth: 1.1 })), bind: { rot: hand, p: C, pw: hand } });
  }

  // ================================================================================================ posing
  // skin(i): the skinning matrix of rig joint i (its world matrix times its bind inverse) in the frame wanted.
  // Fills part.world for every part.
  const n = names.length, mats = Array.from({ length: n }, () => new M()), quats = Array.from({ length: n }, () => new Q()), scl = new V(), pos = new V();
  const q = new Q(), q2 = new Q(), a = new V(), b = new V(), u0 = new V(), u1 = new V(), m1 = new M(), m2 = new M();
  const carry = (point, weights, out) => { out.set(0, 0, 0); for (const [i, w] of weights) out.addScaledVector(a.copy(point).applyMatrix4(mats[i]), w); return out; };
  function pose(skin) {
    let size = 1;
    for (let i = 0; i < n; i++) { mats[i].copy(skin(i)); mats[i].decompose(pos, quats[i], scl); size = scl.x; }
    for (const part of parts) {
      const B = part.bind, first = quats[B.rot[0][0]];
      q.set(0, 0, 0, 0); for (const [i, w] of B.rot) { const k = quats[i].dot(first) < 0 ? -w : w; q.x += quats[i].x * k; q.y += quats[i].y * k; q.z += quats[i].z * k; q.w += quats[i].w * k; } q.normalize();
      const P1 = carry(B.p, B.pw, new V()); let stretch = 1;
      if (B.d) {
        const D1 = carry(B.d, B.dw, b);
        u0.copy(B.d).sub(B.p); const l0 = u0.length(); u0.normalize(); u1.copy(D1).sub(P1); const l1 = u1.length(); u1.normalize();
        q.premultiply(q2.setFromUnitVectors(a.copy(u0).applyQuaternion(q), u1)); stretch = l1 / (l0 * size);
      }
      part.world ??= new M();
      m1.makeRotationFromQuaternion(q).scale(scl.set(size, size, size)).setPosition(P1);
      if (B.d && Math.abs(stretch - 1) > 1e-4) {                                         // lengthen along the bone's own axis only
        const e = m2.identity().elements, k = stretch - 1; e[0] += k * u0.x * u0.x; e[1] = k * u0.y * u0.x; e[2] = k * u0.z * u0.x; e[4] = k * u0.x * u0.y; e[5] += k * u0.y * u0.y; e[6] = k * u0.z * u0.y; e[8] = k * u0.x * u0.z; e[9] = k * u0.y * u0.z; e[10] += k * u0.z * u0.z;
        m1.multiply(m2);
      }
      part.world.copy(m1).multiply(m2.makeTranslation(-B.p.x, -B.p.y, -B.p.z)).multiply(part.rest);
    }
  }
  return { parts, terms, pose, names, landmarks: { magnum, occiput, hip } };
}

// ---------------------------------------------------------------------------------------------------- the fit
// The numbers that place the skeleton in this model, in model units of the bind pose ([z, y] for points in the
// median plane). They were set by rendering the skeleton inside the coat from the side, front, top and rear,
// standing and through the trot and gallop, and by testing every bone against the skin (docs/world/lab-skeleton).
buildBody.LAYOUT = {
  girth: { cervical: 1.25, thoracic: 1.12, lumbar: 1.15 },   // vertebrae a little stouter than their length would give
  neck: [[0.3, 0.012], [0.68, -0.012]],                // the cervical curve between the skull and T1: [fraction along, lift]
  t1: [0.385, 0.928],                                  // cranial end of T1
  thoracic: [[0.25, 0.93], [0.1, 0.93], [-0.07, 0.935]],
  lumbar: [[-0.24, 0.938]],
  sacrum: [[-0.415, 0.918], [-0.495, 0.905]],
  pelvisFollow: 0.5,                                   // how much of the rig's pelvis swing the hip bones and sacrum take (the rest stays with the loins)
  tailLift: -0.01, tailTip: t => [t.z - 0.062, t.y - 0.004, t.x],
  sternum: [[0.455, 0.645], [0.40, 0.60], [0.32, 0.556], [0.24, 0.530], [0.16, 0.525], [0.10, 0.533]],
  sternebrae: [0.2, 0.33, 0.45, 0.57, 0.68, 0.78, 0.88, 1],   // where each sternebra ends, as a fraction of the sternum's length
  xiphoidTip: [0.045, 0.552],
  // rib i: w = greatest half width of the chest at that rib, end = [x, y, z] of its costochondral junction
  rib(i) {
    const w = [0.045, 0.062, 0.078, 0.094, 0.108, 0.121, 0.132, 0.14, 0.144, 0.142, 0.136, 0.128, 0.116][i - 1];
    const end = [[0.036, 0.675, 0.425], [0.052, 0.645, 0.385], [0.07, 0.622, 0.335], [0.082, 0.61, 0.28], [0.094, 0.606, 0.222], [0.108, 0.604, 0.162], [0.124, 0.606, 0.1], [0.131, 0.618, 0.04], [0.134, 0.638, -0.012],
      [0.132, 0.678, -0.06], [0.126, 0.72, -0.1], [0.118, 0.762, -0.132], [0.106, 0.81, -0.155]][i - 1];
    return { w, end, bow: [0, 0.004, 0.008, 0.012, 0.016, 0.02, 0.022, 0.024, 0.024, 0.022, 0.02, 0.016, 0.012][i - 1] };
  },
  fore: {
    shoulder: [0, 0, 0.013], scapTop: [-0.012, 0.005, -0.035], scapGirth: 1,
    elbowOut: 0, elbowUp: 0.004, elbowFwd: 0.42, girth: 1,
    mcp: [0.057, 0.037], manusGirth: 0.88,
    digits: {
      inner: { mcp: [0.0095, 0, 0], pip: [0.002, -0.02, 0.042], dip: [0, -0.012, 0.027], tip: [0, -0.016, 0.024], girth: [1.7, 1.15, 1.2, 1] },
      outer: { mcp: [0.027, -0.004, -0.014], pip: [0.006, -0.018, 0.036], dip: [0, -0.011, 0.022], tip: [0, -0.014, 0.02], girth: [1.6, 1.15, 1.2, 1] },
    },
    dewclaw: [[0.024, -0.05, 0.004], [0.027, -0.068, 0.012], [0.028, -0.084, 0.022]],
  },
  pelvis: { scale: 0.0025, pitch: 40 * Math.PI / 180, socket: [0.014, 0.03], sacral: 0.046 },   // socket: the acetabulum sits this far above and in front of the rig's hip pivot
  hind: {
    stifleIn: 0.052, stifleUp: 0, stifleBack: 0.076, hockFwd: 0.5, girth: 1,
    mtp: [0.053, 0.023], pesGirth: 1,
    digits: {
      inner: { mcp: [0.009, 0, 0], pip: [0.002, -0.02, 0.036], dip: [0, -0.012, 0.022], tip: [0, -0.016, 0.02], girth: [1, 1.15, 1.2, 1] },
      outer: { mcp: [0.024, -0.004, -0.012], pip: [0.003, -0.018, 0.032], dip: [0, -0.011, 0.02], tip: [0, -0.014, 0.018], girth: [0.95, 1.15, 1.2, 1] },
    },
  },
};
