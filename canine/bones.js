// The bones of the Lab's body, each written as a distance field (canine/sdf.js) from canine osteology: the shapes,
// proportions and processes follow the standard descriptions (Evans & de Lahunta, Miller's Anatomy of the Dog) and
// are drawn by hand in code. Nothing here comes from a scan or from anyone else's model.
//
// Each limb bone is drawn for the LEFT side in its own frame: x lateral, y proximal (up the limb), z cranial, in
// hundredths of the bone's working length, with `p` and `d` the centres of the joints at its two ends (the points the
// rig carries). The right side is the same geometry mirrored. Vertebrae: x left, y dorsal, z cranial, origin at the
// centre of the body. skeleton.js places every bone in the dog.
import * as THREE from 'three';
import { rod, chain, ball, ell, box, plate, union, cut, both, paired, place, xf, warp, mesh } from './sdf.js';

const scaleM = (x, y, z) => new THREE.Matrix4().makeScale(x, y, z);
// A chain of rods with an oval section: sx wide (x), sz deep (z).
const oval = (points, radii, sx, sz) => place(chain(points.map(p => [p[0] / sx, p[1], p[2] / sz]), radii), scaleM(sx, 1, sz));
const turned = (field, at, turn) => place(field, xf({ at, turn }));
const squash = (field, at, scale) => place(field, xf({ at, scale }));
export const quality = { cell: 1 };        // coarser meshes while fitting (2 = half the resolution)
export const BAKE = 0.023;                 // design units -> the head atlas's units, so bone grain and outlines match the skull

// ---------------------------------------------------------------------------------------------------- thoracic limb
const limb = {
  // Blade in the sagittal plane, glenoid cavity at the origin facing down, dorsal border at y = 100.
  scapula() {
    const outline = [[3.6, 6], [4.4, 13], [7, 22], [13, 36], [18.5, 52], [21, 68], [19.5, 82], [14, 93], [5, 100], [-8, 101], [-19, 97], [-25.5, 89], [-23, 72], [-17, 48], [-11, 27], [-6.5, 13], [-4.6, 6]];
    let blade = plate(outline, 1.25, { plane: 'yz', r: 1.1 });
    blade = union(2.5, blade,
      chain([[0, 12, -6], [0, 45, -16], [0, 88, -25.5]], [2.5, 2.2, 1.9]),            // thick caudal border
      chain([[0, 22, 7], [0, 36, 13], [0, 52, 18.5], [0, 68, 21], [0, 82, 19.5]], [1.7, 1.5, 1.4, 1.4, 1.4]),   // cranial border
      chain([[0, 93, 14], [0, 100, 5], [0, 101, -8], [0, 97, -19]], [1.5, 1.7, 1.7, 1.6]));      // dorsal border
    // the blade is not flat: its fossae dish toward the ribs between the borders and the spine
    blade = warp(blade, (x, y, z, o) => { o[0] = x + 0.004 * z * z * Math.min(1, y / 40) - 0.8; o[1] = y; o[2] = z; }, 3);
    const spine = union(1.6,
      plate([[-0.5, 14], [6.5, 12.5], [9.6, 6.5], [12, 14], [12, 30], [11, 52], [8.6, 72], [5, 88], [1.5, 99], [-0.5, 100]], 1.25, { plane: 'xy', at: -0.5, r: 1.1 }),
      chain([[11.6, 12, -0.6], [11.6, 30, -1.4], [10.6, 52, -1.8], [8.2, 72, -1.4], [4.6, 88, -0.8]], [1.9, 1.8, 1.8, 1.6, 1.3]),   // free edge of the spine
      ell([10, 7.6, 0], [1.8, 3, 2.8]));                                         // acromion
    const neck = squash(rod([0, 15, 0], [0, 3, 0.6], 5, 6.4), [0, 0, 0], [0.62, 1, 1]);
    const tubercle = union(1.5, ell([0, 3, 8.2], [2.8, 3.4, 3.4]), ell([-2.6, 4, 6.5], [1.8, 2.2, 2]));   // supraglenoid tubercle, coracoid process
    const body = union(3, blade, spine, neck, tubercle);
    return { field: cut(1.2, body, ball([0, -8.6, 0.6], 9.6)), cell: [0.95, 1.8, 1.15], p: [2, 97, -6], d: [0, -6.5, 0.6] };
  },
  // Head centre at the origin, condyle at y = -100.
  humerus() {
    const shaft = oval([[0, -8, 4], [0.3, -32, 3.6], [0, -62, 0], [0, -86, 0.4]], [7.4, 5, 4.2, 4.9], 1, 1.08, 3);
    const head = ell([0, -1, -4.6], [8.2, 8, 9]);
    const greater = union(3, ell([3.6, 1.8, 7.2], [5.2, 6.4, 6]), rod([3.6, -4, 9], [2.6, -30, 6.4], 3.3, 2.1));   // greater tubercle and its crest
    const lesser = ell([-6.6, -2.6, 3.4], [3.3, 5, 4.6]);
    const deltoid = ell([4.5, -35, 3.6], [2.3, 7.5, 3]);
    const condyle = union(1.6, rod([-4.5, -100, 1.5], [3.5, -100, 1.5], 5.3, 5.1), ell([-6.6, -100, 1.5], [2.7, 7.3, 7.3]), ell([5.6, -100.2, 1.6], [3.3, 6.1, 6.3]));
    const epicondyles = union(2.5, ell([-9.6, -95, -3.8], [3.3, 6, 6.4]), ell([8.8, -95, -2.2], [3, 5.2, 5]),
      rod([3.4, -76, -1], [8.4, -92, -2.6], 2.3, 3), rod([-3.4, -78, -1], [-8.6, -92, -3], 2.3, 3));              // supracondylar crests
    let f = union(3.2, shaft, head, greater, lesser, deltoid, epicondyles, condyle);
    f = cut(1.2, f, rod([-2.7, 7, 9.9], [-2.3, -13, 10.2], 2.2),                       // intertubercular groove
      ell([-0.4, -90, -5.6], [3.6, 4.8, 4.4]), ell([-0.4, -91, 5.6], [3, 3.2, 3.2]),          // olecranon fossa, radial fossa
      rod([-0.4, -90.8, -6], [-0.4, -90.8, 6], 2.1));                                  // and the supratrochlear foramen between them
    return { field: f, cell: 1.45, p: [0, 0, 0], d: [0, -100, 1.5] };
  },
  // Elbow joint centre (the humeral condyle) at the origin, carpal joint at y = -100.
  radius() {
    const shaft = oval([[0, -11, 1.6], [0.4, -30, 3.8], [0.4, -62, 4.4], [0, -86, 2.6]], [4.6, 4.2, 4.4, 5.4], 1.12, 0.66);
    const head = ell([0, -9.2, 1.4], [8, 3.6, 5.4]);
    const distal = union(2, ell([0, -93.5, 1.6], [8.8, 5.2, 5.8]), ell([-7.9, -97.6, 0.8], [2.4, 3.4, 3.2]));      // with the styloid process
    let f = union(2.6, shaft, head, distal);
    f = cut(1, f, rod([-9, 0.4, 1.5], [9, 0.4, 1.5], 6.4), ell([0.5, -101.5, 0.6], [8, 3.4, 5.6]));
    return { field: f, cell: 1.3, p: [0, 0, 0], d: [0, -100, 0] };
  },
  ulna() {
    const olecranon = union(2, oval([[0, 12, -6.5], [0, 5, -7.2], [0, -7, -6.2]], [4.6, 5, 4.8], 0.62, 1), ell([0, 12.4, -6.5], [3.4, 3.2, 4.6]),
      rod([0, 5.6, -6.5], [0, 6.4, -0.9], 2.7, 1.5));                                  // anconeal process
    const coronoid = union(1, ell([-3.8, -7.2, -1.6], [3.2, 2.2, 3.4]), ell([4.2, -7, -2.4], [2.2, 1.8, 2.4]));
    const shaft = chain([[0.5, -7, -6.2], [2.4, -30, -3.6], [5, -62, -1.6], [6.9, -90, -0.6]], [4.3, 3.1, 2.3, 1.9]);
    const styloid = ell([7.1, -97, -0.6], [2.3, 4.3, 2.6]);
    let f = union(2.2, olecranon, coronoid, shaft, styloid);
    f = cut(0.8, f, rod([-9, 0.4, 1.5], [9, 0.4, 1.5], 6.1));                          // trochlear notch
    return { field: f, cell: 1.15, p: [0, 0, 0], d: [0, -100, 0] };
  },
  // The manus: carpal joint at the origin, heads of metacarpals III and IV at y = -100.
  // Carpal bones as rounded blocks of the right size in their two rows.
  carpal(name) {
    const B = {
      radial: union(1.5, box([-7, -6.2, 0], [9.4, 5, 7.4], 3.4), ell([-13, -8, -4], [4, 4, 4.5])),               // intermedioradial carpal
      ulnar: union(1.5, box([9.6, -6.6, -0.6], [5.8, 5.4, 6.2], 3.2), rod([12, -9, -3], [13, -18, -5], 3.2, 2.6)),
      accessory: union(1, rod([10.5, -6, -6], [12.5, -4.5, -19], 3.6, 4.2), ell([12.8, -4.4, -20.5], [4.4, 5, 3.6])),
      c1: box([-15, -15.6, -3.4], [3, 3.2, 3.4], 2.2),
      c2: box([-9, -15.6, 0.2], [3.5, 3.3, 4.8], 2.2),
      c3: box([-1.8, -15.7, 0.6], [4.1, 3.5, 5.4], 2.4),
      c4: union(1, box([7.8, -15.8, 0.2], [6.4, 3.8, 5.8], 2.6), ell([10.5, -15.5, -5], [3.2, 3.2, 3])),
    };
    return { field: B[name], cell: 1.0 };
  },
  // A metacarpal or metatarsal: base at the origin end (y = 0), head at y = -100.
  metapodial() {
    const base = union(2, box([0, -5, -0.5], [7.4, 5, 7.6], 3), ell([0, -4, -6.5], [4.6, 4.6, 3.2]));
    const shaft = oval([[0, -8, 0], [0, -45, 1.4], [0, -86, 0]], [5.6, 4.9, 5.8], 1.06, 0.84, 2);
    const head = union(1.2, rod([-4.6, -95.5, 0], [4.6, -95.5, 0], 5.6), ell([0, -96, -1.2], [1.7, 6.3, 6.2]));     // with its sagittal ridge
    return { field: union(2.6, base, shaft, head), cell: 2.3, p: [0, 0, 0], d: [0, -100, 0] };
  },
  // Proximal and middle phalanx (the same plan, the middle one shorter and stouter when placed).
  phalanx() {
    const base = cut(1.5, union(2, ell([0, -9, 0], [16.5, 9.5, 13.5]), ell([-9, -8, -7], [5.5, 7, 5.5]), ell([9, -8, -7], [5.5, 7, 5.5])), rod([-16, 6.5, 0], [16, 6.5, 0], 12.5));
    const shaft = oval([[0, -14, 0], [0, -50, 1.5], [0, -84, 0]], [11.5, 8.6, 9.6], 1.18, 0.78, 3);
    const head = union(2, ell([-6.4, -94, 0], [5.6, 10, 10]), ell([6.4, -94, 0], [5.6, 10, 10]), rod([-5, -94, 0], [5, -94, 0], 8));
    return { field: union(4, base, shaft, head), cell: 4.2, p: [0, 0, 0], d: [0, -96, 0] };
  },
  // Distal phalanx: the ungual crest round the base and the curved ungual process that carries the claw.
  ungual() {
    const crest = cut(2, union(3, ell([0, -11, 1], [16, 12, 19]), ell([0, -12, -15], [9, 9, 8])), rod([-16, 8, 0], [16, 8, 0], 13.5));   // with the flexor tubercle below
    const claw = oval([[0, -14, 3], [0, -45, 0], [0, -74, -11], [0, -98, -32]], [12, 9.5, 6.2, 2.2], 0.66, 1, 2);
    return { field: union(5, crest, claw), cell: 3.4, p: [0, 0, 0], d: [0, -98, -32] };
  },
  // Sesamoid-sized: the patella, seen from the front an oval with a pointed apex below.
  patella() {
    return { field: cut(2, union(3, ell([0, 0, 0], [7.6, 10.5, 4.6]), ell([0, -9, -0.4], [4, 5, 3.2])), rod([0, 14, -9.5], [0, -14, -9.5], 7.4)), cell: 1.4 };
  },

  // -------------------------------------------------------------------------------------------------- pelvic limb
  // Head centre at the origin; the stifle (between the condyles) at y = -100.
  femur() {
    const shaft = oval([[8.6, -7, -0.4], [8.2, -30, 1.6], [8, -60, 2.4], [7.6, -86, 0.6]], [6, 4.5, 4.3, 5.6], 1.06, 1, 3);
    const head = ell([0, 0, 0], [5.9, 5.9, 5.9]);
    const neck = rod([1.5, -0.6, 0], [8, -5, -0.4], 4.2, 5.4);
    const trochanter = union(2.5, ell([11.2, 3.2, -1.2], [3.4, 7, 5.4]), rod([11.6, 0, -1], [10.2, -18, 0], 3.4, 2.6));
    const lesser = ell([4.2, -13.5, -4], [2.8, 3.6, 2.8]);
    const condyles = union(2, ell([2, -97.5, -6], [4.5, 6.6, 7.6]), ell([13, -97.5, -6], [4.5, 6.6, 7.6]));
    const trochlea = union(1.5, ell([4.4, -92.5, 5.8], [2.5, 9, 4.6]), ell([10.6, -92.5, 5.8], [2.5, 9, 4.6]), ell([7.5, -93, 3], [6, 8.5, 5]));
    const epi = union(1.5, ell([0.2, -93, -1.5], [2.4, 4.2, 4.4]), ell([14.8, -93, -1.5], [2.4, 4.2, 4.4]));
    let f = union(3, shaft, head, neck, trochanter, lesser, condyles, trochlea, epi);
    f = cut(1.5, f, rod([7.5, -103, -9.5], [7.5, -91, -8.5], 2.9),                      // intercondylar fossa
      ell([8.6, 2, -4.2], [2.6, 4, 2.6]),                                              // trochanteric fossa
      rod([7.5, -83, 11.4], [7.5, -101, 9.6], 2.7));                                   // groove of the trochlea
    return { field: f, cell: 1.45, p: [0, 0, 0], d: [7.5, -100, -2], patella: [7.5, -90.5, 10.8] };
  },
  // Stifle at the origin, tarsocrural joint at y = -100.
  tibia() {
    const plateau = union(2, ell([-4.6, -4.6, -2], [5.8, 4.4, 7.4]), ell([4.8, -4.6, -2.4], [5.6, 4.4, 7]), ell([0, -6, 3], [6, 5, 5.5]));
    const tuberosity = union(2.5, ell([0.4, -6.5, 9.4], [3.3, 6.2, 3.8]), rod([0.4, -10, 9.6], [0.2, -34, 4.4], 2.9, 2.2));     // and the tibial crest
    const shaft = union(3, oval([[0, -10, 1], [-0.6, -34, 1.2], [-0.8, -62, 0], [0, -90, 0]], [7, 4.9, 3.9, 4.5], 1, 1.1, 3));
    const distal = union(2, ell([0, -94.5, 0], [6.6, 4.6, 5.6]), ell([-5.8, -98.5, 0.4], [2.4, 4.6, 4]));                       // medial malleolus
    let f = union(3, plateau, tuberosity, shaft, distal);
    f = cut(1.2, f, rod([-2.4, -101.5, -8], [-2.4, -101.5, 8], 2.9), rod([2.8, -101.5, -8], [2.8, -101.5, 8], 2.9),              // cochlea for the talus
      ell([7.6, -9, -6], [2.2, 3, 2.6]));
    return { field: f, cell: 1.4, p: [0, 0, 0], d: [0, -100, 0] };
  },
  fibula() {
    const f = union(1.6, ell([8.6, -7.4, -4.2], [2.3, 3.6, 3.4]), chain([[8.5, -9, -4], [6.9, -30, -3.4], [6.3, -62, -2.4], [6.6, -90, -1.4]], [1.7, 1.25, 1.2, 1.5]),
      ell([7.1, -97.6, -1], [2.1, 4.4, 3.5]));
    return { field: f, cell: 0.85, p: [0, 0, 0], d: [0, -100, 0] };
  },
  // The pes: tarsocrural joint at the origin, heads of metatarsals III and IV at y = -100.
  tarsal(name) {
    const B = {
      calcaneus: union(2, oval([[5.5, 21, -6.5], [5.2, 8, -6.5], [5.6, -10, -6]], [4.2, 4.1, 4.8], 0.8, 1.1), ell([5.5, 21.8, -6.6], [3.7, 3.5, 4.8]),
        ell([1.2, 1, -7], [4.6, 3.4, 3.4]), box([6, -10, -3.5], [4.4, 3.2, 5], 2)),                                              // tuber, sustentaculum, distal end
      talus: cut(0.6, union(1.5, ell([-3.9, -0.5, 0.8], [2.9, 6.6, 6.8]), ell([1.7, -0.5, 0.6], [2.9, 6.4, 6.6]), box([-1.5, -6.5, 1.5], [5.4, 3.4, 5.2], 2.2),
        rod([-2, -9.5, 2.5], [-1.6, -11.5, 3], 4.4)), rod([-1.1, 8, 1], [-1.1, -1.5, 9.5], 1.5)),                                // trochlea with its two ridges, neck, head
      central: box([-2.6, -15.3, 1.6], [5.2, 2.9, 5.2], 2.2),
      t1: box([-8.2, -21, -3.6], [2, 3.4, 2.6], 1.6),
      t2: box([-6.2, -20.4, 1.6], [2.4, 2.2, 3.6], 1.6),
      t3: box([-1.2, -21, 2], [3.6, 2.9, 4.8], 2.2),
      t4: union(1, box([6, -17.6, 0.2], [4.2, 6.2, 5.6], 2.6), ell([8.5, -19, -4.5], [2.6, 3.4, 2.6])),
    };
    return { field: B[name], cell: 0.95 };
  },

  // -------------------------------------------------------------------------------------------------- os coxae
  // One hip bone, acetabulum at the origin facing laterally, long axis along z (iliac crest cranial at z = 58,
  // ischiatic tuber caudal at z = -42), the median plane at x = -mid. Returned as its three bones.
  coxal(mid = 27, converge = 15) {
    const wingOutline = [[16, -5], [27, -8.5], [42, -9.5], [55, -5.5], [62, 3], [62, 13], [55, 19.5], [43, 20], [30, 14], [16, 9]];
    let wing = union(2.4, plate(wingOutline, 1.5, { plane: 'yz', at: 0, r: 1.3 }),
      chain([[0, -8.5, 27], [0, -9.5, 42], [0, -5.5, 55], [0, 3, 62], [0, 13, 62], [0, 19.5, 55], [0, 20, 43]], [2.2, 2.3, 2.5, 2.7, 2.7, 2.6, 2.5]));   // ventral border, crest, dorsal spines
    // the wing leans out and is hollowed on its gluteal face
    const iliumBody = squash(rod([0, 1.5, 4], [-0.6, 2.5, 24], 6.2, 5), [0, 2, 0], [0.72, 1, 1]);
    // the two ilia close in on the sacrum in front of the hip joints, then the wings turn out to the tuber coxae;
    // the gluteal face of the wing is hollowed
    const inward = z => { const t = Math.min(1, Math.max(0, (z - 4) / 30)), u = Math.max(0, z - 36) / 26; return -converge * t * t * (3 - 2 * t) + 7 * u * u; };
    wing = warp(union(2.5, wing, iliumBody), (x, y, z, o) => { const t = Math.min(1, Math.max(0, z - 14) / 44); o[0] = x - inward(z) + 0.016 * (y - 5) * (y - 5) * t - 0.4 * t; o[1] = y; o[2] = z; }, converge + 2);
    const rim = ell([-1.2, 0, 0], [6, 9.6, 9.6]);                                       // the bone the socket is sunk in
    const ischBody = squash(rod([-0.5, 1, -5], [-1.5, 2.2, -23], 6, 5), [0, 1.5, 0], [0.9, 1, 1]);
    const spine = ell([-1, 7.5, -9], [1.8, 2.6, 5.5]);                                  // ischiatic spine
    const table = plate([[-mid, 9], [-mid + 9, 8], [-mid + 11, -2], [-mid + 11, -12], [-11, -17], [1.5, -21], [4.5, -31], [4.5, -37.5], [-1, -39.5], [-9, -36], [-17, -33], [-mid, -30.5]], 1.8, { plane: 'xz', at: 0.4, r: 1.5 });
    const tuber = union(2, ell([1.5, 0.2, -36], [5.4, 3.6, 4.8]), rod([3.6, 0.4, -32], [-8, 0, -36], 3, 2.4));
    const ischium0 = warp(union(2.4, table, tuber), (x, y, z, o) => { o[0] = x; o[1] = y - 0.011 * (x + mid) * (x + mid) + 14 * Math.min(1, Math.max(0, (z + 14) / 20)) * Math.max(0, 1 - (x + mid) / 14) + 6.5; o[2] = z; }, 9);     // the floor dips to the symphysis
    const pubis0 = union(2.4, chain([[-3.5, -5.6, 5.5], [-12, -11, 6.5], [-mid + 1.6, -14.4, 5.5]], [4.4, 3.6, 3.4]),               // cranial ramus, from the socket to the symphysis
      chain([[-mid + 1.8, -14.4, 5.5], [-mid + 1.6, -13.6, -8], [-mid + 1.6, -11.5, -21]], [2.8, 2.5, 2.7]),                      // along the symphysis
      ell([-9, -9, 8.5], [2.4, 2, 2.4]));                                               // iliopubic eminence
    let whole = union(2.6, wing, rim, ischBody, spine, ischium0, pubis0);
    whole = cut(1.2, whole, ball([4.6, -0.4, 0], 6.9),                                  // acetabulum
      rod([2, -7.5, -2.5], [9, -9, -3.5], 2.4));                                        // acetabular notch
    whole = both(0, whole, box([40 - mid, 0, 0], [40, 60, 80]));                        // stop at the median plane
    // The three bones meet in the socket: each is the part of the whole nearest its own axis.
    const seeds = { ilium: chain([[0, 2, 3.2], [-converge * 0.5, 2.5, 19], [-converge, 3, 34], [-converge + 7, 3, 62]], [0, 0, 0, 0], 0, 1), ischium: chain([[0, 3.5, -3.6], [0, 2, -23], [-mid, -11, -27], [-mid, -12.5, -17]], [0, 0, 0, 0], 0, 1),
      pubis: chain([[-2.5, -5.2, 2.2], [-12, -11, 6], [-mid, -14.4, 5.5], [-mid, -13.2, -8]], [0, 0, 0, 0], 0, 1) };
    const part = name => { const others = Object.keys(seeds).filter(k => k !== name).map(k => seeds[k]), own = seeds[name];
      return { field: { f: (x, y, z) => Math.max(whole.f(x, y, z), 0.5 * (own.f(x, y, z) - Math.min(others[0].f(x, y, z), others[1].f(x, y, z)))), b: whole.b }, cell: [1.1, 1.3, 1.5] }; };
    return { ilium: part('ilium'), ischium: part('ischium'), pubis: part('pubis'), whole: { field: whole, cell: [1.1, 1.3, 1.5] } };
  },
};

// ---------------------------------------------------------------------------------------------------- vertebrae
// One plan for every vertebra, in units of about a millimetre of a Labrador. o:
//   len, bw, bh: body length, half width, half height        canal: radius of the vertebral foramen
//   sp: spinous process { h (above the arch), len (along z), lean (rad, + = tip caudal), top (length of its tip) }
//   tp: transverse process { out, down, fwd, r0, r1, flat } from the arch-body junction
//   art: how far the articular processes spread [x, reach along z]; extras: more fields to blend in (one side)
function vertebra(o) {
  const { len, bw, bh, canal = 4.5 } = o, hz = len / 2, cy = bh + canal * 0.86, wall = o.wall ?? 2.1;
  const body = squash(union(1.5, rod([0, 0, -hz + bh * 0.42], [0, 0, hz - bh * 0.42], bh * 0.9), ell([0, 0, hz - 1.5], [bh, bh, 1.9]), ell([0, 0, -hz + 1.5], [bh * 1.04, bh * 1.04, 1.9])), [0, 0, 0], [bw / bh, 1, 1]);
  const archLen = hz * (o.arch ?? 0.74), ax = o.archW ?? 1;
  let arch = squash(rod([0, cy, -archLen], [0, cy, archLen], canal + wall), [0, cy, 0], [ax, 1, 1]);
  const parts = [body, arch];
  if (o.sp) {
    const { h, len: sl = len * 0.6, lean = 0, top = sl * 0.7, thick = 1.6, z0 = 0 } = o.sp, y0 = cy + canal * 0.6, s = Math.tan(lean) * h;
    const outline = [[z0 + sl / 2, y0], [z0 + top / 2 - s, y0 + h], [z0 - top / 2 - s, y0 + h], [z0 - sl / 2, y0]];
    parts.push(union(1.2, plate(outline, thick, { plane: 'yz', r: Math.min(thick, 1) }), rod([0, y0 + h - 0.6, z0 + top / 2 - s - 0.8], [0, y0 + h - 0.6, z0 - top / 2 - s + 0.8], thick + 0.55)));
  }
  const side = [];
  if (o.tp) { const { out, down = 0, fwd = 0, r0 = 2.6, r1 = 1.8, flat = 0.55, y = bh * 0.55, tipLen = 0 } = o.tp, a = [bw * 0.75, y, 0], e = [bw * 0.75 + out, y - down, fwd];
    let t = rod(a, e, r0, r1); if (tipLen) t = union(1, t, rod([e[0], e[1], e[2] + tipLen / 2], [e[0], e[1], e[2] - tipLen / 2], r1));
    side.push(squash(t, a, [1, flat, o.tp.broad ?? 1.5])); }
  if (o.art) { const [x, reach, r = 2.4, lift = 0] = o.art, y = cy + canal * 0.55;
    side.push(rod([x * 0.7, y, hz * 0.5], [x, y + 1.2 + lift, hz + reach], r, r * 0.9), rod([x * 0.6, y + 0.6, -hz * 0.5], [x * 0.86, y + 2.4 + lift, -hz - reach * 0.5], r * 0.95, r * 0.85)); }
  if (o.extras) side.push(...o.extras);
  if (side.length) parts.push(paired(union(1.2, ...side)));
  if (o.median) parts.push(...o.median);
  let f = union(o.k ?? 1.8, ...parts);
  const holes = [rod([0, cy, -hz - 6], [0, cy, hz + 6], canal)];
  if (o.holes) holes.push(...o.holes);
  f = cut(0.7, f, ...holes);
  return { field: f, cell: o.cell ?? 1.05 };
}

const lerp = (a, b, t) => a + (b - a) * t;
export const VERTEBRAE = {
  // C1: a ring with no body; broad wings, deep cranial cups for the occipital condyles.
  atlas() {
    const ring = squash(rod([0, 0, -6.5], [0, 0, 6.5], 11.2), [0, 0, 0], [1.22, 1, 1]);
    const wing = paired(warp(union(1.5, plate([[11, 7], [19, 9.5], [28, 5], [33, -5], [32, -15], [24, -19], [13, -12.5], [11, -6]], 1.5, { plane: 'xz', at: -2.2, r: 1.3 }),
      chain([[20, -2.2, 9], [29, -2.2, 4.5], [33, -2.2, -5], [31.5, -2.2, -15], [24, -2.2, -18.6]], [1.9, 2, 2.1, 2.1, 1.9])),
      (x, y, z, o) => { o[0] = x; o[1] = y + 0.012 * (x - 11) * (x - 11); o[2] = z; }, 6));
    const tubercles = union(1, ell([0, 10.6, 1], [3, 1.8, 3.4]), ell([0, -10.4, -4.5], [2.6, 2, 3.2]));                 // dorsal and ventral tubercles
    let f = union(2.2, ring, wing, tubercles);
    f = cut(0.8, f, squash(rod([0, 0.6, -12], [0, 0.6, 12], 7.6), [0, 0, 0], [1.2, 1, 1]),                            // vertebral foramen
      paired(union(0, ell([9.6, -1.5, 10], [4.2, 5.6, 4.2]),                                                          // cranial articular foveae
        rod([16.5, -8, 0.5], [16.5, 6, 0.5], 1.9),                                                                     // transverse foramen
        rod([20.5, -8, 9.8], [20.5, 4, 9.8], 2.6))));                                                                  // alar notch
    return { field: place(f, scaleM(1.18, 1.18, 1.18)), cell: 1.5 };
  },
  // C2: long body with the dens in front, a long blade of a spinous process overhanging both ends.
  axis() {
    const v = vertebra({ len: 40, bw: 10.5, bh: 6.8, canal: 6.2, arch: 0.8, cell: 1.55,
      tp: { out: 12, down: 3, fwd: -14, r0: 3.6, r1: 2.2, y: 2 }, art: [14, 0.5, 3.8],
      median: [union(1.5, plate([[30, 16], [33.5, 23], [28, 28], [4, 31], [-17, 30.5], [-25.5, 24], [-22, 16]], 1.7, { plane: 'yz', r: 1.4 }),
        chain([[0, 23, 33.4], [0, 28, 28], [0, 31, 4], [0, 30.5, -17], [0, 24, -25.5]], [1.9, 2.1, 2.2, 2.3, 2.5])),
        union(1, rod([0, 2.6, 19], [0, 3.2, 28.5], 3.3, 2.3)),                                                          // dens
        paired(ell([9, 3.6, 19.2], [5.4, 5.8, 2.8])),                                                                     // cranial articular surfaces
        ell([0, -6.6, -6], [1.5, 1.8, 12])] });                                                                         // ventral crest
    return v;
  },
  // C3 to C7: i = 3..7. Long bodies, low spines that rise toward C7, two-pronged transverse processes.
  cervical(i) {
    const t = (i - 3) / 4, len = lerp(30, 21, t), sp = [3.5, 5, 7.5, 11, 19][i - 3];
    return vertebra({ len, bw: 10.5, bh: 7, canal: 6.4, arch: 0.72, archW: 1.3, cell: 1.6,
      sp: { h: sp, len: lerp(11, 9, t), lean: -0.25, top: lerp(6, 5, t), thick: 1.6, z0: -len * 0.1 },
      art: [17, 3, 4.4],
      extras: i === 6
        ? [squash(rod([9, -2, 2], [19, 5, -9], 3.2, 2.5), [9, -2, 2], [1, 0.7, 1]),                                  // dorsal tubercle
           plate([[-len * 0.42, -2], [len * 0.3, -3.5], [len * 0.46, -15], [-len * 0.2, -19], [-len * 0.5, -15]], 1.6, { plane: 'yz', at: 12, r: 1.3 })]   // the broad ventral lamina of C6
        : i === 7 ? [squash(rod([9, 1, 0], [23, 0.5, -1.5], 3.6, 2.6), [9, 1, 0], [1, 0.7, 1.4])]
        : [squash(rod([9, -1, 4], [17, -10, len * 0.44], 3.6, 2.8), [9, -1, 4], [1, 0.8, 1.6]), squash(rod([9, 0, -2], [22, 2, -len * 0.5], 3.8, 3), [9, 0, -2], [1, 0.7, 1.6])],
      median: [ell([0, -7, 0], [1.4, 1.6, len * 0.36])] });
  },
  // T1 to T13: i = 1..13. Short bodies, tall spines sloping caudally over the withers, upright from T11 (the
  // anticlinal vertebra), short stout transverse processes that carry the rib tubercles.
  thoracic(i) {
    const h = [48, 52, 48, 42, 36, 31, 27, 23, 19.5, 16.5, 13.5, 13.5, 14][i - 1], lean = [0.3, 0.42, 0.52, 0.6, 0.66, 0.7, 0.72, 0.72, 0.68, 0.56, 0.06, -0.12, -0.16][i - 1];
    const len = lerp(17, 21, (i - 1) / 12), late = i >= 11;
    return vertebra({ len, bw: lerp(10, 11, (i - 1) / 12), bh: 7, canal: 4.8, arch: 0.8, archW: 1.15, cell: 1.45,
      sp: { h, len: late ? len * 0.72 : 12, lean, top: late ? len * 0.6 : 8, thick: 1.6, z0: late ? -1 : -len * 0.16 },
      tp: { out: late ? 5 : lerp(11, 7, (i - 1) / 9), down: -1.5, fwd: 0, r0: 3.4, r1: 2.9, flat: 0.85, y: 9 },
      art: [6, 1.2, 2.4],
      extras: late ? [rod([7, 12, 3], [10, 15.5, len * 0.5], 2, 1.6), rod([7, 9.5, -3], [11, 10, -len * 0.62], 1.8, 1.1)] : [] });   // mamillary and accessory processes
  },
  // L1 to L7: i = 1..7. Long bodies, blade-like spines leaning forward, long transverse processes running
  // out, forward and down.
  lumbar(i) {
    const t = (i - 1) / 6, len = [25, 26.5, 28, 29, 29.5, 29, 24][i - 1], out = [15, 19, 23, 26.5, 29, 30, 25][i - 1];
    return vertebra({ len, bw: lerp(11.5, 13.5, t), bh: 7.6, canal: lerp(5, 5.8, t), arch: 0.8, archW: 1.2, cell: 1.55,
      sp: { h: [15, 16, 17, 17.5, 17.5, 16.5, 13][i - 1], len: len * 0.7, lean: -0.2, top: len * 0.5, thick: 1.6, z0: -1 },
      tp: { out, down: out * 0.5, fwd: out * 0.56, r0: 4, r1: 3.2, flat: 0.6, y: 4, broad: 2.1 },
      art: [9, 2.4, 3.1, 2.2],
      extras: [rod([9, 14, len * 0.3], [11.4, 18.5, len * 0.56], 2.3, 1.7), ...(i < 6 ? [rod([8.5, 8.5, -len * 0.3], [11.5, 8.5, -len * 0.62], 1.7, 1)] : [])] });
  },
  // Three vertebrae fused: wings that meet the ilia, a median crest of three spines, two pairs of foramina.
  sacrum() {
    const body = squash(chain([[0, 0, 18], [0, -0.8, 2], [0, -2.2, -19]], [7, 6, 4.8]), [0, 0, 0], [1.75, 1, 1]);
    const arch = chain([[0, 7.5, 16], [0, 6.2, 0], [0, 4, -19]], [6.6, 5.4, 4]);
    const wing = paired(union(2, ell([15.5, 1, 11], [7, 8.6, 8.6]), ell([20.5, 3, 10], [2.6, 9.4, 9]), chain([[9, 2, 2], [10.5, 0.5, -8], [8, -1.5, -18.5]], [3.6, 3, 2.5])));
    const crest = union(1, ...[[11, 12], [0, 10.5], [-11, 8.6]].map(([z, h]) => plate([[z + 4, 9], [z + 2.6, 9 + h], [z - 3.4, 9 + h], [z - 4.4, 9]], 1.15, { plane: 'yz', r: 1 })), rod([0, 12.5, 12], [0, 10, -12], 1.4));
    const artic = paired(union(0, rod([6.5, 10, 14], [8.4, 13.5, 21.5], 2.7, 2.3), rod([4.4, 6.5, -16], [5.6, 7.5, -21.5], 1.9, 1.5)));
    let f = union(2.2, body, arch, wing, crest, artic);
    f = cut(0.8, f, chain([[0, 7.2, 26], [0, 6, 0], [0, 3.6, -26]], [4.6, 3.6, 2.6]),
      paired(union(0, rod([7.4, -8, 4.4], [8.4, 14, 4.4], 2), rod([6.4, -8, -7.6], [7, 14, -7.6], 1.7))));
    return { field: f, cell: 1.5 };
  },
  // Caudal vertebrae: i = 1..n. The first few are small complete vertebrae; the arch and processes fade and the
  // rest are rods, waisted in the middle, growing shorter and finer to the tip.
  caudal(i, n) {
    const t = (i - 1) / (n - 1), len = i < 6 ? lerp(15, 21, (i - 1) / 5) : lerp(21, 9, (i - 6) / (n - 6)), r = lerp(6.4, 2.1, Math.pow(t, 0.8));
    if (i <= 4) {
      const k = (i - 1) / 3;
      return vertebra({ len, bw: r * 1.15, bh: r, canal: lerp(2.6, 1.6, k), wall: 1.6, arch: 0.7, cell: 1.05,
        sp: { h: lerp(5.5, 2.5, k), len: len * 0.4, lean: -0.3, top: len * 0.25, thick: 1.2 },
        tp: { out: lerp(13, 8, k), down: 1, fwd: -lerp(5, 3, k), r0: 2.3, r1: 1.5, flat: 0.5, y: 0.5 },
        art: [3.6, 1.4, 1.5] });
    }
    const hz = len / 2, bump = Math.max(0, 1 - (i - 5) / 7);
    const parts = [rod([0, 0, -hz + r], [0, 0, hz - r], r * 0.72), ell([0, 0, hz - r * 0.8], [r * 1.08, r * 1.05, r * 0.95]), ell([0, 0, -hz + r * 0.8], [r * 1.08, r * 1.05, r * 0.95])];
    if (bump > 0) parts.push(paired(union(0.6, ell([r * 1.25, 0, -hz * 0.45], [r * (0.5 + 0.9 * bump), r * 0.4, r * 0.9]), ell([r * 0.7, r * 0.8, hz * 0.6], [r * 0.4, r * (0.3 + 0.5 * bump), r * 0.6]))),
      ell([0, r * 0.85, -hz * 0.2], [r * 0.35, r * (0.25 + 0.5 * bump), hz * 0.5]));
    return { field: union(r * 0.5, ...parts), cell: Math.max(0.5, r * 0.4) };
  },
  // A sternebra: a short rod, swollen where it meets the next. first: the manubrium; last: the xiphoid process.
  sternebra(len, r, kind) {
    const hz = len / 2, parts = [squash(union(r * 0.5, rod([0, 0, -hz + r], [0, 0, hz - r], r * 0.8), ell([0, 0, hz - r * 0.7], [r * 1.12, r * 1.1, r * 0.95]), ell([0, 0, -hz + r * 0.7], [r * 1.12, r * 1.1, r * 0.95])), [0, 0, 0], [0.86, 1.08, 1])];
    if (kind === 'manubrium') parts.push(squash(rod([0, 0.4, hz - r], [0, 1.6, hz + len * 0.42], r * 0.95, r * 0.7), [0, 0, hz], [0.8, 1.2, 1]), ell([0, 1.8, hz + len * 0.42], [r * 0.75, r * 0.95, r * 0.8]));
    if (kind === 'xiphoid') parts.push(plate([[r * 0.8, -hz + r], [r * 1.35, -hz - len * 0.5], [0, -hz - len * 0.85], [-r * 1.35, -hz - len * 0.5], [-r * 0.8, -hz + r]].map(([x, z]) => [x, z]), r * 0.42, { plane: 'xz', at: -r * 0.2, r: r * 0.4 }));
    return { field: union(r * 0.6, ...parts), cell: Math.max(0.7, r * 0.24) };
  },
};

// ---------------------------------------------------------------------------------------------------- geometry
const cache = new Map(), jobs = [];
// The mesh of a bone: geometry('humerus'), geometry('thoracic', 4), geometry('carpal', 'radial'). The landmarks
// (userData.p, .d) are there at once; the surface itself is meshed by finish(), so a caller can spread that work
// over several frames.
export function geometry(kind, ...args) {
  const key = kind + ':' + args.join(',');
  if (cache.has(key)) return cache.get(key);
  let def;
  if (kind.startsWith('coxal:')) { const k = 'coxal-set:' + args.join(','); if (!cache.has(k)) cache.set(k, limb.coxal(...args)); def = cache.get(k)[kind.slice(6)]; }
  else def = limb[kind] ? limb[kind](...args) : VERTEBRAE[kind](...args);
  const g = new THREE.BufferGeometry();
  g.userData = { p: def.p, d: def.d, patella: def.patella };
  jobs.push(() => {
    const c = def.cell, q = quality.cell, m = mesh(def.field, { cell: typeof c === 'number' ? c * q : c.map(v => v * q), scale: BAKE });
    g.setAttribute('position', m.attributes.position); g.setAttribute('normal', m.attributes.normal); g.setIndex(m.index);
  });
  cache.set(key, g);
  return g;
}
// Mesh what geometry() has promised. `pause` (optional) is awaited whenever `budget` ms have gone by.
export async function finish(pause, budget = 10) {
  let t = performance.now();
  while (jobs.length) { jobs.shift()(); if (pause && performance.now() - t > budget) { await pause(); t = performance.now(); } }
}
