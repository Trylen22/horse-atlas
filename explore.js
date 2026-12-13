import * as T from 'three';

export const extent = 150;
export const places = {
  hill: [98,0], stable: [0,-80], pip: [40,-4], orchard: [-14,74]
};
export const walls = [
  [-160,-150,-160,160],[150,160,-160,160],[-160,160,-160,-150],[-160,160,150,160]
];
export const jumps = [[-32,0,0x27746b],[-63,0,0xb24b32]];

// A smooth shoulder and a level crest. The same profile drives the grass shader.
export function height(x,z) {
  return 13*(1-T.MathUtils.smoothstep(Math.hypot(x-98,z),5,53));
}
const up = new T.Vector3(0,1,0), normal = new T.Vector3(), tilt = new T.Quaternion();
export function align(group) {
  const {x,z} = group.position;
  const y = height(x,z);
  if (!y) return;
  normal.set(height(x-.5,z)-height(x+.5,z),1,height(x,z-.5)-height(x,z+.5)).normalize();
  group.position.y += y;
  group.quaternion.premultiply(tilt.setFromUnitVectors(up,normal));
  group.updateMatrixWorld(true);
}
export function pace(s) {
  const grade = height(s.x+Math.cos(s.yaw),s.z-Math.sin(s.yaw))-height(s.x,s.z);
  return 1-.42*Math.max(0,grade);
}
export function terrain() {
  const g = new T.PlaneGeometry(320,320,320,320), p = g.attributes.position;
  for(let i=0;i<p.count;i++) p.setZ(i,height(p.getX(i),-p.getY(i)));
  g.computeVertexNormals();
  return g;
}
export function build(scene,random) {
  return {update(){},shade:{}};
}
