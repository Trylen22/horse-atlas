// Wrecks: what a hard fall leaves behind and how it is shown again.
//  - reads the ragdoll's contact log as it happens (injuries.js grades it),
//  - marks the body and the ground (blood, abrasions, dust; a fractured limb
//    hangs at a wrong angle until the bill is closed),
//  - when he has come to rest, plays the wreck once in slow motion from the
//    recorder, holds on the worst impact, then shows the bill.
//
// X-ray hook: wrecks.onPeak = (A, injuries, {signal}) => Promise. It is awaited
// on the replay frame of the worst impact, with the recorded pose applied to A
// and injuries in the X-ray shape [{bone, kind, side}]. signal aborts when the
// player skips. Without it (or window.onWreckPeak) the frame freezes with a
// white flash for 0.7 s.
import * as T from 'three';
import { deck, inTrough } from './course.js';
import { settled } from './ragdoll.js';
import { assess, classify, rank, forXray } from './injuries.js';
import { price, keep } from './vetbill.js';

const SLOW = .3, LEAD = .6;   // replay speed; seconds shown before the first impact
const CHILD = { scap: 'hum', hum: 'rad', rad: 'can', can: 'pas', pas: 'hoof', fem: 'tib', tib: 'hcan', hcan: 'hpas', hpas: 'hhoof' };

function canvasTex(draw, w = 256, h = 256) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// Irregular stains drawn from overlapping discs. Colours stay in the range of
// real blood on turf and on a coat: dark, brownish at the edges as it dries.
const TEX = {};
function textures() {
  if (TEX.splat) return TEX;
  TEX.scuff = canvasTex((g,w,h) => {
    g.translate(w*.67,h*.5);
    g.strokeStyle = 'rgba(60,38,19,.87)'; g.lineWidth = 24; g.lineCap = 'round';
    g.beginPath(); g.ellipse(0,0,55,85,0,-2.14,2.14); g.stroke();
    for (let i=0;i<60;i++) {
      const y = (rnd()-.5)*160;
      g.fillStyle = 'rgba(109,74,37,.38)';
      g.fillRect(-rnd()*155,y,40+rnd()*75,2+rnd()*9);
    }
  });
  TEX.splat = canvasTex((g, w, h) => {
    g.translate(w / 2, h / 2);
    for (let i = 0; i < 26; i++) { const a = rnd() * 7, r = rnd() * 34;
      g.fillStyle = `rgba(${58 + rnd() * 26},${3 + rnd() * 5},${5 + rnd() * 4},.95)`;
      g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, 10 + rnd() * 22, 0, 7); g.fill(); }
    for (let i = 0; i < 46; i++) { const a = rnd() * 7, r = 50 + rnd() * 70, s = 1 + rnd() * 5;
      g.fillStyle = `rgba(${52 + rnd() * 26},4,6,${.7 + rnd() * .3})`;
      g.beginPath(); g.ellipse(Math.cos(a) * r, Math.sin(a) * r, s * 1.8, s, a, 0, 7); g.fill(); }
  });
  TEX.pool = canvasTex((g, w, h) => {
    g.translate(w / 2, h / 2);
    for (let i = 0; i < 40; i++) { const a = rnd() * 7, r = rnd() * 60;
      g.fillStyle = `rgba(${44 + rnd() * 18},${3 + rnd() * 4},${5 + rnd() * 4},.92)`;
      g.beginPath(); g.ellipse(Math.cos(a) * r, Math.sin(a) * r * .8, 30 + rnd() * 26, 24 + rnd() * 20, a, 0, 7); g.fill(); }
  });
  TEX.smear = canvasTex((g, w, h) => {
    for (let i = 0; i < 90; i++) { const y = h * (.3 + rnd() * .4), x = w * rnd() * .3;
      g.strokeStyle = `rgba(${60 + rnd() * 34},${6 + rnd() * 10},${6 + rnd() * 8},${.35 + rnd() * .5})`;
      g.lineWidth = 1 + rnd() * 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * (.4 + rnd() * .5), y + (rnd() - .5) * 20); g.stroke(); }
  });
  // Road rash: hair scraped off in parallel tracks, raw pink-red underneath.
  TEX.rash = canvasTex((g, w, h) => {
    g.fillStyle = 'rgba(150,66,58,.75)'; g.beginPath(); g.ellipse(w / 2, h / 2, w * .42, h * .3, 0, 0, 7); g.fill();
    for (let i = 0; i < 70; i++) { const y = h * (.24 + rnd() * .52), x = w * (.1 + rnd() * .3);
      g.strokeStyle = rnd() < .6 ? `rgba(${150 + rnd() * 40},${50 + rnd() * 30},${44 + rnd() * 20},.8)` : 'rgba(96,20,18,.75)';
      g.lineWidth = 1 + rnd() * 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * (.35 + rnd() * .3), y + (rnd() - .5) * 8); g.stroke(); }
  });
  return TEX;
}

// Dust: opacity follows the puff's own scale, so the recorder (which keeps
// transforms) replays the fade too.
const DUST = new T.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { tint: { value: new T.Color(0xb7a27c) } },
  vertexShader: `varying vec2 q; varying float o;
    void main(){ q=uv*2.-1.; float s=length(modelMatrix[0].xyz);
      o=s<.001?0.:.36*clamp(1.-(s-.5)/2.2,0.,1.);
      vec4 e=modelViewMatrix*vec4(0,0,0,1); e.xy+=position.xy*s; gl_Position=projectionMatrix*e; }`,
  fragmentShader: `uniform vec3 tint; varying vec2 q; varying float o;
    void main(){ float f=max(0.,1.-dot(q,q)); gl_FragColor=vec4(tint,o*f*f);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

export function createWrecks(o) {
  const { scene, region, rec, camera, controls, sound, bills, wall, night } = o;
  const api = { onPeak: null, onGrave: null, active: false, state: null, skip, begin, update, touchdown, landingDip, frameReplay, release, soft, slow, jolt, last: null };
  const ground = (x, z) => region ? region.height(x, z) : 0;
  let pools = null;

  function build() {
    if (pools) return pools;
    const tx = textures();
    const decal = (map, w, h) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map, transparent: true, depthWrite: false,
        roughness: .32, metalness: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
      m.visible = false; m.renderOrder = 2; m.name = 'wreck mark'; scene.add(m); return m;
    };
    pools = {
      ground: Array.from({ length: 22 }, (_, i) => decal(i % 3 ? tx.splat : tx.pool, 1, 1)),
      scuff: Array.from({ length: 24 }, () => decal(tx.scuff, 1, 1)),
      coat: Array.from({ length: 12 }, (_, i) => decal(i % 2 ? tx.rash : tx.smear, 1, 1)),
      wall: Array.from({ length: 6 }, () => decal(tx.smear, 1, 1)),
      drops: Array.from({ length: 28 }, () => { const m = new T.Mesh(new T.SphereGeometry(.011, 6, 4),
        new T.MeshStandardMaterial({ color: 0x5c0b0d, roughness: .25 })); m.visible = false; m.name = 'wreck drop'; scene.add(m); return m; }),
      dust: Array.from({ length: 18 }, () => { const m = new T.Mesh(new T.PlaneGeometry(1, 1), DUST);
        m.visible = false; m.frustumCulled = false; m.renderOrder = 6; m.name = 'wreck dust'; scene.add(m); return m; }),
      next: { ground: 0, scuff: 0, coat: 0, wall: 0, drops: 0, dust: 0 }, live: [],
    };
    return pools;
  }
  const take = kind => { const P = build(), list = P[kind], m = list[P.next[kind]++ % list.length]; P.live = P.live.filter(e => e.m !== m); return m; };

  // Level simulation frame -> world, for a rig tilted onto a slope.
  const _L = new T.Matrix4(), _v = new T.Vector3(), _n = new T.Vector3(), _q = new T.Quaternion(), Z = new T.Vector3(0, 0, 1);
  function world(A, p, out) {
    _L.makeRotationY(A.state.yaw).setPosition(A.group.position.x, 0, A.group.position.z).invert();
    return out.copy(p).applyMatrix4(_L).applyMatrix4(A.group.matrixWorld);
  }

  function markGround(x, z, size, kind = 'splat', grow = 0) {
    const m = take('ground');
    m.material.map = textures()[kind === 'pool' ? 'pool' : 'splat'];
    const y = ground(x, z), e = .25;
    _n.set(ground(x - e, z) - ground(x + e, z), 2 * e, ground(x, z - e) - ground(x, z + e)).normalize();
    m.position.set(x, y + .03, z);   // at the base of the grass blades
    m.quaternion.setFromUnitVectors(Z, _n).multiply(_q.setFromAxisAngle(Z, Math.random() * 6.3));
    m.scale.setScalar(grow ? size * .25 : size);
    m.material.opacity = 1; m.visible = true;
    pools.live.push({ m, t: 0, grow: grow ? size : 0, life: 240 });
  }
  // The skin point under a contact: among the vertices that follow this bone
  // most, the one furthest out along the contact direction and closest to the
  // line through the particle. (The collision spheres are not the coat.)
  let byBone = null;
  const _s = new T.Vector3(), _c = new T.Vector3(), _d = new T.Vector3();
  function skinPoint(A, bone, centre, dir, out) {
    const mesh = A.mesh, bones = mesh.skeleton.bones;
    if (!byBone || byBone.mesh !== mesh) {
      byBone = { mesh, lists: new Map() };
      const si = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight;
      for (let i = 0; i < si.count; i++) {
        let k = 0; for (let j = 1; j < 4; j++) if (sw.getComponent(i, j) > sw.getComponent(i, k)) k = j;
        const b = si.getComponent(i, k);
        if (!byBone.lists.has(b)) byBone.lists.set(b, []);
        byBone.lists.get(b).push(i);
      }
    }
    const list = byBone.lists.get(bones.indexOf(bone));
    if (!list) return null;
    const step = Math.max(1, Math.floor(list.length / 1500));
    let best = -Infinity;
    for (let k = 0; k < list.length; k += step) {
      mesh.getVertexPosition(list[k], _s).applyMatrix4(mesh.matrixWorld);
      _d.subVectors(_s, centre);
      const along = _d.dot(dir), across = _d.addScaledVector(dir, -along).length();
      const score = along - 2.5 * across;
      if (score > best) { best = score; out.copy(_s); }
    }
    return best > -Infinity ? out : null;
  }
  function markCoat(A, node, n, w, h, kind) {
    const bone = node.bone, m = take('coat');
    m.material.map = textures()[kind];
    world(A, _c.copy(node.p), _c);
    // outward, level frame -> world as in world()
    const out = _n.copy(n).negate().transformDirection(_L.premultiply(A.group.matrixWorld)).normalize();
    A.group.updateMatrixWorld(true);
    if (!skinPoint(A, bone, _c, out, _v)) _v.copy(_c).addScaledVector(out, node.r);
    _v.addScaledVector(out, .006);
    bone.add(m);
    bone.worldToLocal(m.position.copy(_v));
    bone.getWorldQuaternion(_q).invert();
    out.applyQuaternion(_q);
    m.quaternion.setFromUnitVectors(Z, out).multiply(new T.Quaternion().setFromAxisAngle(Z, Math.random() * 6.3));
    m.scale.set(w, h, 1); m.material.opacity = 1; m.visible = true;
    pools.live.push({ m, t: 0, life: 1e9, coat: true });
  }
  function markWall(A, hit, box) {
    const m = take('wall'), p = world(A, _v.copy(hit.p), new T.Vector3());
    const nx = hit.n.x, nz = hit.n.z, ax = Math.abs(nx) > Math.abs(nz);
    // on the face of the box the particle was pushed off
    if (ax) p.x = nx > 0 ? box[1] + .006 : box[0] - .006; else p.z = nz > 0 ? box[3] + .006 : box[2] - .006;
    m.position.copy(p);
    m.quaternion.setFromUnitVectors(Z, _n.set(ax ? Math.sign(nx) : 0, 0, ax ? 0 : Math.sign(nz)));
    m.rotateZ((Math.random() - .5) * .8);
    m.scale.set(.55, .32, 1); m.material.opacity = .9; m.visible = true;
    pools.live.push({ m, t: 0, life: 240 });
  }
  function spray(A, hit, count, speed) {
    const P = build(), base = world(A, _v.copy(hit.p), new T.Vector3());
    for (let i = 0; i < count; i++) {
      const m = take('drops');
      m.position.copy(base).add(new T.Vector3((Math.random() - .5) * .1, 0, (Math.random() - .5) * .1));
      const v = new T.Vector3(hit.n.x + (Math.random() - .5) * 1.4, Math.abs(hit.n.y) + .4 + Math.random() * .8, hit.n.z + (Math.random() - .5) * 1.4)
        .normalize().multiplyScalar(speed * (.4 + Math.random() * .7));
      m.scale.set(1, 1, 1 + Math.random() * 1.5);
      m.visible = true;
      P.live.push({ m, t: 0, v, drop: true, life: 3 });
    }
  }
  function dust(base, amount) {
    const P = build();
    for (let i = 0; i < Math.round(1 + amount * 3); i++) {
      const m = take('dust');
      m.position.set(base.x + (Math.random() - .5) * .6, ground(base.x, base.z) + .25 + Math.random() * .25, base.z + (Math.random() - .5) * .6);
      const start = .16 + .42*amount;
      m.scale.setScalar(start); m.visible = true;
      P.live.push({ m, t: 0, dust: true, start, size: .5 + amount * (1.3 + Math.random()), life: 1.6 + Math.random(),
        v: new T.Vector3((Math.random() - .5) * .8, .35, (Math.random() - .5) * .8) });
    }
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // The blow itself: time all but stops for a few frames, then the camera takes the shock.
  let stop = 1, shock = 0, shockAge = 9;
  function slow(rdt) { stop += rdt; return stop < .11 ? .12 : 1; }
  function jolt(rdt, camera) {
    shockAge += rdt;
    if (reduced.matches || shockAge > .7) return;
    const k = shock * Math.exp(-7 * shockAge), t = shockAge;
    camera.position.y += k * Math.sin(61 * t); camera.position.x += .7 * k * Math.sin(47 * t + 1); camera.position.z += .7 * k * Math.sin(53 * t + 2);
    camera.rotateZ(.16 * k * Math.sin(38 * t));
  }
  function blow(k) { if (k * .16 > shock * Math.exp(-7 * shockAge)) { shock = .16 * k; shockAge = 0; } }
  let dip = 0, age = 1;
  function kick(speed) {
    if (speed < 3 || reduced.matches || age < .23) return;
    dip = Math.min(.085, .035 + .012*(speed-3)); age = 0;
  }
  function landingDip(dt) {
    age += dt;
    if (age >= .32 || reduced.matches) return 0;
    const t = age/.32;
    return dip * (Math.sin(2*Math.PI*t) + .12*Math.sin(8*Math.PI*t)) * (1-t)**2;
  }
  function soft(p) {
    return !region || !(Number.isFinite(deck(p.x,p.z)) || inTrough(p.x,p.z) || region.wet(p.x,p.z) || region.inBridge(p.x,p.z) || region.onPier(p.x,p.z) ||
      (p.x>-14 && p.x<-4 && p.z>-35.6 && p.z<-25.6));
  }
  function scuff(A,p,k) {
    const m = take('scuff'), {x,z} = p, e = .16;
    _n.set(ground(x-e,z)-ground(x+e,z),2*e,ground(x,z-e)-ground(x,z+e)).normalize();
    m.position.set(x,ground(x,z)+.036,z);
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),_n);
    m.rotateY(A.state.yaw); m.rotateX(-Math.PI/2);
    m.scale.set(.26+k*.28,.23,1);
    m.visible = true; m.material.opacity = 1;
    pools.live.push({ m, t: 0, life: 14 });
  }
  function touchdown(A,f,p,impact) {
    // The arc rides on the chord between take-off and landing.
    const speed = impact ?? Math.max(.5, f.push + (f.launch-f.land)/f.air);
    const k = Math.min(1,speed/5);
    if (!f.landed) {
      f.landed = true;
      sound('land', .2+.72*k, 1.13-.25*k);
      if (speed >= 3) thud(k*.65);
      kick(speed);
    }
    if (soft(p)) { scuff(A,p,k); dust(p,k*.7); }
  }

  function tick(dt) {
    if (!pools) return;
    for (const e of pools.live) {
      e.t += dt;
      if (e.drop) {
        e.v.y -= 9.81 * dt; e.m.position.addScaledVector(e.v, dt);
        const y = ground(e.m.position.x, e.m.position.z);
        if (e.m.position.y < y + .01) { e.m.visible = false; e.done = true;
          if (Math.random() < .45) markGround(e.m.position.x, e.m.position.z, .12 + Math.random() * .14); }
      } else if (e.dust) {
        e.m.position.addScaledVector(e.v, dt);
        const k = Math.min(1, e.t / e.life);
        e.m.scale.setScalar(k >= 1 ? 0.0001 : e.start + (e.size + .5) * (1 - (1 - k) ** 2) + 2.2 * Math.max(0, k - .7) / .3);
        if (k >= 1) { e.m.visible = false; e.done = true; }
      } else {
        if (e.grow) e.m.scale.setScalar(e.grow * (.25 + .75 * Math.min(1, e.t / 25)));
        if (e.t > e.life) { e.m.material.opacity = Math.max(0, 1 - (e.t - e.life) / 60); if (!e.m.material.opacity) { e.m.visible = false; e.done = true; } }
      }
    }
    pools.live = pools.live.filter(e => !e.done);
  }
  // Coat marks come off when he is back on his feet and the bill is paid
  // (the X-ray and the bill should see them; the ride after shouldn't).
  function cleanCoat() {
    if (!pools) return;
    for (const e of pools.live) if (e.coat) { e.m.visible = false; e.done = true; e.m.parent !== scene && scene.attach(e.m); }
    pools.live = pools.live.filter(e => !e.done);
  }

  /* reading the fall as it happens */
  function begin(A, impact, contacts) {
    const d = A.state.crash;
    if (!d) return;
    const box = impact.hit, cx = (box[0] + box[1]) / 2, cz = (box[2] + box[3]) / 2;
    const mill = region && Math.abs(cx) < 45 && Math.abs(cz + 560) < 45;
    const w = box[1] - box[0], dd = box[3] - box[2];
    const millPart = !mill ? '' : Math.max(w, dd) > 15 ? 'Bridge railing, two sections' : w > 9 ? 'Brick wall, mill house, repointing' : 'Wheel house siding';
    cleanCoat();
    api.state = { phase: d.fall && d.violence ? 'down' : 'stumble', A, d, contacts, seen: 0, worst: -1, peakFid: -1, startFid: impact.fid0 ?? rec.REC.fid,
      mill, millPart, jump: !!box[5], night: night(), impact: impact.speed, deform: '', injuries: [], t: 0, snap: 0,
      fall: box.drop || 0, trough: !!(box.drop && o.trough?.(cx, cz)) };
    api.active = api.state.phase === 'down';
    if (api.active) {
      d.hold = true; rec.REC.hold = true; sound('grunt', .8, .82);
      const k = .45 + .55 * d.violence;
      if (!reduced.matches && d.violence > .25) stop = 0;
      blow(k); sound('thud_b', k, .58); sound('land', k, .62);
    }
    else sound('grunt', .35, 1.1);
  }

  // Body on ground or wall: two recorded thuds alternated, pitch and level by impact.
  let thudN = 0;
  function thud(k, rate) { sound(++thudN % 2 ? 'thud_a' : 'thud_b', .35 + .65 * k, (rate ?? .9) + Math.random() * .15); }
  function follow(s) {
    const { A, d } = s;
    for (; s.seen < d.hits.length; s.seen++) {
      const hit = d.hits[s.seen], i = classify(hit);
      if (hit.dv > 3.5 && s.phase === 'down') {
        if (performance.now() - s.snap > 70) { thud(Math.min(1, hit.dv / 9)); s.snap = performance.now(); }
      }
      if (hit.ground && s.phase === 'down') {
        const p = world(A, hit.p, _v), k = Math.min(1,hit.dv/9);
        kick(hit.dv);
        if (hit.dv > 3.5 && /^(body|chest|hips|loin|up|side|opposite)$/.test(hit.name)) blow(.7 * k);
        if (soft(p)) {
          if (hit.dv > 3.5) dust(p,k);
          if (/hoof[LR]$/.test(hit.name)) scuff(A,p,k);
        }
      }
      if (!i) continue;
      const r = rank(i);
      if (r * 100 + i.score > s.worst) { s.worst = r * 100 + i.score; s.peakFid = rec.REC.fid + 1; s.peakT = hit.t; s.focus = hit.node; s.point = hit.p; }
      if (s.phase !== 'down') continue;
      if (r >= 3 && i.kind !== 'luxation') sound('crack', Math.min(1, .55 + .1 * r), .92 + Math.random() * .16);
      const key = i.bone + i.kind;
      if (s[key]) continue;
      s[key] = true;
      // What a vet would actually find on the ground and the coat.
      // Facial fractures bleed from the nose (epistaxis): spray, a stain where the head lands, a streak at the nostrils.
      if (/^(nose|head)$/.test(i.part) && r >= 2) { spray(A, hit, 10, 2.2); markGround(hit.p.x, hit.p.z, .75); markCoat(A, d.byName.nose, hit.n, .11, .2, 'smear'); }
      // A hard fracture or a skid on a limb takes the hair and skin over it.
      if (r >= 3 && /[LR]$/.test(i.part) && i.kind !== 'open fracture') markCoat(A, hit.node, hit.n, .15, .11, 'rash');
      if (i.kind === 'open fracture') { spray(A, hit, 14, 3.2); markCoat(A, hit.node, hit.n, .09, .2, 'smear'); s.pool = hit.node; }
      // Hair and blood on a wall; fence rails and posts are too thin to carry a mark.
      if (!hit.ground && hit.box && hit.dv > 6 && (hit.box[4] ?? Infinity) === Infinity && !hit.box.perimeter && !hit.box.tree &&
          Math.min(hit.box[1] - hit.box[0], hit.box[3] - hit.box[2]) > .5) markWall(A, hit, hit.box);
    }
    // Half a ton sliding: it tears up the ground in front of it.
    if (s.phase === 'down' && (s.dig = (s.dig || 0) + s.step) > .035) {
      s.dig = 0;
      for (const name of ['chest', 'hips', 'body']) {
        const n = d.byName[name], vx = (n.p.x - n.old.x) * 120, vz = (n.p.z - n.old.z) * 120, v = Math.hypot(vx, vz);
        if (n.p.y < n.r + (n.fl || 0) + .06 && v > 1.4) { const p = world(A, n.p, _v); o.plough?.(p, vx, vz, Math.min(1, v / 8)); }
      }
    }
    // Slides: hair scraped off where he skidded on his side.
    for (const n of d.nodes) if (n.scrape > 1.1 && !n.rashed && n.r > .07 && s.phase === 'down') {
      n.rashed = true; markCoat(A, n, new T.Vector3(0, 1, 0), n.r > .3 ? .3 : .12, n.r > .3 ? .2 : .08, 'rash');
      if (n.r > .3) markGround(n.p.x, n.p.z, .3);
    }
    s.injuries = assess(d.hits);
    // A fracture or luxation shows: the segment below it hangs off-line.
    const bad = s.injuries.filter(i => rank(i) >= 3 && /[LR]$/.test(i.part) && CHILD[i.part.slice(0, -1)]);
    const key = bad.map(i => i.part + i.kind).join();
    if (key !== s.deform) {
      s.deform = key;
      d.deform = bad.map(i => {
        const child = s.A.B[CHILD[i.part.slice(0, -1)] + i.part.slice(-1)];
        const a = i.kind === 'luxation' ? .55 : i.kind === 'fracture' ? .42 : .62;
        const q = new T.Quaternion().setFromEuler(new T.Euler(a * (i.side === 'left' ? -1 : 1), .25, i.kind === 'luxation' ? .3 : -.2));
        return { bone: child, q };
      });
      if (!d.deform.length) d.deform = null;
    }
  }

  /* the replay */
  let skin = null, flash = null, abort = null;
  function overlay(on) {
    if (!skin) {
      skin = document.createElement('div'); skin.id = 'wreckReplay'; skin.hidden = true;
      skin.innerHTML = '<p><b>Replay</b>Tap or Space to skip</p>';
      flash = document.createElement('div'); flash.id = 'wreckFlash';
      document.body.append(skin, flash);
    }
    skin.hidden = !on;
  }
  function startReplay(s) {
    const { REC, BENCH, recGo } = rec, F = REC.frames;
    if (!F.length || REC.pos >= 0) return toBill(s);
    // Kept frames have variable durations. Use the recorder clock for both
    // the run-up and the move into the impact, including fractional frames.
    const times = s.times = [0];
    for (let i = 1; i < F.length; i++) times.push(times[i-1] + F[i].dt);
    const start = F.findIndex(f => f.id >= s.startFid);
    const i0 = times.findIndex(t => t >= (times[start] ?? 0) - LEAD);
    if (i0 < 0 || i0 >= F.length - 2) return toBill(s);
    s.peakAt = times[F.findIndex(f => f.id >= s.peakFid)] ?? times[i0];
    s.phase = 'replay'; s.peaked = s.peakFid < 0;
    s.speed = BENCH.speed; s.paused = BENCH.paused;
    s.orbit = camera.position.clone().sub(controls.target);
    s.aim = controls.target.clone().sub(rec.camFoc);
    const yaw = s.d.yaw0, side = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    if (side.dot(s.orbit) < 0) side.negate();
    // Choose the open side once. Bias away from the struck face, including
    // at building corners, so the shot never flips sides during playback.
    const at = s.point.clone();
    at.y = ground(at.x, at.z) + Math.max(.45, at.y);
    let best = -1;
    for (const sign of [1, -1]) {
      const dir = side.clone().multiplyScalar(sign).addScaledVector(s.d.normal, .65).normalize();
      dir.y = .26;
      const room = clearance(s, at, dir, 7);
      if (room > best) { best = room; s.dir = dir; }
    }
    s.velocity = new T.Vector3();
    BENCH.speed = SLOW; BENCH.paused = false;
    recGo(i0);
    overlay(true);
  }

  // Distance along a rising sightline to the first wall or ridge.
  function clearance(s, p, v, length) {
    for (const b of s.contacts) {
      if (b[5]?.down != null) continue;
      const x0 = (b[0]-p.x)/(v.x || 1e-8), x1 = (b[1]-p.x)/(v.x || 1e-8);
      const z0 = (b[2]-p.z)/(v.z || 1e-8), z1 = (b[3]-p.z)/(v.z || 1e-8);
      const near = Math.max(0, Math.min(x0,x1), Math.min(z0,z1));
      if (near >= length || near > Math.min(Math.max(x0,x1), Math.max(z0,z1))) continue;
      const top = (b[4] ?? Infinity) + ground(p.x+near*v.x, p.z+near*v.z);
      if (p.y + near*v.y < top + .08) length = Math.max(0, near - .24);
    }
    for (let t = .16; t <= length; t += .16)
      if (p.y + t*v.y < ground(p.x+t*v.x, p.z+t*v.z) + .18) return t - .16;
    return length;
  }

  // Exact critically damped spring for a step of real (not replay) time.
  function damp(p, v, goal, dt, rate) {
    const decay = Math.exp(-rate * dt);
    p.sub(goal);
    v.addScaledVector(p, rate);
    p.addScaledVector(v, dt).multiplyScalar(decay);
    v.multiplyScalar(decay).addScaledVector(p, -rate);
    p.add(goal);
  }
  const aim = new T.Vector3(), detail = new T.Vector3(), view = new T.Vector3(), up = new T.Vector3(0,1,0);
  function frameReplay(dt) {
    const s = api.state, { REC } = rec;
    if (REC.pos < 0 || !s || !['replay','peak'].includes(s.phase)) return false;
    if (s.phase === 'replay') {
      const t = s.times[REC.pos] + REC.acc - s.peakAt;
      // Slow through the blow, then back up to full speed for the slide.
      rec.BENCH.speed = T.MathUtils.lerp(SLOW, 1, T.MathUtils.smoothstep(t - (s.peakFid < 0 ? LEAD : 0), .55, 1.3));
      const k = T.MathUtils.smoothstep(t, -.49, -.035) * (1 - T.MathUtils.smoothstep(t, .02, .62));
      aim.setFromMatrixPosition(s.A.B.body.matrixWorld);
      const n = s.focus;
      detail.set(0,0,0);
      if (n.offset) detail.copy(n.offset);
      detail.applyMatrix4(n.bone.matrixWorld);
      aim.lerp(detail, .87*k);
      aim.y = Math.max(aim.y, ground(aim.x,aim.z)+.36);
      if (!s.target) s.target = aim.clone();
      damp(s.target, s.velocity, aim, dt, 26);
      const wide = 6.5 * Math.max(1, .89/camera.aspect);
      const radius = T.MathUtils.lerp(wide, 3.75, k);
      view.copy(s.dir).applyAxisAngle(up, .42*(T.MathUtils.smoothstep(t,-.65,.62)-.5));
      view.y = .27 - .065*k;
      // A contact right on a top edge can put the smoothed aim inside
      // timber. Rise over it instead of collapsing to a zero-length orbit.
      let limit = clearance(s, s.target, view, radius);
      if (limit < 1.6) {
        const floor = ground(s.target.x, s.target.z);
        for (const b of s.contacts) {
          if (!Number.isFinite(b[4]) || b[5]?.down != null) continue;
          if (s.target.x < b[0]-1.9 || s.target.x > b[1]+1.9 || s.target.z < b[2]-1.9 || s.target.z > b[3]+1.9) continue;
          s.target.y = Math.max(s.target.y, floor+b[4]+.12);
        }
        limit = clearance(s, s.target, view, radius);
      }
      // Lengthen gently as a corner clears, but never lag through a wall.
      s.distance = Math.min(limit, T.MathUtils.lerp(s.distance ?? limit, radius, 1-Math.exp(-10*dt)));
      s.eye = (s.eye ?? new T.Vector3()).copy(s.target).addScaledVector(view, s.distance);
    }
    controls.target.copy(s.target);
    camera.position.copy(s.eye);
    camera.lookAt(s.target);
    if (!s.peaked && REC.frames[REC.pos].id >= s.peakFid) { s.peaked = true; peak(s); }
    return true;
  }
  async function peak(s) {
    const { BENCH } = rec;
    BENCH.paused = true; s.phase = 'peak';
    thud(1, .8);   // the crack plays on the X-ray's flash (onBreak), or here when there is no X-ray
    const injuries = forXray(s.injuries);
    abort = new AbortController();
    const hook = api.onPeak || window.onWreckPeak;
    try {
      if (hook) await hook(s.A, injuries, { signal: abort.signal });
      else { sound('crack', 1, .95); await freeze(abort.signal); }
    } catch (e) { console.error(e); }
    if (api.state !== s || s.phase !== 'peak') return;
    BENCH.paused = false; s.phase = 'replay';
  }
  function freeze(signal) {
    flash.classList.remove('on'); void flash.offsetWidth; flash.classList.add('on');
    return new Promise(r => { const t = setTimeout(r, 700); signal.addEventListener('abort', () => { clearTimeout(t); r(); }); });
  }
  function endReplay(s) {
    const { REC, BENCH, recGo } = rec;
    abort?.abort(); abort = null;
    if (REC.pos >= 0) recGo(REC.frames.length - 1);
    BENCH.speed = s.speed; BENCH.paused = s.paused;
    controls.target.copy(rec.camFoc).add(s.aim);
    camera.position.copy(controls.target).add(s.orbit); controls.update();
    overlay(false);
    // anything airborne that the live frame doesn't own any more
    const owned = new Set(pools.live.map(e => e.m));
    for (const m of [...pools.dust, ...pools.drops]) if (!owned.has(m)) m.visible = false;
  }
  function skip() {
    const s = api.state;
    if (!s || (s.phase !== 'replay' && s.phase !== 'peak')) return false;
    endReplay(s); toBill(s);
    return true;
  }
  async function toBill(s) {
    s.phase = 'bill';
    if (s.pool) markGround(s.pool.p.x, s.pool.p.z, .9, 'pool', true);
    const b = price({ injuries: s.injuries, night: s.night, mill: s.mill, millPart: s.millPart, jump: s.jump, impact: s.impact, fall: s.fall, trough: s.trough });
    const kept = keep(b);
    wall?.update(kept.bills);
    api.last = { bill: b, injuries: forXray(s.injuries) };
    await bills.show(b);
    if (api.state === s) release();
    if (b.grave) await api.onGrave?.();   // the next horse; see index.html
  }
  function release() {
    const s = api.state;
    if (!s) return;
    if (s.phase === 'replay' || s.phase === 'peak') endReplay(s);
    s.d.hold = false; s.d.deform = null; rec.REC.hold = false;
    s.phase = 'up'; api.active = false;
    sound('snort', .6, .9);
    s.up = 0;
  }

  addEventListener('keydown', e => {
    if (e.code === 'Space' && skip()) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  addEventListener('pointerdown', e => { if (skip()) { e.preventDefault(); e.stopPropagation(); } }, true);

  function update(A, rdt) {
    if (o.light) DUST.uniforms.tint.value.set(0xb7a27c).multiply(o.light());
    tick(rdt * (rec.REC.pos >= 0 ? 0 : 1));
    const s = api.state;
    // At a canter or faster the recording keeps going through scenery
    // streaming in and out, so a wreck has its run-up to replay.
    if (!api.active) rec.REC.hold = A.state.v > 5 || !!A.state.flight || !!A.state.fall;
    if (!s) return;
    const { REC } = rec;
    if (s.phase === 'down' || s.phase === 'stumble') {
      if (A.state.crash !== s.d) { api.state = null; api.active = false; return; }
      s.step = rdt; follow(s);
      if (s.phase === 'down' && settled(s.d)) {
        // Small knocks get up on their own. A real fall with a finding gets the replay and the bill.
        if (s.d.violence > .2 && s.injuries.length) startReplay(s);
        else release();
      }
    } else if (s.phase === 'replay') {
      if (REC.pos < 0) { endReplay(s); toBill(s); return; }
      // Hold exactly the pose that frameReplay hands to the X-ray.
      if (!s.peaked && REC.frames[REC.pos].id >= s.peakFid) REC.acc = 0;
    } else if (s.phase === 'up') {
      s.up += rdt;
      if (!A.state.crash || s.up > 8) { cleanCoat(); api.state = null; }
    }
  }
  build();
  return api;
}
