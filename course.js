// Dale's course: the logging crew's lunch-break parkour, just outside the
// north fence, west of the storm gap. Geometry only (no three.js), so the
// walkable height (valley.js), the scenery's keep-clear test and the meshes
// (parkour.js) read the same numbers. Metres, farm frame, north is -Z.
//
// A deck is an axis-aligned rectangle whose top is linear along one axis:
// height a at the low end of that axis (x0 or z0) and b at the high end.
// Heights are absolute (the ground here runs 0.1 to 1.0).
const D = (name, x0, x1, z0, z1, a, b = a, axis = 'x') => ({ name, x0, x1, z0, z1, a, b, axis });
export const decks = [
  D('stairs', -15, -8, -51.5, -48.5, 3.6, .45),        // square bales, seven steps
  D('stack', -20.5, -15, -52.5, -47.5, 3.6),            // round bales, planked over
  D('plank', -25.5, -20.5, -50.6, -49.4, 5.2, 3.6),    // one scaffold board, rising west
  D('towerA', -29, -25.5, -51.75, -48.25, 5.2),         // log crib
  D('beam', -37, -29, -50.4, -49.6, 5.2),               // 80 cm wide, no rails
  D('towerB', -40.5, -37, -51.75, -48.25, 5.2),
  D('board', -43, -40.5, -50.75, -49.25, 6.4, 5.2),    // to the first shed roof
  D('roof1', -48, -43, -53, -47, 6.4),
  D('roof2', -54.8, -49.8, -53, -47, 8.6, 6.4),         // lean-to, climbing west; 1.8 m gap before it
  D('nest', -58.8, -54.8, -52, -48, 8.6),               // the crow's nest
  D('ski', -58.3, -55.3, -48, -41.5, 8.6, 5.0, 'z'),   // down toward the farm...
  D('kicker', -58.3, -55.3, -41.5, -40, 5.0, 5.6, 'z'), // ...and up again at the lip
];
// The water trough below the ski jump. Solid, .62 m rim; it does not help.
export const trough = { x0: -57.35, x1: -56.25, z0: -33.5, z1: -30.3, top: .62 };
export const sign = { x: -6.2, z: -46.6, yaw: .72 };   // faces the storm gap

// Course footprint plus the run-out and landing zone, for the scenery's keep-clear.
const B = { x0: -62, x1: -4, z0: -56, z1: -26 };
export function keepClear(x, z) {
  return x > B.x0 && x < B.x1 && z > B.z0 && z < B.z1 || x > -64 && x < -50 && z > -44 && z < -16;
}
export function near(x, z, m = 0) {
  return x > B.x0 - m && x < B.x1 + m && z > B.z0 - m && z < B.z1 + m;
}

export function top(d, x, z) {
  const u = d.axis === 'x' ? (x - d.x0) / (d.x1 - d.x0) : (z - d.z0) / (d.z1 - d.z0);
  return d.a + (d.b - d.a) * Math.min(1, Math.max(0, u));
}
// Highest deck surface over a point, or -Infinity off the course.
export function deck(x, z) {
  if (x < B.x0 || x > B.x1 || z < B.z0 || z > B.z1) return -Infinity;
  let y = -Infinity;
  for (const d of decks) if (x >= d.x0 && x <= d.x1 && z >= d.z0 && z <= d.z1) {
    const h = top(d, x, z);
    if (h > y) y = h;
  }
  return y;
}

// Collision footprints: every deck sliced into pieces at most 1 m long along
// its slope, each tagged with its lowest and highest top. A piece is a wall
// only to a horse standing more than STEP below its lowest edge, so he can ride
// up a ramp from its foot, along a beam, and off any edge; from the ground the
// sides are solid.
export const STEP = .45;
export function pieces() {
  const out = [];
  for (const d of decks) {
    const len = d.axis === 'x' ? d.x1 - d.x0 : d.z1 - d.z0, n = d.a === d.b ? 1 : Math.ceil(len - 1e-6);
    for (let i = 0; i < n; i++) {
      const u0 = i / n, u1 = (i + 1) / n;
      const [x0, x1, z0, z1] = d.axis === 'x' ?
        [d.x0 + len * u0, d.x0 + len * u1, d.z0, d.z1] : [d.x0, d.x1, d.z0 + len * u0, d.z0 + len * u1];
      const ha = d.a + (d.b - d.a) * u0, hb = d.a + (d.b - d.a) * u1;
      out.push({ x0, x1, z0, z1, lo: Math.min(ha, hb), hi: Math.max(ha, hb), deck: d });
    }
  }
  return out;
}
// A course box blocks a horse whose feet are at height y, standing at x, z,
// when its lowest edge is more than a step above both him and the surface
// just outside the face he would come in by. So the stairs, the plank and
// the next deck along open up as he rides on, and from the ground the sides
// are solid. Boxes without a course tag always block.
export function blocks(box, y, x, z) {
  const c = box.course;
  if (!c) return true;
  if (c.lo <= y + STEP) return false;
  if (x === undefined) return true;
  const cx = Math.min(box[1], Math.max(box[0], x)), cz = Math.min(box[3], Math.max(box[2], z));
  if (cx === x && cz === z) return false;   // already over it
  const dx = x - cx, dz = z - cz, k = .15 / Math.hypot(dx, dz);
  const h = deck(cx + dx * k, cz + dz * k);
  return c.lo > Math.max(y, h) + STEP;
}
