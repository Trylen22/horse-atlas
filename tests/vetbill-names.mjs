// node tests/vetbill-names.mjs : every bone the injury model can emit exists in data/bones.json
import { readFileSync } from 'fs';
const { classify, assess } = await import('data:text/javascript,' + encodeURIComponent(readFileSync(new URL('../injuries.js', import.meta.url), 'utf8')));
const names = new Set(JSON.parse(readFileSync(new URL('../data/bones.json', import.meta.url))).bones.map(b => b.name));
const keys = ['nose','head','neck1','neck2','neck3','chest','up','body','side','opposite','loin','hips','tail0','tail1','tail2','tail3','tail4','tip'];
for (const s of 'LR') for (const p of ['scap','hum','rad','can','pas','hoof','fem','tib','hcan','hpas','hhoof']) keys.push(p + s);
const seen = new Set(), kinds = new Set(); let bad = 0, n = 0;
for (const name of keys) for (let dv = 2; dv < 16; dv += .013) for (const ny of [-1, 0, 1]) for (const rx of [-1, 1]) {
  const i = classify({ name, dv, t: 0, n: { x: 1, y: ny, z: 0 }, right: { x: rx, y: 0, z: 0 } });
  if (!i) continue; n++;
  kinds.add(i.kind);
  if (!names.has(i.bone)) { bad++; if (!seen.has(i.bone)) console.log('MISSING', name, i.bone); }
  seen.add(i.bone);
  if (!['left','right',null].includes(i.side)) throw Error('side ' + i.side);
  if (!['contusion','fissure','fracture','comminuted','open fracture','luxation'].includes(i.kind)) throw Error('kind ' + i.kind);
}
console.log(n, 'findings,', seen.size, 'distinct bones,', [...kinds].join(', '));
const sample = assess([{ name: 'canL', dv: 11, t: 0, n: { x: 1, y: 0, z: 0 } }, { name: 'side', dv: 7, t: .4, n: { x: 0, y: 1, z: 0 }, right: { x: 0, y: -1, z: 0 } }, { name: 'nose', dv: 9, t: .2 }]);
for (const i of sample) console.log(' ', i.label, '|', i.bone, '|', i.kind, '|', i.side);
if (bad) { console.log(bad, 'bad'); process.exit(1); }
