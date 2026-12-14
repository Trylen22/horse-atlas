// Dale's course: what the logging crew built on their lunch breaks, just
// outside the north fence. Geometry and walkable decks are in course.js; this
// builds the meshes (same flat-shaded instanced parts as the landmarks) and
// registers the side walls as solids tagged with their deck heights.
import * as T from 'three';
import { builder } from './scenery.js';
import { solid, ground } from './valley.js';
import { decks, pieces, trough, sign } from './course.js';

const { atan, cos, sin, PI, hypot } = Math;
const hay = [0xd79f3e, 0xcf9a3c, 0xdcaa4a, 0xc89236], string = 0x735026;
const bark = [0x5f4330, 0x6b4a32, 0x553b2a, 0x70503a], cut = 0xc89a68;
const board = [0xa47a51, 0x9c7550, 0xb08458, 0x93704b], grey = 0x7d8a8c, rust = 0x8a5a3a;
const post = 0x6f4a32, iron = 0x383b38;

export function parkour(scene, random) {
  const r = random(1118), site = new T.Group();
  site.name = "Dale's course";
  scene.add(site);
  const { box, part, finish } = builder(site);
  const pick = list => list[Math.floor(r() * list.length)];
  const by = Object.fromEntries(decks.map(d => [d.name, d]));
  const g = (x, z) => ground(x, z);

  // A log lying along x or z (axis 'x' | 'z'), radius rad.
  function log(x, y, z, len, rad, axis, tint = pick(bark)) {
    if (axis === 'x') part('disc', x, y, z, rad, len, rad, tint, PI / 2);
    else part('disc', x, y, z, rad, len, rad, tint, 0, 0, PI / 2);
  }
  // A board on a ramp deck: its top surface is the deck line.
  function ramp(d, across, w, tint, thick = .08) {
    const len = d.axis === 'x' ? d.x1 - d.x0 : d.z1 - d.z0, rise = d.b - d.a, a = atan(rise / len);
    const cx = (d.x0 + d.x1) / 2, cz = (d.z0 + d.z1) / 2, cy = (d.a + d.b) / 2 - thick / 2 / cos(a);
    if (d.axis === 'x') box(cx, cy, across, len / cos(a), thick, w, tint, a);
    else box(across, cy, cz, w, thick, len / cos(a), tint, 0, 0, -a);
  }
  // Boards across a flat deck, top at its height.
  function planks(d, along = 'x', gap = .03) {
    const w = .24;
    if (along === 'x') for (let z = d.z0 + w / 2; z < d.z1; z += w + gap) box((d.x0 + d.x1) / 2, d.a - .04, z, d.x1 - d.x0 + .1, .08, w, pick(board));
    else for (let x = d.x0 + w / 2; x < d.x1; x += w + gap) box(x, d.a - .04, (d.z0 + d.z1) / 2, w, .08, d.z1 - d.z0 + .1, pick(board));
  }

  /* 1. Square-bale staircase, seven steps rising west to the round bales. */
  {
    const d = by.stairs;
    for (let i = 0; i < 7; i++) {
      const x = d.x1 - .5 - i, topY = d.b + (d.a - d.b) * ((i + .5) / 7) + .05, base = g(x, -50) - .15;
      const n = i + 2, h = (topY - base) / n;
      for (let k = 0; k < n; k++) for (let j = 0; j < 3; j++) {
        const z = d.z0 + .5 + j, jx = (r() - .5) * .06, y = base + h * (k + .5);
        box(x + jx, y, z + (r() - .5) * .04, .98, h - .015, .96, pick(hay), 0, (r() - .5) * .05);
        for (const s of [-.28, .28]) box(x + jx, y, z + s, 1, h * .99, .03, string);
      }
    }
  }
  /* 2. Round bales, two high, planked over. */
  {
    const d = by.stack, base = g(-17.75, -50) - .1;
    for (let layer = 0; layer < 2; layer++) for (const x of [-15.8, -17.75, -19.7]) for (let j = 0; j < 4; j++) {
      const z = d.z0 + .65 + j * 1.24, y = base + .78 + layer * 1.46;
      part('disc', x + (r() - .5) * .08, y, z, .78, 1.2, .78, 0xd49a46, 0, (r() - .5) * .06, PI / 2);
      for (const s of [-.6, .6]) part('disc', x, y, z + s, .785, .03, .785, 0x896440, 0, 0, PI / 2);
    }
    planks(d, 'x');
    for (const x of [d.x0 + .2, d.x1 - .2]) box(x, d.a - .12, (d.z0 + d.z1) / 2, .2, .1, d.z1 - d.z0, post);
  }
  /* 3. One scaffold board up to the first crib, on a sawhorse. */
  {
    const d = by.plank, c = (d.z0 + d.z1) / 2;
    ramp(d, c, d.z1 - d.z0, board[0]);
    for (let x = d.x0 + .4; x < d.x1; x += .55) box(x, d.a + (d.b - d.a) * (x - d.x0) / (d.x1 - d.x0) + .015, c, .05, .03, d.z1 - d.z0 - .1, board[3]);
    const mx = (d.x0 + d.x1) / 2, h = (d.a + d.b) / 2 - .1, b0 = g(mx, c);
    for (const s of [-1, 1]) for (const e of [-1, 1]) box(mx + e * .5, (h + b0) / 2, c + s * .45, .12, h - b0, .12, post, -e * .1, 0, s * .12);
    // and under it, the pile they pulled the logs from
    for (let k = 0; k < 4; k++) for (let j = 0; j < 4 - k; j++) log(mx, b0 + .22 + k * .38, c - .68 + j * .45 + k * .22, d.x1 - d.x0 - .4, .21, 'x');
  }
  /* 4. Log cribs, and the beam between them. */
  for (const name of ['towerA', 'towerB']) {
    const d = by[name], cx = (d.x0 + d.x1) / 2, cz = (d.z0 + d.z1) / 2, w = d.x1 - d.x0, base = g(cx, cz) - .25;
    const n = Math.round((d.a - base - .1) / .34);
    for (let k = 0; k < n; k++) {
      const y = base + .17 + k * (d.a - .1 - base) / n, along = k % 2 ? 'x' : 'z';
      for (const s of [-1, 1]) {
        if (along === 'x') log(cx, y, cz + s * (w / 2 - .2), w + .5, .19, 'x');
        else log(cx + s * (w / 2 - .2), y, cz, w + .5, .19, 'z');
      }
      // fill, so the crib reads solid from the side it's solid
      if (k % 3 === 1) box(cx, y, cz, w - .7, .3, w - .7, 0x3e2c20);
    }
    planks(d, 'z');
  }
  {
    const d = by.beam, c = (d.z0 + d.z1) / 2, mx = (d.x0 + d.x1) / 2, b0 = g(mx, c);
    box(mx, d.a - .16, c, d.x1 - d.x0 + .6, .32, d.z1 - d.z0, 0x8d6a46);
    for (let x = d.x0 + .3; x < d.x1; x += 1.1) box(x, d.a - .005, c, .5, .012, .02, 0x5a4532, 0, (r() - .5) * .4);   // saw marks
    // trestle: two crossed legs at each third, a log pile under the middle
    for (const x of [d.x0 + 2.4, d.x1 - 2.4]) for (const s of [-1, 1]) {
      const h = d.a - .32 - b0, lean = .28;
      box(x, b0 + h / 2, c, .16, h / cos(lean), .16, post, 0, 0, s * lean);
    }
    for (let k = 0; k < 3; k++) for (let j = 0; j < 4 - k; j++) log(mx, b0 + .25 + k * .4, c - .66 + j * .44 + k * .22, 6.2, .22, 'x');
  }
  /* 5. Board up to the shed roof, with cleats. */
  {
    const d = by.board, c = (d.z0 + d.z1) / 2;
    ramp(d, c, d.z1 - d.z0, board[2]);
    for (let x = d.x0 + .3; x < d.x1; x += .4) box(x, d.a + (d.b - d.a) * (x - d.x0) / (d.x1 - d.x0) + .02, c, .06, .04, d.z1 - d.z0 - .1, board[3]);
  }
  /* 6. Two pole sheds; the second roof climbs west to the crow's nest. */
  function shed(d) {
    const cx = (d.x0 + d.x1) / 2, cz = (d.z0 + d.z1) / 2, base = g(cx, cz) - .2, w = d.x1 - d.x0, dz = d.z1 - d.z0;
    const roofAt = x => d.a + (d.b - d.a) * (x - d.x0) / w - .25;
    // plank walls (vertical boards), four sides
    for (let x = d.x0 + .12; x < d.x1; x += .26) for (const s of [-1, 1]) {
      const h = roofAt(x) - base;
      box(x, base + h / 2, cz + s * (dz / 2 - .06), .25, h, .1, r() < .5 ? 0x7a5236 : 0x6c4830);
    }
    for (let z = d.z0 + .12; z < d.z1; z += .26) for (const x of [d.x0 + .06, d.x1 - .06]) {
      const h = roofAt(x) - base;
      box(x, base + h / 2, z, .1, h, .25, r() < .5 ? 0x7a5236 : 0x6c4830);
    }
    for (const x of [d.x0 + .1, d.x1 - .1]) for (const z of [d.z0 + .1, d.z1 - .1]) {
      const h = roofAt(x) - base + .1;
      box(x, base + h / 2, z, .22, h, .22, post);
    }
    // corrugated tin, a few sheets rusted, top at the deck line
    const a = atan((d.b - d.a) / w);
    for (let z = d.z0 - .2; z < d.z1 + .2; z += .9) {
      const tint = r() < .3 ? rust : grey;
      if (d.a === d.b) box(cx, d.a - .04, z + .45, w + .5, .08, .88, tint);
      else box(cx, (d.a + d.b) / 2 - .04, z + .45, (w + .5) / cos(a), .08, .88, tint, a);
      for (let k = 0; k < 6; k++) {
        const zz = z + .1 + k * .14;
        if (d.a === d.b) box(cx, d.a + .005, zz, w + .5, .02, .03, 0x6a7577);
        else box(cx, (d.a + d.b) / 2 + .005, zz, (w + .5) / cos(a), .02, .03, 0x6a7577, a);
      }
    }
    // a door nobody uses
    box(cx, base + 1.2, d.z1 + .02, 1.6, 2.2, .06, 0x5a3c28);
    box(cx + .55, base + 1.2, d.z1 + .07, .06, .16, .06, iron);
  }
  shed(by.roof1); shed(by.roof2);
  /* 7. The crow's nest: a plank-clad tower, open on top. */
  {
    const d = by.nest, cx = (d.x0 + d.x1) / 2, cz = (d.z0 + d.z1) / 2, base = g(cx, cz) - .2, w = d.x1 - d.x0;
    for (let k = 0; base + k * .3 < d.a - .2; k++) {
      const y = base + .15 + k * .3, h = Math.min(.29, d.a - .2 - y + .15);
      box(cx, y, d.z0 + .05, w, h, .1, k % 4 ? 0x7a5236 : 0x6c4830);
      box(cx, y, d.z1 - .05, w, h, .1, k % 3 ? 0x7a5236 : 0x6c4830);
      box(d.x0 + .05, y, cz, .1, h, w, k % 5 ? 0x7a5236 : 0x6c4830);
    }
    for (const x of [d.x0, d.x1]) for (const z of [d.z0, d.z1]) box(x, (base + d.a + .9) / 2, z, .26, d.a + .9 - base, .26, post);
    planks(d, 'x');
    // Dale's spare hard hat, on a corner post
    part('sphere', d.x0, d.a + .9, d.z1, .17, .13, .19, 0xf2c230);
    box(d.x0, d.a + .92, d.z1, .4, .02, .42, 0xf2c230);
  }
  /* 8. The ski jump: plank deck down to the lip, on bents. */
  {
    for (const d of [by.ski, by.kicker]) {
      const cx = (d.x0 + d.x1) / 2;
      ramp(d, cx, d.x1 - d.x0, board[1]);
      const len = d.z1 - d.z0;
      for (let z = d.z0 + .2; z < d.z1; z += .32) box(cx, d.a + (d.b - d.a) * (z - d.z0) / len + .004, z, d.x1 - d.x0 - .08, .012, .03, 0x7d5d3d);
      for (const x of [d.x0 + .04, d.x1 - .04]) {
        const a = atan((d.b - d.a) / len);
        box(x, (d.a + d.b) / 2 + .1, (d.z0 + d.z1) / 2, .08, .2, len / cos(a), post, 0, 0, -a);
      }
    }
    const s = by.ski, k = by.kicker;
    for (const z of [-46.6, -44.2, -41.8, -40.3]) {
      const d = z < s.z1 ? s : k, top = d.a + (d.b - d.a) * (z - d.z0) / (d.z1 - d.z0) - .1, b0 = g(-56.8, z) - .2;
      for (const x of [s.x0 + .2, s.x1 - .2]) box(x, (top + b0) / 2, z, .2, top - b0, .2, post);
      for (const e of [-1, 1]) {
        const h = top - b0 - .6, len = hypot(h, 2.6);
        box(-56.8, b0 + .3 + h / 2, z, len, .12, .1, board[3], e * atan(h / 2.6));
      }
    }
  }
  /* 9. The water trough, where the canter lands. */
  {
    const t = trough, cx = (t.x0 + t.x1) / 2, cz = (t.z0 + t.z1) / 2, base = g(cx, cz);
    box(cx, base + t.top / 2, cz, t.x1 - t.x0, t.top, t.z1 - t.z0, 0x59625d);
    box(cx, base + t.top - .08, cz, t.x1 - t.x0 - .1, .02, t.z1 - t.z0 - .1, 0x60999b);
    for (const z of [t.z0, t.z1]) box(cx, base + t.top + .01, z, t.x1 - t.x0 + .05, .05, .06, 0x99a39d);
    for (const x of [t.x0, t.x1]) box(x, base + t.top + .01, cz, .06, .05, t.z1 - t.z0 + .05, 0x99a39d);
  }
  /* 10. The sign. */
  {
    const { x, z, yaw } = sign, b0 = g(x, z);
    for (const s of [-1, 1]) box(x + s * .8 * cos(yaw), b0 + .75, z - s * .8 * sin(yaw), .12, 1.5, .12, post, 0, yaw);
  }
  finish(true);
  site.add(signBoard());

  // Side walls: each deck piece, tagged with its lowest and highest top.
  for (const p of pieces()) {
    solid(site, (p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2, p.x1 - p.x0, p.z1 - p.z0);
    tag(p);
  }
  {
    const t = trough;
    solid(site, (t.x0 + t.x1) / 2, (t.z0 + t.z1) / 2, t.x1 - t.x0, t.z1 - t.z0, t.top);
    solid(site, sign.x, sign.z, .5, .5);
  }
  function tag(p) { site.userData.contacts.at(-1)[1].course = { lo: p.lo, hi: p.hi, deck: p.deck }; }
  return site;
}

// Plywood, spray paint.
function signBoard() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 288;
  const x = c.getContext('2d');
  x.fillStyle = '#d9c9a3'; x.fillRect(0, 0, 512, 288);
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(120,90,50,${.04 + Math.random() * .06})`; x.fillRect(0, Math.random() * 288, 512, 1 + Math.random() * 3); }
  x.fillStyle = '#1d1b19'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = 'bold 64px Impact, "Arial Narrow", sans-serif';
  x.fillText("DALE'S COURSE.", 256, 100);
  x.fillStyle = '#9e1c14';
  x.fillText('NOT INSPECTED.', 256, 190);
  x.globalAlpha = .5; x.fillRect(388, 214, 3, 26); x.fillRect(150, 140, 2, 18);   // drips
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
  const m = new T.Mesh(new T.BoxGeometry(1.9, 1.07, .04), [
    ...Array(4).fill(new T.MeshLambertMaterial({ color: 0xb59a6a })),
    new T.MeshLambertMaterial({ map: tex }), new T.MeshLambertMaterial({ color: 0xb59a6a })]);
  const { x: sx, z: sz, yaw } = sign;
  m.position.set(sx, ground(sx, sz) + 1.05, sz);
  m.rotation.y = yaw;
  m.castShadow = true; m.receiveShadow = true;
  m.name = 'course sign';
  return m;
}
