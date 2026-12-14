// Injury model for wrecks. Pure data and arithmetic, no three.js, so it can
// be checked outside the page (tests/vetbill-names.mjs).
//
// Input: the ragdoll's contact log, one entry per particle per step where the
// ground or an obstacle changed its velocity by more than 2.2 m/s:
//   {name: rig key ('canL', 'head', 'nose', 'side', ...), dv: m/s, t: s,
//    ground: bool, p: {x,y,z}, n: {x,y,z} correction direction, right: {x,y,z}}
// Output: injuries in the shape the X-ray module reads, plus fields the bill
// uses: [{bone, kind, side, label, part, score, joint, t}]
//   bone: a name exactly as in data/bones.json
//   kind: 'contusion' | 'fissure' | 'fracture' | 'comminuted' | 'open fracture' | 'luxation'
//   side: 'left' | 'right' | null

const FORE = 'forelimb', HIND = 'hindlimb';
const sided = (base, side) => `${base}, ${side}`;

// f: fragility, the factor from the particle's velocity change to a score.
// open: a long bone with little soft tissue over it, so an extreme impulse
// breaks the skin. joint: the joint at the distal end of the rig segment, and
// the bones.json bone the luxation is filed under.
const LIMB = {
  scap: { base: 'Scapula', noun: 'scapula', f: .62, joint: ['scapulohumeral joint', 'Humerus'] },
  hum: { base: 'Humerus', noun: 'humerus', f: .58, joint: ['elbow joint', 'Radius and ulna (fused)'], grave: true },
  rad: { base: 'Radius and ulna (fused)', noun: 'radius', f: .78, open: true, joint: ['antebrachiocarpal joint', 'Radial carpal bone'] },
  can: { base: 'Third metacarpal bone (cannon bone)', noun: 'third metacarpal bone (cannon)', f: 1, open: true, joint: ['metacarpophalangeal joint (fetlock)', `Proximal phalanx (P1, long pastern bone), ${FORE}`] },
  pas: { base: `Proximal phalanx (P1, long pastern bone), ${FORE}`, noun: 'proximal phalanx (P1), forelimb', f: 1.02, open: true, joint: ['proximal interphalangeal joint (pastern)', `Middle phalanx (P2, short pastern bone), ${FORE}`] },
  hoof: { base: `Distal phalanx (P3, coffin bone), ${FORE}`, noun: 'distal phalanx (P3, coffin bone), forelimb', f: .72 },
  fem: { base: 'Femur', noun: 'femur', f: .5, joint: ['coxofemoral joint', 'Femur'], grave: true },
  tib: { base: 'Tibia', noun: 'tibia', f: .76, open: true, joint: ['tarsocrural joint (hock)', 'Talus'] },
  hcan: { base: 'Third metatarsal bone (cannon bone)', noun: 'third metatarsal bone (cannon)', f: .98, open: true, joint: ['metatarsophalangeal joint (fetlock)', `Proximal phalanx (P1, long pastern bone), ${HIND}`] },
  hpas: { base: `Proximal phalanx (P1, long pastern bone), ${HIND}`, noun: 'proximal phalanx (P1), hindlimb', f: 1, open: true, joint: ['proximal interphalangeal joint (pastern)', `Middle phalanx (P2, short pastern bone), ${HIND}`] },
  hhoof: { base: `Distal phalanx (P3, coffin bone), ${HIND}`, noun: 'distal phalanx (P3, coffin bone), hindlimb', f: .72 },
};

// Trunk and head. Paired bones take their side from where the contact was.
const AXIAL = {
  nose: { bone: 'Skull (cranium and facial bones)', noun: 'nasal and incisive bones', f: .95 },
  head: { bone: 'Skull (cranium and facial bones)', noun: 'skull (facial crest and maxilla)', f: .68 },
  neck3: { bone: 'Axis (C2)', noun: 'axis (C2)', f: .5, grave: true },
  neck2: { bone: 'Cervical vertebra C4', noun: 'cervical vertebra C4', f: .5, grave: true },
  neck1: { bone: 'Cervical vertebra C6', noun: 'cervical vertebra C6', f: .52, grave: true },
  chest: { ribs: [4, 8], dorsal: 'Thoracic vertebra T5', noun: 'dorsal spinous processes, T5', f: .9 },
  up: { bone: 'Thoracic vertebra T12', spine: ['Thoracic vertebra T', 8, 16], noun: 'dorsal spinous process, T12', f: .7 },
  body: { ribs: [10, 14], f: .9 },
  side: { ribs: [11, 15], f: .9 },
  opposite: { ribs: [11, 15], f: .9 },
  loin: { bone: 'Lumbar vertebra L3', spine: ['Lumbar vertebra L', 1, 5], noun: 'transverse processes, L3', f: .62 },
  hips: { coxae: true, dorsal: 'Sacrum (fused sacral vertebrae)', f: .86 },
  tail0: { bone: 'Caudal vertebra Cd2', noun: 'caudal vertebra Cd2', f: .45 },
  tail1: { bone: 'Caudal vertebra Cd5', noun: 'caudal vertebra Cd5', f: .4 },
};

// Short bones of the knee and hock: what a landing or a knee into a wall breaks
// there is a chip or a slab off one of them, never an open fracture.
const CARPAL = ['Third carpal bone', 'Radial carpal bone', 'Intermediate carpal bone', 'Third carpal bone', 'Ulnar carpal bone', 'Fourth carpal bone'];
const TARSAL = ['Talus', 'Central tarsal bone', 'Third tarsal bone', 'Calcaneus (with tuber calcanei)', 'Fourth tarsal bone'];
const lower = s => s.replace(/^[A-Z]/, c => c.toLowerCase()).replace(/ \(with tuber calcanei\)/, '');

// A landing on a hoof loads the whole column above it. Where it gives is the
// usual: long pastern and cannon most often, then the knee (hock) and the long
// bone above it. Legs take some of it: the score is the impact less what the
// joints absorb in a normal landing.
const COLUMN = {
  fore: ['pas', 'can', 'carpus', 'pas', 'rad', 'can', 'carpus'],
  hind: ['hpas', 'hcan', 'tarsus', 'tib', 'hcan', 'tarsus'],
};
const SHORT = { carpus: { list: CARPAL, part: 'can', f: .98, joint: 'carpus' }, tarsus: { list: TARSAL, part: 'hcan', f: .96, joint: 'hock' } };

function short(kind, side, hit, score) {
  const s = SHORT[kind], bone = s.list[pick(hit.dv * 3.7 + hit.t, s.list.length)];
  let k = grade(score, {});
  if (!k) return null;
  const noun = `${side} ${lower(bone)}`;
  const label = k === 'contusion' ? `Contusion, ${side} ${s.joint}` : k === 'fissure' ? `Chip fracture, ${noun}` :
    k === 'fracture' ? `Slab fracture, ${noun}` : `Comminuted fracture, ${noun}`;
  return { bone: sided(bone, side), kind: k, side, part: s.part + (side === 'right' ? 'R' : 'L'), score, label, t: hit.t };
}

function column(hit, hind, L) {
  const side = L === 'R' ? 'right' : 'left', list = COLUMN[hind ? 'hind' : 'fore'];
  const seg = list[pick(hit.dv * 5.3 + hit.t * 11, list.length)];
  const score = Math.max(0, hit.dv - 1.6) * 1.12;
  if (SHORT[seg]) return short(seg, side, hit, score);
  return classify({ ...hit, name: seg + L, dv: score / LIMB[seg].f, fall: false });
}

// Fragility when the trunk meets the ground from a height (falls only): the
// spine and the femur's neck take a vertical blow worse than a sideways one.
const FALL = { up: .86, loin: .82, hips: .95, fem: .8, neck1: .6, neck2: .58, neck3: .55 };

export const KINDS = ['contusion', 'fissure', 'fracture', 'comminuted', 'open fracture'];
const RANK = { contusion: 1, sprain: 1, fissure: 2, luxation: 3, fracture: 3, comminuted: 4, 'open fracture': 5 };
export const rank = i => RANK[i.label?.startsWith('Sprain') ? 'sprain' : i.kind] || 0;

// Score thresholds (dv × fragility, m/s): contusion, fissure, fracture,
// comminuted, open. A gallop into a wall is ~11 m/s at the struck part.
const T = [4, 5.8, 7.6, 9.6, 11.6];

function grade(score, part) {
  let k = -1;
  for (let i = 0; i < T.length; i++) if (score >= T[i]) k = i;
  if (k < 0) return null;
  if (k === 4 && !part.open) k = 3;
  return KINDS[k];
}

// The side a contact was on: the correction pushes the body away from the
// surface, so the struck side is against it.
function sideOf(hit) {
  const r = hit.right, n = hit.n;
  if (!r || !n) return 'left';
  return -(n.x * r.x + n.y * r.y + n.z * r.z) >= 0 ? 'right' : 'left';
}

// A stable choice that doesn't change between frames for the same hit.
const pick = (x, k) => Math.floor(Math.abs(x) * 97.31) % k;

function cap(s) { return s[0].toUpperCase() + s.slice(1); }

export function classify(hit) {
  // Falls: a hoof or pastern meeting the ground end-on.
  const end = hit.fall && hit.ground && hit.name.match(/^(h?)(hoof|pas)([LR])$/);
  if (end) return column(hit, !!end[1], end[3]);
  // The knee and the hock are the carpus and tarsus: the cannon's top end.
  const knee = hit.name.match(/^(h?)can([LR])$/);
  if (knee && pick(hit.dv * 2.9, 5) < (knee[1] ? 2 : 3))
    return short(knee[1] ? 'tarsus' : 'carpus', knee[2] === 'R' ? 'right' : 'left', hit, hit.dv * (knee[1] ? .92 : .96));
  const key = hit.name === 'tip' ? 'tail1' : /^tail[2-4]$/.test(hit.name) ? 'tail1' : hit.name;
  const limb = key.match(/^(scap|hum|rad|can|pas|hoof|fem|tib|hcan|hpas|hhoof)([LR])$/);
  if (limb) {
    const part = LIMB[limb[1]], side = limb[2] === 'R' ? 'right' : 'left';
    const foot = /^(hoof|pas|hhoof|hpas)$/.test(limb[1]) && hit.ground && !hit.fall;
    const score = hit.dv * (hit.fall && hit.ground && FALL[limb[1]] || part.f) * (foot ? .55 : 1);
    let kind = grade(score, part);
    if (!kind) return null;
    // Some of the energy at a joint segment goes into the joint instead:
    // a sprain where a fissure would be, a luxation where a fracture would be.
    if (part.joint && pick(hit.dv, 3) === 0 && (kind === 'fissure' || kind === 'fracture')) {
      const [joint, bone] = part.joint;
      const sprain = kind === 'fissure';
      return {
        bone: sided(bone, side), kind: sprain ? 'contusion' : 'luxation', side, part: key, score, joint: true,
        label: `${sprain ? 'Sprain' : 'Luxation'}, ${side} ${joint}`, t: hit.t,
      };
    }
    const label = kind === 'contusion' ? `Contusion, ${side} ${part.noun}` :
      kind === 'fissure' ? `Fissure fracture, ${side} ${part.noun}` :
      kind === 'comminuted' ? `Comminuted fracture, ${side} ${part.noun}` :
      kind === 'open fracture' ? `Open (compound) fracture, ${side} ${part.noun}` :
      `Fracture, ${side} ${part.noun}`;
    return { bone: sided(part.base, side), kind, side, part: key, score, label, grave: (!!part.grave && RANK[kind] >= 3) || kind === 'open fracture' || ((key.startsWith('fem') || key.startsWith('hum') || key.startsWith('rad') || key.startsWith('tib')) && RANK[kind] >= 4), t: hit.t };
  }
  const part = AXIAL[key === 'tail2' ? 'tail1' : key];
  if (!part) return null;
  const score = hit.dv * (hit.fall && hit.ground && FALL[key] || part.f);
  let kind = grade(score, part);
  if (!kind) return null;
  const side = sideOf(hit);
  let bone = part.bone, noun = part.noun, sideOut = null;
  if (part.ribs) {
    // The dorsal contact on the withers is the spinous processes; a lateral
    // one is the ribs under it.
    const upward = hit.n && hit.n.y < -.6;
    if (upward && part.dorsal) { bone = part.dorsal; noun = part.noun; }
    else {
      const [a, b] = part.ribs, n = a + pick(hit.dv, b - a + 1);
      bone = `Rib ${n}, ${side} (${n <= 8 ? 'sternal (true) rib' : 'asternal (false) rib'})`;
      noun = `rib ${n}`; sideOut = side;
      if (kind === 'fissure') kind = 'fracture';   // ribs: there is no useful fissure line item
    }
  } else if (part.coxae) {
    // Sat down from a height: the sacrum or the pelvis takes it.
    const seat = hit.fall && hit.ground ? pick(hit.dv * 4.1, 3) : 3;
    if (hit.n && hit.n.y < -.6 || seat === 0) { bone = part.dorsal; noun = 'sacrum'; }
    else { bone = sided('Os coxae (hip bone: ilium, ischium, pubis)', side); noun = seat < 3 ? 'pelvis (ilial shaft)' : 'tuber coxae'; sideOut = side; }
  } else if (part.spine) {
    const [base, a, b] = part.spine, n = a + pick(hit.dv * 1.7, b - a + 1);
    bone = `${base}${n}`; noun = part.noun.replace(/\d+$/, n);
  }
  if (kind === 'open fracture') kind = 'comminuted';
  const label = kind === 'contusion' ? (sideOut ? `Contusion, ${noun}, ${sideOut}` : `Contusion, ${noun}`) :
    (kind === 'fissure' ? 'Fissure fracture, ' : kind === 'comminuted' ? 'Comminuted fracture, ' : 'Fracture, ') +
    (sideOut ? `${noun}, ${sideOut}` : noun);
  return { bone, kind, side: sideOut, part: key, score, label: cap(label), grave: !!part.grave && RANK[kind] >= 3, t: hit.t };
}

// Worst finding per bone, worst first. Minor bruises past the first few are
// folded into one line by the bill.
// Loads carried through the crash. vb (from ragdoll.js) is how fast the trunk was still moving toward the part
// that had just stopped. A stopped head with ~400 kg of trunk still coming is a cervical injury (a wall at a gallop,
// a somersault onto the head); a planted hoof with the trunk still coming over it loads the leg's column.
// These are added to the direct contacts; the worst finding per bone wins as before.
function carried(h) {
  const vb = h.vb || 0;
  if (vb < 3) return [];
  if (/^(head|nose)$/.test(h.name)) {
    // Head into a wall: the mid neck buckles (C3-C5); head into the ground from above: the upper neck (C1-C2).
    const seg = h.ground ? 'neck3' : 'neck2';
    // Neck fragility is .5 per unit of direct contact; a carried load scores ~.95 per m/s of trunk speed:
    // gallop (~11 m/s) comminuted, fast canter (~8.5) fracture, slow canter (~6.5) fissure.
    return [{ ...h, name: seg, dv: vb * 1.9, carried: true }];
  }
  if (/^neck\d$/.test(h.name)) return [{ ...h, dv: Math.max(h.dv, vb * 1.8), carried: true }];
  const hoof = h.name.match(/^(h?)(hoof|pas)([LR])$/);
  if (hoof) return [{ ...h, fall: true, ground: true, dv: vb * .85, carried: true }];
  return [];
}

export function assess(hits) {
  const by = new Map();
  for (const h of hits.flatMap(h => [h, ...carried(h)])) {
    const i = classify(h);
    if (!i) continue;
    const old = by.get(i.bone);
    if (!old || rank(i) > rank(old) || rank(i) === rank(old) && i.score > old.score) by.set(i.bone, i);
  }
  return [...by.values()].sort((a, b) => rank(b) - rank(a) || b.score - a.score);
}

// The shape the X-ray module takes, nothing else.
export const forXray = list => list.map(({ bone, kind, side }) => ({ bone, kind, side }));
