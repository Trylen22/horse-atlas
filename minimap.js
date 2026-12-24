// The valley map. A small north-up minimap follows the player; M (or a tap on it) opens the whole valley.
// Ground he has not been near stays under fog, so the map fills in as he explores and shows how much is left.
// The picture is painted once from valley.js (height, water, forest, meadow, trails), a few rows per idle slice.
import { snow } from './snow.js';
export const NAMES = {
  farm: 'Home Farm', mill: 'Old Mill', homestead: 'Abandoned Homestead', orchard: 'Orchard Hill',
  meadow: 'Wildflower Meadow', lake: 'Juniper Lake', creek: 'Willow Creek', forest: 'Old Pine Forest',
  lookout: 'Lookout Ruins', falls: 'Cascade Falls', hidden: 'Hidden Valley', upper: 'Upper Meadow', ridge: 'Granite Ridge',
  westFord: 'West Ford', southFord: 'South Ford', northFord: 'North Ford',
  church: 'Valley Church', pump: 'Windpump Pasture', siding: 'The Siding', mine: 'Old Mine', camp: 'Swing Oak Camp',
  boathouse: 'The Boathouse', fold: 'The Sheepfold'
};
const CX = 0, CZ = -1170, HALF = 1620;          // the square of world the map covers, metres (north is -Z)
const N = 512, FOG = 96, CELL = 2 * HALF / FOG;  // map pixels; fog cells (about 34 m each)
const DARK = '#12151b', PAPER = '#fff', LAMP = '#ffd98a';
const SIGHT = 150, STORE = 'horseAtlasFog1', FOUND = 'horseAtlasPlaces1';

export function createMinimap(region, host) {
  if (!region) return { update() {}, hide() {}, toggle() {} };
  const px = (x) => (x - CX + HALF) / (2 * HALF) * N, pz = (z) => (z - CZ + HALF) / (2 * HALF) * N;

  // ---------- the painted valley ----------
  const land = document.createElement('canvas'); land.width = land.height = N;
  const lg = land.getContext('2d'), img = lg.createImageData(N, 8);
  let row = 0, painting = false, white;
  function paint() { if (painting) return; painting = true; white = snow.on; row = 0; later(paintRows); }
  const inside = (x, z) => z < 298 && x > region.gorge(z) + 25 && x < region.east(z) && z > region.north(x);
  function paintRows() {
    const d = img.data, step = 2 * HALF / N;
    for (let j = 0; j < 8; j++) for (let i = 0; i < N; i++) {
      const x = CX - HALF + (i + .5) * step, z = CZ - HALF + (row + j + .5) * step, o = (j * N + i) * 4;
      const h = region.height(x, z), lit = region.height(x - step, z - step) - region.height(x + step, z + step);
      let r, g, b;
      if (h < -1) { r = 74; g = 146; b = 178; }                                   // water
      else {
        const f = Math.min(1, Math.max(0, region.forest(x, z))), m = Math.min(1, Math.max(0, region.meadow(x, z)));
        const rock = Math.min(1, Math.max(0, (h - 70) / 130));
        r = 146 + 48 * m - 92 * f; g = 178 + 14 * m - 58 * f; b = 92 - 10 * m - 18 * f;
        if (snow.on) {                                                             // under snow: white fields, dark woods, blue in the hollows
          const w = .90 - .42 * f; r += (232 - r) * w; g += (238 - g) * w; b += (246 - b) * w;
        }
        r += (176 - r) * rock; g += (172 - g) * rock; b += (166 - b) * rock;
        const s = 1 + Math.max(-.32, Math.min(.32, lit * .035));                   // light from the north-west
        r *= s; g *= s; b *= s;
      }
      if (!inside(x, z)) { r = r * .42 + 30; g = g * .42 + 34; b = b * .42 + 40; }  // beyond the valley
      d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
    }
    lg.putImageData(img, 0, row); row += 8;
    if (row < N) later(paintRows); else { trails(); dirty = true; painting = false; if (white !== snow.on) paint(); }
  }
  const later = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 400 }) : f => setTimeout(f, 30);
  function trails() {
    lg.lineJoin = lg.lineCap = 'round'; 
    for (const [w, ink] of [[3.2, '#5b431fb0'], [1.6, '#f6e3b0']]) {               // a sandy track in an earth edge
      lg.lineWidth = w; lg.strokeStyle = ink;
      for (const path of region.trails) { lg.beginPath(); path.forEach(([x, z], i) => i ? lg.lineTo(px(x), pz(z)) : lg.moveTo(px(x), pz(z))); lg.stroke(); }
    }
    region.line.draw?.(lg, px, pz);                                               // the railway (train.js)
  }
  snow.heard(paint);                                                              // now, and again when the snow is turned on or off

  // ---------- fog: one bit per cell, kept between visits ----------
  const seen = new Uint8Array(FOG * FOG), fog = document.createElement('canvas'); fog.width = fog.height = FOG * 2;
  const fg = fog.getContext('2d');
  let explored = 0, dirty = true, saveIn = 0;
  const found = new Set();
  function redrawFog() {
    fg.globalCompositeOperation = 'source-over'; fg.fillStyle = DARK; fg.fillRect(0, 0, fog.width, fog.height);
    fg.globalCompositeOperation = 'destination-out';
    for (let k = 0; k < seen.length; k++) if (seen[k]) clear(k % FOG, (k / FOG) | 0);
  }
  function clear(u, v) {
    const x = (u + .5) * 2, y = (v + .5) * 2, g = fg.createRadialGradient(x, y, .4, x, y, 3.6);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    fg.fillStyle = g; fg.fillRect(x - 4, y - 4, 8, 8);
  }
  try {
    const raw = atob(localStorage.getItem(STORE) || '');
    for (let k = 0; k < seen.length && k >> 3 < raw.length; k++) if (raw.charCodeAt(k >> 3) & (1 << (k & 7))) { seen[k] = 1; explored++; }
    for (const name of JSON.parse(localStorage.getItem(FOUND) || '[]')) if (NAMES[name]) found.add(name);
  } catch (e) {}
  redrawFog();
  function persist() {
    let s = ''; for (let k = 0; k < seen.length; k += 8) { let b = 0; for (let i = 0; i < 8; i++) if (seen[k + i]) b |= 1 << i; s += String.fromCharCode(b); }
    try { localStorage.setItem(STORE, btoa(s)); localStorage.setItem(FOUND, JSON.stringify([...found])); } catch (e) {}
  }
  let lastU = -1, lastV = -1;
  function reveal(x, z) {
    const u = Math.floor((x - CX + HALF) / CELL), v = Math.floor((z - CZ + HALF) / CELL);
    if (u === lastU && v === lastV) return;
    lastU = u; lastV = v;
    const r = Math.ceil(SIGHT / CELL);
    fg.globalCompositeOperation = 'destination-out';
    for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
      const i = u + a, j = v + b;
      if (i < 0 || j < 0 || i >= FOG || j >= FOG || a * a + b * b > r * r || seen[i + j * FOG]) continue;
      seen[i + j * FOG] = 1; explored++; clear(i, j); dirty = true;
    }
    for (const name in region.places) {
      const [a, b] = region.places[name];
      if (!found.has(name) && Math.hypot(a - x, b - z) < SIGHT + 40) { found.add(name); dirty = true; toast(name); }
    }
  }
  // the share of the valley floor (inside the boundary) he has uncovered
  let floor = 0;
  for (let k = 0; k < seen.length; k++) if (inside(CX - HALF + (k % FOG + .5) * CELL, CZ - HALF + (((k / FOG) | 0) + .5) * CELL)) floor++;
  const share = () => {
    let n = 0;
    for (let k = 0; k < seen.length; k++) if (seen[k] && inside(CX - HALF + (k % FOG + .5) * CELL, CZ - HALF + (((k / FOG) | 0) + .5) * CELL)) n++;
    return Math.round(100 * n / floor);
  };

  // ---------- the two views ----------
  const el = document.createElement('div'); el.id = 'minimap';
  el.innerHTML = `<button id="mmSmall" aria-label="Open the valley map" aria-keyshortcuts="M" title="Valley map (M)"><canvas width="264" height="264"></canvas></button>
    <div id="mmBig" hidden role="dialog" aria-modal="true" aria-label="Valley map"><div id="mmSheet">
      <header><h2>The Valley</h2><p id="mmFacts"></p><button id="mmClose" aria-label="Close the map">Close <kbd>M</kbd></button></header>
      <canvas width="1024" height="1024"></canvas></div></div><div id="mmToast" aria-live="polite"></div>`;
  host.append(el);
  const small = el.querySelector('#mmSmall canvas').getContext('2d'), bigBox = el.querySelector('#mmBig');
  const big = bigBox.querySelector('canvas').getContext('2d'), facts = el.querySelector('#mmFacts'), toastEl = el.querySelector('#mmToast');
  let open = false, toastT = 0, from = null;
  const places = Object.keys(NAMES).length;
  function toast(name) {
    toastEl.replaceChildren(NAMES[name], Object.assign(document.createElement('small'), { textContent: `Found, ${found.size} of ${places} places` })); toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 3600);
  }
  function toggle(to = !open) {
    if (to === open) return;
    if (to) from = document.activeElement;
    open = to; bigBox.hidden = !open;
    if (open) closeBtn.focus({ preventScroll: true }); else if (from?.isConnected) from.focus({ preventScroll: true });
    if (open) { facts.textContent = `About 3 km across. ${found.size} of ${places} places found, ${share()}% of the valley uncovered.`; drawBig(); }
  }
  el.querySelector('#mmSmall').onclick = () => toggle(true);
  const closeBtn = el.querySelector('#mmClose');
  closeBtn.onclick = () => toggle(false);
  bigBox.addEventListener('keydown', e => { if (e.key === 'Tab') e.preventDefault(); });   // Close is the only stop in it
  bigBox.onclick = e => { if (e.target === bigBox) toggle(false); };

  let X = 0, Z = 0, YAW = 0;
  function arrow(g, x, y, size) {
    g.save(); g.translate(x, y); g.rotate(-YAW);
    g.beginPath(); g.moveTo(size, 0); g.lineTo(-size * .72, size * .62); g.lineTo(-size * .34, 0); g.lineTo(-size * .72, -size * .62); g.closePath();
    g.fillStyle = PAPER; g.strokeStyle = DARK; g.lineWidth = size * .42; g.lineJoin = 'round'; g.stroke(); g.fill(); g.restore();
  }
  function drawSmall() {
    const g = small, S = 264, span = 520, k = N / (2 * HALF);                // metres shown across the minimap
    const sx = px(X) - span * k / 2, sy = pz(Z) - span * k / 2, sw = span * k;
    g.save(); g.clearRect(0, 0, S, S);
    g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 3, 0, 7); g.clip();
    g.fillStyle = DARK; g.fillRect(0, 0, S, S);
    g.imageSmoothingEnabled = true;
    g.drawImage(land, sx, sy, sw, sw, 0, 0, S, S);
    const f = fog.width / N; g.drawImage(fog, sx * f, sy * f, sw * f, sw * f, 0, 0, S, S);
    for (const name of found) {
      const [a, b] = region.places[name], x = (px(a) - sx) / sw * S, y = (pz(b) - sy) / sw * S;
      g.beginPath(); g.arc(x, y, 7, 0, 7); g.fillStyle = LAMP; g.strokeStyle = DARK; g.lineWidth = 4; g.fill(); g.stroke();
    }
    for (const { at, name } of spots.values()) { const x = (px(at.x) - sx) / sw * S, y = (pz(at.z) - sy) / sw * S; if (name) dot(g, x, y, 6); }
    g.restore();
    if (aim) { let u = (px(aim[0]) - sx) / sw * S - S / 2, v = (pz(aim[1]) - sy) / sw * S - S / 2; const d = Math.hypot(u, v), k = Math.min(1, 112 / (d || 1)); pin(g, S / 2 + u * k, S / 2 + v * k, 10); }
    arrow(g, S / 2, S / 2, 15);
    g.font = '600 22px system-ui,sans-serif'; g.textAlign = 'center'; g.lineWidth = 6; g.lineJoin = 'round'; g.strokeStyle = DARK; g.strokeText('N', S / 2, 30); g.fillStyle = PAPER; g.fillText('N', S / 2, 30);
  }
  function drawBig() {
    const g = big, S = 1024, k = S / N;
    g.imageSmoothingEnabled = true; g.drawImage(land, 0, 0, S, S); g.imageSmoothingEnabled = true; g.drawImage(fog, 0, 0, S, S);
    // the valley's edge shows through the fog, so its size reads before any of it is uncovered
    g.beginPath();
    for (let z = 298; z >= -2700; z -= 30) { const x = region.gorge(z) + 25; if (z > region.north(x)) g.lineTo(px(x) * k, pz(z) * k); }
    for (let x = -1500; x <= 1500; x += 30) { const z = region.north(x); if (x > region.gorge(z) + 25 && x < region.east(z)) g.lineTo(px(x) * k, pz(z) * k); }
    for (let z = -2700; z <= 298; z += 30) { const x = region.east(z); if (z > region.north(x)) g.lineTo(px(x) * k, pz(z) * k); }
    g.closePath(); g.setLineDash([10, 9]); g.lineWidth = 2; g.strokeStyle = 'rgba(233,238,240,.42)'; g.stroke(); g.setLineDash([]);
    const f = Math.max(26, 10.5 * S / (big.canvas.clientWidth || S));            // names stay readable on a phone
    g.textAlign = 'center'; g.font = f + 'px Georgia,serif'; g.lineJoin = 'round';
    for (const name of found) {
      const [a, b] = region.places[name], x = px(a) * k, y = pz(b) * k;
      g.beginPath(); g.arc(x, y, 8, 0, 7); g.fillStyle = LAMP; g.strokeStyle = DARK; g.lineWidth = 5; g.stroke(); g.fill();
      g.lineWidth = 8; g.strokeText(NAMES[name], x, y - 16); g.fillStyle = PAPER; g.fillText(NAMES[name], x, y - 16);
    }
    for (const { at, name } of spots.values()) {
      const x = px(at.x) * k, y = pz(at.z) * k; dot(g, x, y, 8);
      g.lineWidth = 8; g.strokeStyle = DARK; g.strokeText(name, x, y + f + 8); g.fillStyle = PAPER; g.fillText(name, x, y + f + 8);
    }
    if (aim) pin(g, px(aim[0]) * k, pz(aim[1]) * k, 13);
    arrow(g, px(X) * k, pz(Z) * k, 17);
    const bar = 500 / (2 * HALF) * S, bx = 40, by = S - 44;                   // scale bar: 500 m
    g.font = '600 20px system-ui,sans-serif'; g.strokeStyle = PAPER; g.lineWidth = 3; g.beginPath(); g.moveTo(bx, by - 8); g.lineTo(bx, by); g.lineTo(bx + bar, by); g.lineTo(bx + bar, by - 8); g.stroke();
    g.textAlign = 'left'; g.lineWidth = 6; g.strokeStyle = DARK; g.strokeText('500 m', bx + bar + 12, by + 6); g.fillStyle = PAPER; g.fillText('500 m', bx + bar + 12, by + 6);
    g.textAlign = 'center'; g.strokeText('N', S - 48, 62); g.fillText('N', S - 48, 62);
    g.beginPath(); g.moveTo(S - 48, 22); g.lineTo(S - 56, 38); g.lineTo(S - 40, 38); g.closePath(); g.fill();
  }

  // Where the mission is (missions.js): a pin on both maps, held at the small one's rim while it is out of its reach.
  let aim = null;
  function pin(g, x, y, r) {
    g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillStyle = '#ffb938'; g.strokeStyle = DARK; g.lineWidth = r * .5;
    g.beginPath(); g.rect(-r, -r, 2 * r, 2 * r); g.stroke(); g.fill(); g.restore();
  }
  // Things of his own that can move (car.js): `at` is live, so it only has to be handed over once.
  const spots = new Map();
  function dot(g, x, y, r) { g.fillStyle = '#9fd6d2'; g.strokeStyle = DARK; g.lineWidth = r * .6; g.beginPath(); g.rect(x - r, y - r, 2 * r, 2 * r); g.stroke(); g.fill(); }
  let tick = 0;
  function update(dt, s) {
    el.hidden = false;
    X = s.x; Z = s.z; YAW = s.yaw;
    reveal(X, Z);
    saveIn -= dt; if (dirty && saveIn < 0) { saveIn = 4; persist(); }
    if (++tick % 6 && !dirty) return;                                          // ten redraws a second is plenty
    dirty = false; drawSmall(); if (open) drawBig();
  }
  addEventListener('pagehide', persist);
  return { update, toggle, mark(at) { aim = at; dirty = true; }, spot(id, at, name) { spots.set(id, { at, name }); dirty = true; }, hide() { el.hidden = true; }, get open() { return open; } };
}
