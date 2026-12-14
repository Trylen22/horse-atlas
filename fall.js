// Falls: riding off a ledge (Dale's course, or anything with a drop) is a
// ballistic flight of the whole rigid body: the centre follows gravity, the
// body pitches and rolls about it, and the legs paddle. The caller asks each
// frame what touched first (contact) and hands over to the ragdoll or back to
// the gait. In the air the rider has a little say: steering rolls him, the
// gait keys pitch him (up: nose down, down: nose up). Metres, seconds.
import * as T from 'three';

const G = 9.81;
export const FALL_MIN = .9;          // a drop of more than this under him starts a fall
const PADDLE = ['scap', 'hum', 'rad', 'can', 'fem', 'tib', 'hcan'];
const _q = new T.Quaternion(), _p = new T.Quaternion(), _r = new T.Quaternion(), _v = new T.Vector3();
const Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1), X = new T.Vector3(1, 0, 0);

// y: height of the surface he left; vy: upward speed (a kicker or a jump);
// pitch: his tilt along the line of travel (nose up positive) as he leaves.
export function startFall(A, { y, vy = 0, pitch = 0, fid = 0 }) {
  const s = A.state, v = Math.max(0, s.v);
  // The forehand goes over first and he tips nose-down: hard at a walk, hardly at a gallop.
  const wp = -1.2 / Math.max(1.6, v);
  const F = s.fall = { t: 0, v, vy, p: pitch, r: 0, wp, wr: 0, kick: 0, from: y, fid,
    c: A.B.body.position.clone(), com: new T.Vector3(), legs: [] };
  for (const side of 'LR') for (const n of PADDLE) {
    const b = A.B[n + side];
    F.legs.push({ b, q: b.quaternion.clone(), ph: (side === 'L' ? 0 : 1.7) + PADDLE.indexOf(n) * .4, front: !/^(fem|tib|hcan)/.test(n) });
  }
  F.neck = ['neck1', 'neck2', 'head'].map((n, i) => ({ b: A.B[n], q: A.B[n].quaternion.clone(), k: [.55, .2, .25][i] }));
  place(A, y);
  F.com.copy(F.c).applyMatrix4(A.group.matrixWorld);
  return F;
}

function place(A, y) {
  const s = A.state, F = s.fall;
  orient(s, F, A.group.quaternion);
  if (y !== undefined) {
    A.group.position.set(s.x, y, s.z);
  } else {
    _v.copy(F.c).applyQuaternion(A.group.quaternion);
    A.group.position.copy(F.com).sub(_v);
    s.x = A.group.position.x; s.z = A.group.position.z;
  }
  A.group.updateMatrixWorld(true);
}
function orient(s, F, out) {
  return out.setFromAxisAngle(Y, s.yaw).multiply(_p.setFromAxisAngle(Z, F.p)).multiply(_r.setFromAxisAngle(X, F.r));
}

// World angular velocity and centre velocity, for the hand-over to the ragdoll.
export function motion(A, w, v) {
  const s = A.state, F = s.fall;
  _q.setFromAxisAngle(Y, s.yaw);
  w.copy(Z).applyQuaternion(_q).multiplyScalar(F.wp);
  _q.multiply(_p.setFromAxisAngle(Z, F.p));
  w.addScaledVector(_v.copy(X).applyQuaternion(_q), F.wr);
  v.set(Math.cos(s.yaw) * F.v, F.vy, -Math.sin(s.yaw) * F.v);
}

export function stepFall(A, dt, steer) {
  const s = A.state, F = s.fall;
  F.t += dt;
  F.wr = Math.max(-4, Math.min(4, F.wr + steer * 4.5 * dt));   // steering spins him about his length; it keeps spinning
  F.wp += F.kick; F.kick = 0;
  F.p += F.wp * dt; F.r += F.wr * dt;
  F.vy -= G * dt;
  F.com.x += Math.cos(s.yaw) * F.v * dt;
  F.com.z -= Math.sin(s.yaw) * F.v * dt;
  F.com.y += F.vy * dt;
  s.v = F.v;
  // legs paddle; the neck comes up and back
  for (const L of F.legs) {
    L.b.quaternion.copy(L.q).multiply(_q.setFromAxisAngle(Z, (L.front ? .35 : -.3) * Math.sin(F.t * 9 + L.ph) * Math.min(1, F.t * 4)));
  }
  // he throws his head up and back, as horses do when the ground goes
  const up = Math.min(1, F.t * 3);
  for (const N of F.neck) N.b.quaternion.copy(N.q).multiply(_q.setFromAxisAngle(Z, N.k * up * Math.cos(F.r)));
  place(A);
}

// The deepest point of the body under the walkable surface: the doll's own
// particles and radii, so the hand-over starts exactly touching.
const R = n => /^(body|chest|hips|loin)$/.test(n) ? .36 : n.startsWith('neck') ? .17 : n === 'head' ? .16 :
  n.startsWith('tail') ? .045 : n.includes('hoof') ? .078 : .085;
const NOSE = new T.Vector3(.45, -.42, 0), UP = new T.Vector3(0, .31, 0);
export function contact(A, height) {
  let best = -Infinity, name = null;
  const F = A.state.fall, p = new T.Vector3(), at = new T.Vector3();
  const test = (n, r) => {
    const h = height(p.x, p.z);
    // the edge he went over: what still trails across it is not a landing
    if (h > F.from - .3) return;
    const pen = h - (p.y - r);
    if (pen > best) { best = pen; name = n; at.copy(p); }
  };
  for (const b of A.boneList) {
    if (b.name === 'ribs' || b.name.startsWith('ear')) continue;
    p.setFromMatrixPosition(b.matrixWorld); test(b.name, R(b.name));
  }
  p.copy(NOSE).applyMatrix4(A.B.head.matrixWorld); test('nose', .09);
  p.copy(UP).applyMatrix4(A.B.body.matrixWorld); test('up', .09);
  return { pen: best, name, p: at };
}
export function nudge(A, up) { A.state.fall.com.y += up; place(A); }

// Speed of the touching point into the ground (m/s, positive down).
export function pointSpeed(A, p) {
  const w = new T.Vector3(), v = new T.Vector3();
  motion(A, w, v);
  return -(v.y + w.clone().cross(_v.subVectors(p, A.state.fall.com)).y);
}
export function upright(F) { return Math.cos(F.p) * Math.cos(F.r); }
export function tilt(F) {   // his air tilt in the group frame, for easing out in a stumble
  return new T.Quaternion().setFromAxisAngle(Z, F.p).multiply(_r.setFromAxisAngle(X, F.r));
}
