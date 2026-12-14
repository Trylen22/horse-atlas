// Bones modelled as distance fields. A bone is a handful of simple solids (tapered rods, ellipsoids, plates cut
// from an outline) blended into each other the way bone flares into its ends, with grooves, fossae and foramina
// cut out of them, and the surface is then meshed. This is the modelling kit behind the Lab's body skeleton
// (canine/bones.js): the shapes are ours, written from anatomy, not taken from a scan or a downloaded model.
//
// A field is { f(x, y, z) -> signed distance (negative inside), b: [x0, y0, z0, x1, y1, z1] }.
import * as THREE from 'three';

const { min, max, abs, sqrt } = Math;
const grow = (b, r) => [b[0] - r, b[1] - r, b[2] - r, b[3] + r, b[4] + r, b[5] + r];
const join = (a, b) => [min(a[0], b[0]), min(a[1], b[1]), min(a[2], b[2]), max(a[3], b[3]), max(a[4], b[4]), max(a[5], b[5])];

// A rod from a to b whose radius runs from ra to rb, with round ends.
export function rod(a, b, ra, rb = ra) {
  const ax = a[0], ay = a[1], az = a[2], bx = b[0] - ax, by = b[1] - ay, bz = b[2] - az, l2 = bx * bx + by * by + bz * bz || 1e-9, dr = rb - ra;
  return {
    f(x, y, z) {
      const px = x - ax, py = y - ay, pz = z - az; let h = (px * bx + py * by + pz * bz) / l2; h = h < 0 ? 0 : h > 1 ? 1 : h;
      const dx = px - bx * h, dy = py - by * h, dz = pz - bz * h; return sqrt(dx * dx + dy * dy + dz * dz) - (ra + dr * h);
    },
    b: grow([min(ax, b[0]), min(ay, b[1]), min(az, b[2]), max(ax, b[0]), max(ay, b[1]), max(az, b[2])], max(ra, rb)),
  };
}
// Rods end to end through a list of points, radii one per point. Three or more points are joined by a smooth curve
// (so a shaft bows instead of kinking), each span cut into `fine` rods.
export function chain(points, radii, k = 0, fine = 3) {
  let P = points, R = points.map((_, i) => radii[i] ?? radii);
  if (points.length > 2 && fine > 1) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal'), n = points.length - 1;
    P = []; const R2 = [];
    for (let i = 0; i <= n * fine; i++) { const u = i / fine, s = Math.min(n - 1, Math.floor(u)), t = u - s, q = curve.getPoint(u / n), e = t * t * (3 - 2 * t); P.push([q.x, q.y, q.z]); R2.push(R[s] + (R[s + 1] - R[s]) * e); }
    R = R2;
  }
  const parts = []; for (let i = 0; i + 1 < P.length; i++) parts.push(rod(P[i], P[i + 1], R[i], R[i + 1]));
  return union(k, ...parts);
}
export function ball(c, r) { return rod(c, c, r); }
// An ellipsoid (the distance is approximate away from the surface, which is all the mesher needs).
export function ell(c, r) {
  const cx = c[0], cy = c[1], cz = c[2], rx = r[0], ry = r[1], rz = r[2], m = min(rx, ry, rz);
  return {
    f(x, y, z) {
      const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz, k0 = sqrt(px * px + py * py + pz * pz);
      if (k0 < 1e-6) return -m;
      const qx = px / rx, qy = py / ry, qz = pz / rz, k1 = sqrt(qx * qx + qy * qy + qz * qz);
      return k0 < 1 ? (k0 - 1) * m : k0 * (k0 - 1) / k1;
    },
    b: [cx - rx, cy - ry, cz - rz, cx + rx, cy + ry, cz + rz],
  };
}
// A box with rounded edges: half sizes h, corner radius r (taken inside the half sizes).
export function box(c, h, r = 0) {
  const cx = c[0], cy = c[1], cz = c[2], hx = h[0] - r, hy = h[1] - r, hz = h[2] - r;
  return {
    f(x, y, z) {
      const qx = abs(x - cx) - hx, qy = abs(y - cy) - hy, qz = abs(z - cz) - hz, ox = max(qx, 0), oy = max(qy, 0), oz = max(qz, 0);
      return sqrt(ox * ox + oy * oy + oz * oz) + min(max(qx, qy, qz), 0) - r;
    },
    b: [cx - h[0], cy - h[1], cz - h[2], cx + h[0], cy + h[1], cz + h[2]],
  };
}
// A plate cut from an outline. The outline is a polygon [[u, v], ...] in the plane named by `plane`
// ('yz': u = z, v = y; 'xy': u = x, v = y; 'xz': u = x, v = z) centred on `at` along the third axis, half
// thickness `h` (a number, or a function of u, v for a blade that thins toward its edge), edges rounded by `r`.
export function plate(poly, h, { plane = 'yz', at = 0, r = 0 } = {}) {
  const n = poly.length, hf = typeof h === 'function' ? h : null, hmax = hf ? (h.max ?? 4) : h;
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity; for (const [u, v] of poly) { u0 = min(u0, u); u1 = max(u1, u); v0 = min(v0, v); v1 = max(v1, v); }
  const d2 = (u, v) => {                                                          // signed distance to the polygon
    let d = Infinity, s = 1;
    for (let i = 0, j = n - 1; i < n; j = i, i++) {
      const ex = poly[j][0] - poly[i][0], ey = poly[j][1] - poly[i][1], wx = u - poly[i][0], wy = v - poly[i][1];
      let t = (wx * ex + wy * ey) / (ex * ex + ey * ey || 1e-9); t = t < 0 ? 0 : t > 1 ? 1 : t;
      const bx = wx - ex * t, by = wy - ey * t; d = min(d, bx * bx + by * by);
      const c1 = v >= poly[i][1], c2 = v < poly[j][1], c3 = ex * wy > ey * wx;
      if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
    }
    return s * sqrt(d);
  };
  const f = (u, v, w) => {
    const a = d2(u, v) + r, c = abs(w - at) - (hf ? hf(u, v) : h) + r, ox = max(a, 0), oy = max(c, 0);
    return min(max(a, c), 0) + sqrt(ox * ox + oy * oy) - r;
  };
  if (plane === 'yz') return { f: (x, y, z) => f(z, y, x), b: [at - hmax, v0, u0, at + hmax, v1, u1] };
  if (plane === 'xy') return { f: (x, y, z) => f(x, y, z), b: [u0, v0, at - hmax, u1, v1, at + hmax] };
  return { f: (x, y, z) => f(x, z, y), b: [u0, at - hmax, v0, u1, at + hmax, v1] };
}

// ---------------------------------------------------------------------------------------------------- combining
const smin = (a, b, k) => { if (k <= 0) return min(a, b); const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
// Solids joined, blended over a distance k where they meet (0: a sharp join). A solid whose bounds are further from
// the point than the answer so far cannot change it and is not evaluated.
export function union(k, ...fields) {
  fields = fields.filter(Boolean);
  if (fields.length === 1) return fields[0];
  const n = fields.length, F = fields.map(f => f.f), Bs = fields.map(f => f.b);
  return {
    f(x, y, z) {
      let d = Infinity;
      for (let i = 0; i < n; i++) {
        const b = Bs[i], dx = x < b[0] ? b[0] - x : x > b[3] ? x - b[3] : 0, dy = y < b[1] ? b[1] - y : y > b[4] ? y - b[4] : 0, dz = z < b[2] ? b[2] - z : z > b[5] ? z - b[5] : 0;
        if (dx || dy || dz) { const t = d + k; if (t <= 0 || dx * dx + dy * dy + dz * dz >= t * t) continue; }
        const v = F[i](x, y, z); d = d === Infinity ? v : smin(d, v, k);
      }
      return d;
    },
    b: grow(Bs.reduce(join), k * 0.25),
  };
}
// a with b cut out of it.
export function cut(k, a, ...bs) {
  const g = bs.length === 1 ? bs[0] : union(0, ...bs), af = a.f, gf = g.f;
  return { f: (x, y, z) => { const d = af(x, y, z); return d > k + 1e-9 ? d : -smin(-d, gf(x, y, z), k); }, b: a.b };
}
// What a and b share.
export function both(k, a, b) { return { f: (x, y, z) => -smin(-a.f(x, y, z), -b.f(x, y, z), k), b: [max(a.b[0], b.b[0]), max(a.b[1], b.b[1]), max(a.b[2], b.b[2]), min(a.b[3], b.b[3]), min(a.b[4], b.b[4]), min(a.b[5], b.b[5])] }; }
// The same on the other side of the median plane as well (x -> |x|).
export function paired(field) { const b = field.b, w = max(abs(b[0]), abs(b[3])); return { f: (x, y, z) => field.f(abs(x), y, z), b: [-w, b[1], b[2], w, b[4], b[5]] }; }
// A field moved, turned or scaled by a matrix (Matrix4, or a function that builds one).
export function place(field, m) {
  const inv = m.clone().invert().elements, sx = new THREE.Vector3().setFromMatrixColumn(m, 0).length(), sy = new THREE.Vector3().setFromMatrixColumn(m, 1).length(), sz = new THREE.Vector3().setFromMatrixColumn(m, 2).length(), s = min(sx, sy, sz);
  const box = new THREE.Box3(new THREE.Vector3(field.b[0], field.b[1], field.b[2]), new THREE.Vector3(field.b[3], field.b[4], field.b[5])).applyMatrix4(m);
  return {
    f: (x, y, z) => s * field.f(inv[0] * x + inv[4] * y + inv[8] * z + inv[12], inv[1] * x + inv[5] * y + inv[9] * z + inv[13], inv[2] * x + inv[6] * y + inv[10] * z + inv[14]),
    b: [box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z],
  };
}
const _e = new THREE.Euler(), _q = new THREE.Quaternion();
// Shorthand for place(): turn about a point (radians, XYZ order), scale about it, then move.
export function xf({ at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1], move = [0, 0, 0] } = {}) {
  const s = typeof scale === 'number' ? [scale, scale, scale] : scale;
  return new THREE.Matrix4().makeTranslation(at[0] + move[0], at[1] + move[1], at[2] + move[2])
    .multiply(new THREE.Matrix4().makeRotationFromQuaternion(_q.setFromEuler(_e.set(turn[0], turn[1], turn[2]))))
    .multiply(new THREE.Matrix4().makeScale(s[0], s[1], s[2])).multiply(new THREE.Matrix4().makeTranslation(-at[0], -at[1], -at[2]));
}
// A field looked up through a bend: fn(x, y, z, out) writes where to sample. `pad` widens the bounds for it.
export function warp(field, fn, pad = 0) { const o = [0, 0, 0]; return { f: (x, y, z) => { fn(x, y, z, o); return field.f(o[0], o[1], o[2]); }, b: grow(field.b, pad) }; }

// ---------------------------------------------------------------------------------------------------- meshing
// The surface of a field as an indexed, smooth-shaded mesh (surface nets: one vertex in each grid cell the surface
// passes through, placed among its edge crossings; normals from the field's gradient).
//   cell: grid spacing, or [cx, cy, cz] (finer across a thin plate); scale: multiply positions when done.
export function mesh(field, { cell = 1, scale = 1 } = {}) {
  const c = typeof cell === 'number' ? [cell, cell, cell] : cell, b = field.b, f = field.f;
  const x0 = b[0] - c[0] * 1.5, y0 = b[1] - c[1] * 1.5, z0 = b[2] - c[2] * 1.5;
  const nx = Math.ceil((b[3] - b[0]) / c[0]) + 4, ny = Math.ceil((b[4] - b[1]) / c[1]) + 4, nz = Math.ceil((b[5] - b[2]) / c[2]) + 4;
  const val = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k);
  // Blocks of the grid far from the surface are filled without sampling every point.
  const B = 4, reach = sqrt(c[0] * c[0] + c[1] * c[1] + c[2] * c[2]) * B * 0.95;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const i1 = min(nx, i + B), j1 = min(ny, j + B), k1 = min(nz, k + B);
    const d = f(x0 + (i + i1 - 1) * 0.5 * c[0], y0 + (j + j1 - 1) * 0.5 * c[1], z0 + (k + k1 - 1) * 0.5 * c[2]);
    if (abs(d) > reach) { for (let kk = k; kk < k1; kk++) for (let jj = j; jj < j1; jj++) val.fill(d, at(i, jj, kk), at(i1, jj, kk)); continue; }
    for (let kk = k; kk < k1; kk++) for (let jj = j; jj < j1; jj++) for (let ii = i; ii < i1; ii++) val[at(ii, jj, kk)] = f(x0 + ii * c[0], y0 + jj * c[1], z0 + kk * c[2]);
  }
  const cellVert = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1), cat = (i, j, k) => i + (nx - 1) * (j + (ny - 1) * k);
  const P = [], I = [], corner = new Float32Array(8);
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let q = 0; q < 8; q++) { const v = val[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; corner[q] = v; if (v < 0) mask |= 1 << q; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, e] of EDGES) {
      if (((mask >> a) & 1) === ((mask >> e) & 1)) continue;
      const t = corner[a] / (corner[a] - corner[e]);
      sx += (a & 1) + ((e & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((e >> 1) & 1) - ((a >> 1) & 1)) * t; sz += (a >> 2) + ((e >> 2) - (a >> 2)) * t; n++;
    }
    cellVert[cat(i, j, k)] = P.length / 3;
    P.push(x0 + (i + sx / n) * c[0], y0 + (j + sy / n) * c[1], z0 + (k + sz / n) * c[2]);
  }
  const quad = (a, e, g, h, turn) => { if (turn) I.push(a, g, e, a, h, g); else I.push(a, e, g, a, g, h); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v = val[at(i, j, k)] < 0;
    if (v !== (val[at(i + 1, j, k)] < 0)) quad(cellVert[cat(i, j - 1, k - 1)], cellVert[cat(i, j, k - 1)], cellVert[cat(i, j, k)], cellVert[cat(i, j - 1, k)], !v);
    if (v !== (val[at(i, j + 1, k)] < 0)) quad(cellVert[cat(i - 1, j, k - 1)], cellVert[cat(i - 1, j, k)], cellVert[cat(i, j, k)], cellVert[cat(i, j, k - 1)], !v);
    if (v !== (val[at(i, j, k + 1)] < 0)) quad(cellVert[cat(i - 1, j - 1, k)], cellVert[cat(i, j - 1, k)], cellVert[cat(i, j, k)], cellVert[cat(i - 1, j, k)], !v);
  }
  const count = P.length / 3, pos = new Float32Array(P), nor = new Float32Array(P.length), e = min(c[0], c[1], c[2]) * 0.5;
  for (let i = 0; i < count; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    let gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e);
    const l = sqrt(gx * gx + gy * gy + gz * gz) || 1; nor[i * 3] = gx / l; nor[i * 3 + 1] = gy / l; nor[i * 3 + 2] = gz / l;
  }
  if (scale !== 1) for (let i = 0; i < pos.length; i++) pos[i] *= scale;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(count > 65535 ? new THREE.BufferAttribute(new Uint32Array(I), 1) : new THREE.BufferAttribute(new Uint16Array(I), 1));
  return g;
}
