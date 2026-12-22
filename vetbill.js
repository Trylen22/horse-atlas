// The Vet Bill: prices a wreck, shows the invoice, keeps the five most
// expensive (Vet bills in the ≡ menu) and pins the top three on the barn door.
// The invoice is the yellow copy torn off a carbon invoice pad: printed form in
// green, line items typed, the note in ballpoint.
import * as T from 'three';
import { rank } from './injuries.js';

const KEY = 'horseAtlasVetBills';
const money = n => '$' + Math.round(n).toLocaleString('en-US');

// Treatment and fee for one finding (US large-animal prices, roughly).
function treat(i) {
  const p = i.part || '', k = i.kind, sprain = i.label.startsWith('Sprain');
  const limb = /^(rad|can|pas|tib|hcan|hpas)/.test(p), hoof = /hoof/.test(p);
  if (k === 'contusion') return sprain ? [240, 'Exam, standing wraps, stall rest 10 d'] :
    /^(nose|head)$/.test(p) ? [140, 'Exam, cold compress, oral phenylbutazone'] :
    [110, 'Exam, cold hosing, phenylbutazone 5 d'];
  if (k === 'luxation') return /^fem/.test(p) ? [4200, 'Closed reduction attempt under general anesthesia'] :
    [2450, 'Closed reduction under general anesthesia, splint'];
  if (k === 'fissure') return [860, 'Radiographs, 4 views; stall rest 45 d, recheck films'];
  let fee, how;
  if (/^(nose|head)$/.test(p)) { fee = 2900; how = 'Wire fixation of facial fragments, standing sedation'; }
  else if (/^(chest|body|side|opposite)$/.test(p)) { fee = 520; how = 'Ultrasound of thorax, analgesia, rest 6 wk'; }
  else if (p === 'up') { fee = 900; how = 'Rest 3 mo, recheck radiographs'; }
  else if (p === 'hips') { fee = 1150; how = 'Rest 3 mo, follow-up ultrasound'; }
  else if (/^(neck|loin)/.test(p)) { fee = 4400; how = 'Referral: CT and neurological exam'; }
  else if (/^tail/.test(p)) { fee = 320; how = 'Tail wrap, rest'; }
  else if (/^scap/.test(p)) { fee = 1650; how = 'Conservative management, stall rest 4 mo'; }
  else if (/^(hum|fem)/.test(p)) { fee = 14800; how = 'Referral to university hospital, consultation'; }
  else if (hoof) { fee = 1400; how = 'Bar shoe with clips, stall rest 6 mo'; }
  else if (/^(rad|tib)/.test(p)) { fee = 11400; how = 'Dual plate fixation, referral surgery'; }
  else { fee = 5850; how = 'Lag screw repair under general anesthesia, cast'; }
  if (k === 'comminuted') { fee *= 1.6; how += '; CT for fragment planning'; }
  if (k === 'open fracture') { fee = fee * 1.6 + 2300; how = 'Wound debridement, regional limb perfusion; ' + how.toLowerCase(); }
  return [Math.round(fee / 10) * 10, how];
}

function note(b, best) {
  const worst = b.items[0], kinds = new Set(b.items.map(i => i.kind));
  if (b.items.some(i => i.grave)) return "I'm legally required to say we'd normally have a conversation here.";
  if (kinds.has('open fracture')) return 'He tried to stand on it before I had the splint on. Keep him in.';
  if (b.mill) return b.millBefore ? 'Gus called before you did.' : 'Please stop riding into the mill.';
  if (b.trough) return 'The trough is for drinking out of.';
  if (b.fall >= 6) return "Dale says the course isn't finished. I told him I could tell.";
  if (b.fall >= 2.5) return `He came down ${b.fall} m. They aren't built for that.`;
  if (best > 0 && b.total > best) return "This one I'm framing.";
  if (b.total > 15000) return "I've started a payment plan for you.";
  if (b.jump) return 'The rail is there so he goes over it. Look at it first.';
  if (b.night) return 'It was dark. I would like to know why you were galloping.';
  if (worst && /^(nose|head)$/.test(worst.part) && rank(worst) >= 3) return "He'll eat. He won't enjoy it for a week.";
  if ([...kinds].every(k => k === 'contusion')) return "He's fine. You're the one I'm worried about.";
  if (worst && rank(worst) >= 3) return "Keep him in. I'll be back Thursday to look at it again.";
  return 'Hand-walk him ten minutes a day. You, I would keep off him.';
}

// "9 contusions, 2 fissures; limbs, neck and ribs"
function summary(list) {
  const count = {}, where = new Set();
  for (const i of list) {
    const k = i.label.startsWith('Sprain') ? 'sprain' : i.kind === 'open fracture' ? 'open fracture' : i.kind === 'comminuted' ? 'fracture' : i.kind;
    count[k] = (count[k] || 0) + 1;
    where.add(/^(nose|head)$/.test(i.part) ? 'head' : /^neck/.test(i.part) ? 'neck' : /^(chest|body|side|opposite|up)$/.test(i.part) ? 'ribs' :
      /^(hips|loin|tail)/.test(i.part) ? 'hindquarters' : 'limbs');
  }
  const plural = { contusion: 'contusions', fissure: 'fissures', fracture: 'fractures', sprain: 'sprains', luxation: 'luxations', 'open fracture': 'open fractures' };
  const parts = Object.entries(count).map(([k, n]) => n + ' ' + (n > 1 ? plural[k] : k));
  const w = [...where];
  return parts.join(', ') + '; ' + (w.length > 1 ? w.slice(0, -1).join(', ') + ' and ' + w.at(-1) : w[0]);
}

export function price(wreck, saved = load()) {
  const { injuries, night, mill, millPart, jump, impact, fall, trough } = wreck;
  // Five findings at most get their own line, worst first; the rest are one.
  const main = injuries.slice(0, 5), minor = injuries.slice(5);
  const items = main.map(i => {
    const [fee, detail] = treat(i);
    return { label: i.label, bone: i.bone, kind: i.kind, side: i.side, part: i.part, grave: !!i.grave, fee, detail };
  });
  if (minor.length) items.push({ label: minor.length > 1 ? `Further findings, ${minor.length} sites` : minor[0].label, bone: minor[0].bone, kind: minor[0].kind,
    side: minor[0].side, part: minor[0].part, fee: minor.reduce((s, i) => s + Math.min(treat(i)[0], 900), 0),
    detail: minor.length > 1 ? summary(minor) : treat(minor[0])[1] });
  const fees = [[night ? 'Emergency farm call, after hours' : 'Emergency farm call', night ? 325 : 185, '']];
  // Prognosis from the worst finding. Grave: a fractured neck, an open long-bone fracture, a shattered femur,
  // humerus, radius or tibia. Those horses are put down; the bill says so.
  const grave = items.some(i => i.grave);
  const worst = Math.max(0, ...items.map(i => rank(i)));
  const prognosis = grave ? 'Grave' : worst >= 4 || items.filter(i => rank(i) >= 3).length >= 2 ? 'Poor' : worst >= 3 ? 'Guarded' : 'Good';
  if (grave) fees.push(['Euthanasia', 250, 'Pentobarbital, IV, after sedation'], ['Carcass removal', 300, 'Rendering service, same day']);
  if (items.some(i => rank(i) >= 2)) fees.push(['Sedation', 95, 'Detomidine and butorphanol, IV']);
  const rest = Math.max(0, ...items.map(i => ({ fissure: 14, fracture: 21, luxation: 14, comminuted: 30, 'open fracture': 30 })[i.kind] || 0));
  if (rest && !grave) fees.push([`Hospital stall and bandage changes, ${rest} d`, rest * 48, '']);
  const subtotal = items.reduce((s, i) => s + i.fee, 0) + fees.reduce((s, f) => s + f[1], 0);
  const damage = mill ? Math.round((480 + impact * 160) / 10) * 10 : 0;
  const b = {
    id: Date.now().toString(36), no: 4100 + (saved.count || 0) + 17, date: new Date().toISOString(),
    items, fees, subtotal, grave, prognosis, mill: !!mill, millBefore: !!saved.mill, jump: !!jump, night: !!night,
    fall: Math.round((fall || 0) * 10) / 10, trough: !!trough,
    damage: mill ? ['Gus Varga, property damage', damage, millPart || 'Mill'] : null,
    total: subtotal + damage,
  };
  b.note = note(b, saved.bills.length ? saved.bills[0].total : 0);
  return b;
}

/* storage: the five most expensive, plus a running count for the invoice number */
export function load() {
  try {
    const j = JSON.parse(localStorage.getItem(KEY));
    if (j && Array.isArray(j.bills)) return j;
  } catch (e) {}
  return { bills: [], count: 0, mill: false };
}
export function keep(b) {
  const s = load();
  s.count = (s.count || 0) + 1;
  if (b.mill) s.mill = true;
  s.bills = [...s.bills.filter(x => x.id !== b.id), b].sort((a, c) => c.total - a.total).slice(0, 5);
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
  return s;
}

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const dateText = iso => new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

/* the invoice on screen */
export function createBills({ openAtlas, sound }) {
  const root = document.createElement('div');
  root.id = 'vetBill'; root.hidden = true;
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Vet bill');
  document.body.append(root);
  let done = null;

  function close() {
    if (root.hidden) return;
    root.hidden = true; root.innerHTML = '';
    const d = done; done = null; d?.();
  }
  root.addEventListener('click', e => {
    const line = e.target.closest('[data-bone]');
    if (line) { e.stopPropagation(); const bone = line.dataset.bone; close(); openAtlas(bone); return; }
    if (e.target.closest('[data-back]')) { e.stopPropagation(); list(); return; }
    close();
  });
  addEventListener('keydown', e => {
    if (root.hidden) return;
    if (e.key === 'Escape' || e.code === 'Space' || e.key === 'Enter' && !e.target.closest?.('#vetBill button')) {
      e.preventDefault(); e.stopImmediatePropagation(); close();
    }
    // Asking him to move puts a fresh bill away too, once there has been time to see it.
    else if (shownAt && !e.repeat && performance.now() - shownAt > 900 && /^(Key[WASD]|Arrow\w+|Digit[1-5])$/.test(e.code)) close();
  }, true);

  let shownAt = 0;   // when a fresh bill came up; 0 for one being reread
  function paper(b) {
    const rows = b.items.map((i, k) => `
      <li><span class="n">${k + 1}</span><button class="what" data-bone="${esc(i.bone)}" title="See it in Examine">${esc(i.label)}</button>
        <span class="amt">${money(i.fee)}</span><span class="how">${esc(i.detail)}</span></li>`).join('');
    const fees = b.fees.map(([what, fee, how], k) => `
      <li><span class="n">${b.items.length + k + 1}</span><span class="what">${esc(what)}</span>
        <span class="amt">${money(fee)}</span>${how ? `<span class="how">${esc(how)}</span>` : ''}</li>`).join('');
    return `
      <article class="slip">
        <header>
          <div class="who"><h2>R. Reyes, DVM</h2><p>Valley Large Animal<br>Farm calls day and night</p></div>
          <p class="no">No. <b>${String(b.no).padStart(5, '0')}</b></p>
        </header>
        <dl><dt>Date</dt><dd>${dateText(b.date)}</dd><dt>Patient</dt><dd>Bay horse, adult</dd><dt>Client</dt><dd>Rider, same as last time</dd></dl>
        <div class="cols"><span>Description</span><span>Amount</span></div>
        <ol>${rows}${fees}</ol>
        ${b.prognosis ? `<p class="sum prognosis"><span>Prognosis</span><span class="amt">${b.prognosis}</span></p>` : ''}
        <p class="sum"><span>Subtotal</span><span class="amt">${money(b.subtotal)}</span></p>
        ${b.damage ? `<p class="sum dmg"><span>${esc(b.damage[0])}<small>${esc(b.damage[2])}</small></span><span class="amt">${money(b.damage[1])}</span></p>` : ''}
        <p class="sum total"><span>Total due</span><span class="amt">${money(b.total)}</span></p>
        <p class="ink">${esc(b.note)}<span class="sig">R.R.</span></p>
      </article>`;
  }

  function show(b, { reread = false } = {}) {
    close();
    root.className = '';
    root.innerHTML = paper(b) + `<p class="act">${reread ? '<button data-back>All bills</button>' : ''}<span>Tap a line to see the bone</span><button class="shut">Close</button></p>`;
    root.hidden = false;
    sound?.('paper', .1);
    root.querySelector('.shut').focus({ preventScroll: true });
    shownAt = reread ? 0 : performance.now();
    return new Promise(r => { done = r; });
  }

  function list() {
    close(); shownAt = 0;
    const { bills } = load();
    root.className = 'list';
    root.innerHTML = `<section class="wall"><h2>Vet bills</h2>${bills.length ? '<p>The five most expensive, most expensive first.</p>' :
      '<p>No bills yet. A hard fall at a canter or faster gets one.</p>'}<ul>${bills.map((b, k) => `
      <li><button data-k="${k}"><span class="d">${dateText(b.date)}</span><span class="t">${money(b.total)}</span>
      <span class="w">${esc(b.items[0]?.label || '')}</span></button></li>`).join('')}</ul>
      <button class="shut">Close</button></section>`;
    root.hidden = false;
    root.querySelectorAll('[data-k]').forEach(btn => btn.addEventListener('click', e => {
      e.stopPropagation(); show(bills[+btn.dataset.k], { reread: true });
    }));
    root.querySelector('.wall').addEventListener('click', e => { if (!e.target.closest('.shut')) e.stopPropagation(); });
    (root.querySelector('[data-k]') || root.querySelector('.shut')).focus({ preventScroll: true });
    return new Promise(r => { done = r; });
  }

  return { show, list, close, get open() { return !root.hidden; } };
}

/* the same invoice drawn on a canvas, for the barn door */
const PAPER = '#f1e3a4', FORM = '#2f6b55', TYPE = '#1d1c1a', STAMP = '#a3324a', PEN = '#24418f';
function wrap(ctx, text, x, y, w, lh, max = 3) {
  const words = text.split(' '); let line = '', n = 0;
  for (const word of words) {
    const t = line ? line + ' ' + word : word;
    if (ctx.measureText(t).width > w && line) { ctx.fillText(line, x, y + n * lh); line = word; if (++n >= max) return n; }
    else line = t;
  }
  if (line) ctx.fillText(line, x, y + n++ * lh);
  return n;
}
export function drawBill(canvas, b) {
  const W = canvas.width, H = canvas.height, ctx = canvas.getContext('2d'), u = W / 400;
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
  // fibres and a little foxing
  for (let i = 0; i < 900; i++) { ctx.fillStyle = `rgba(120,96,40,${Math.random() * .05})`; ctx.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 3 * u, 1); }
  ctx.fillStyle = '#d9c886'; for (let x = 8 * u; x < W; x += 14 * u) { ctx.beginPath(); ctx.arc(x, 0, 3 * u, 0, 7); ctx.fill(); }
  ctx.fillStyle = FORM; ctx.font = `${26 * u}px Georgia, serif`; ctx.fillText('R. Reyes, DVM', 20 * u, 44 * u);
  ctx.font = `italic ${12 * u}px Georgia, serif`; ctx.fillText('Valley Large Animal', 20 * u, 62 * u);
  ctx.fillStyle = STAMP; ctx.font = `bold ${15 * u}px "Courier New", monospace`; ctx.textAlign = 'right';
  ctx.fillText('No. ' + String(b.no).padStart(5, '0'), W - 18 * u, 40 * u);
  ctx.fillStyle = TYPE; ctx.font = `${11 * u}px "Courier New", monospace`; ctx.fillText(dateText(b.date), W - 18 * u, 60 * u);
  ctx.textAlign = 'left';
  ctx.strokeStyle = FORM; ctx.lineWidth = 1.2 * u;
  ctx.beginPath(); ctx.moveTo(18 * u, 76 * u); ctx.lineTo(W - 18 * u, 76 * u); ctx.stroke();
  let y = 98 * u;
  const lines = [...b.items.map(i => [i.label, i.fee]), ...b.fees.map(f => [f[0], f[1]])];
  if (b.damage) lines.push([b.damage[0], b.damage[1]]);
  for (const [k, [what, fee]] of lines.entries()) {
    if (y > H - 120 * u) { ctx.fillStyle = TYPE; ctx.fillText(`+ ${lines.length - k} more`, 40 * u, y); y += 20 * u; break; }
    ctx.fillStyle = FORM; ctx.font = `${10 * u}px Georgia, serif`; ctx.fillText(String(k + 1), 20 * u, y);
    ctx.fillStyle = TYPE; ctx.font = `${12.5 * u}px "Courier New", monospace`;
    ctx.textAlign = 'right'; ctx.fillText(money(fee), W - 18 * u, y); ctx.textAlign = 'left';
    const n = wrap(ctx, what, 38 * u, y, W - 140 * u, 15 * u, 2);
    y += (n * 15 + 8) * u;
    ctx.strokeStyle = 'rgba(47,107,85,.35)'; ctx.lineWidth = .8 * u;
    ctx.beginPath(); ctx.moveTo(18 * u, y - 13 * u); ctx.lineTo(W - 18 * u, y - 13 * u); ctx.stroke();
  }
  ctx.strokeStyle = FORM; ctx.lineWidth = 1.2 * u;
  ctx.beginPath(); ctx.moveTo(W * .5, y - 4 * u); ctx.lineTo(W - 18 * u, y - 4 * u); ctx.stroke();
  ctx.fillStyle = TYPE; ctx.font = `bold ${17 * u}px "Courier New", monospace`; ctx.textAlign = 'right';
  ctx.fillText(money(b.total), W - 18 * u, y + 18 * u);
  ctx.fillStyle = FORM; ctx.font = `italic ${12 * u}px Georgia, serif`; ctx.fillText('Total due', W - 120 * u, y + 17 * u);
  ctx.textAlign = 'left';
  ctx.save(); ctx.translate(26 * u, Math.min(H - 70 * u, y + 56 * u)); ctx.rotate(-.035);
  ctx.fillStyle = PEN; ctx.font = `${21 * u}px Caveat, "Segoe Print", "Bradley Hand", "Marker Felt", "Comic Sans MS", cursive`;
  wrap(ctx, b.note, 0, 0, W - 56 * u, 22 * u, 3);
  ctx.restore();
}

// Three bills pinned on the open left barn door, facing the paddock.
export function createWall(scene) {
  const group = new T.Group(); group.name = 'Vet bills on the barn door';
  scene.add(group);
  const sheets = [0, 1, 2].map(k => {
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 680;
    const tex = new T.CanvasTexture(canvas); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
    const m = new T.Mesh(new T.PlaneGeometry(.3, .4), new T.MeshStandardMaterial({ map: tex, roughness: .92, side: T.DoubleSide }));
    // the left door: world x -12.09, front face z -25.69 (stable at -9,0,-26)
    m.position.set(-12.09 + (k - 1) * .62, 1.62 + [.04, -.03, .02][k], -25.655 + k * .001);
    m.rotation.z = [.05, -.03, .02][k];
    m.castShadow = false; m.receiveShadow = true;
    const pin = new T.Mesh(new T.SphereGeometry(.012, 8, 6), new T.MeshStandardMaterial({ color: 0x9c2b25, roughness: .4 }));
    pin.position.set(.1, .188, .008); m.add(pin);
    m.visible = false; group.add(m);
    return { m, canvas, tex };
  });
  function update(bills = load().bills) {
    sheets.forEach((s, k) => {
      const b = bills[k];
      s.m.visible = !!b;
      if (b) { drawBill(s.canvas, b); s.tex.needsUpdate = true; }
    });
  }
  update();
  if (document.fonts?.ready) document.fonts.ready.then(() => update());
  return { update, group };
}
