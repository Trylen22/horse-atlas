// The Lab: a Labrador who lives by the barn, follows the horse, and can be played. With him selected, Examine (E)
// opens Brooke's Canine Head Atlas. The model is "Realistic Labrador - Rigged & Animated" by FeralMotion (free to
// use in projects; the asset files may not be redistributed by themselves), textures reduced for the web.
// He is a separate character from the horse code: his own clips, speeds, steering, follow behaviour and camera.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const FILE = 'assets/dog/labrador.glb?v=3', ATLAS = 'https://trylen22.github.io/canine-head-atlas/';
const SCALE = 0.6;                                   // the model stands 0.95 m at the withers; a Lab is about 0.57 m
const NATURAL = { Walk: 0.98 * SCALE, Trot: 3.43 * SCALE, Gallop: 4.14 * SCALE };   // ground speed each loop was animated for
const GAITS = [0, 0.8, 2.2, 3.4, 4.8], NAMES = ['Stand', 'Walk', 'Trot', 'Canter', 'Gallop'];
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// His coat is painted the way the horse's is: smooth colour laid over the body by position (gold, darker along the
// back and on the ears, cream underneath and down the legs) with the horse's coat finish. The model's photo texture
// is kept only for the small dark features (nose, eye rims, lips, pads, nails), so the two animals share one style.
function paintCoat(mesh, photo) {
  const g = mesh.geometry, P = g.attributes.position, I = g.attributes.skinIndex, W = g.attributes.skinWeight;
  const bones = mesh.skeleton.bones.map(b => b.name), coat = new Float32Array(P.count * 3);
  const C = (r, gr, b) => new THREE.Color().setRGB(r, gr, b, THREE.SRGBColorSpace);
  const gold = C(0.80, 0.60, 0.33), deep = C(0.62, 0.40, 0.20), cream = C(0.93, 0.82, 0.62), c = new THREE.Color();
  const ramp = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < P.count; i++) {
    const y = P.getY(i), z = P.getZ(i), x = Math.abs(P.getX(i));
    let ear = 0, leg = 0;
    for (let k = 0; k < 4; k++) {
      const name = bones[I.getComponent(i, k)] || '', w = W.getComponent(i, k);
      if (name.startsWith('ear')) ear += w;
      if (/^(forearm|hand|frontpaw|shin|foot|hindpaw)/.test(name)) leg += w;
    }
    c.copy(gold).lerp(deep, 0.5 * ramp(0.62, 0.98, y) * ramp(0.62, 0.2, z) * ramp(0.2, 0.05, x));   // saddle along the back
    c.lerp(cream, 0.5 * ramp(0.62, 0.3, y) * (1 - 0.5 * leg));                                       // chest and belly
    c.lerp(cream, 0.5 * leg * ramp(0.5, 0.1, y));                                                      // down the legs
    c.lerp(cream, 0.3 * ramp(0.62, 0.9, z) * ramp(1.05, 0.9, y));                                      // muzzle
    c.lerp(deep, 0.9 * Math.min(1, ear * 2.2));                                                       // ears
    coat[i * 3] = c.r; coat[i * 3 + 1] = c.g; coat[i * 3 + 2] = c.b;
  }
  g.setAttribute('coat', new THREE.BufferAttribute(coat, 3));
  const m = new THREE.MeshPhysicalMaterial({ map: photo, roughness: 0.58, metalness: 0, sheen: 0.5, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xc9a06a) });
  m.customProgramCacheKey = () => 'lab-coat';
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'attribute vec3 coat; varying vec3 vCoat;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCoat = coat;');
    sh.fragmentShader = 'varying vec3 vCoat;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
      vec3 photo = texture2D(map, vMapUv).rgb;
      float feature = smoothstep(0.085, 0.03, dot(photo, vec3(0.3, 0.59, 0.11)));
      diffuseColor.rgb = mix(vCoat, photo, feature);`);
  };
  return m;
}

export function createDog({ scene, camera, controls, canvas, region, obstacles, horse, standHorse, gaitButtons, examine, host, quiet, wake }) {
  const state = { x: region ? -4.5 : 3, z: region ? -21.5 : -5, yaw: -Math.PI / 2, v: 0, gait: 0, time: 0 };
  const api = { state, active: false, open: false, steer: 0, ready: false };
  const group = new THREE.Group(); group.visible = false; group.rotation.order = 'YXZ'; scene.add(group);
  let mixer = null, current = null, once = null, mode = 'home', still = 0, blocked = 0, blend = 1;
  const act = {}, jump = { on: false, t: 0, d: 0, clip: null, track: null, last: 0 };
  const boxes = []; let boxIn = 0, band = 0;

  new GLTFLoader().load(FILE, gltf => {
    const model = gltf.scene; model.scale.setScalar(SCALE); group.add(model);
    model.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
      const m = o.material; m.metalness = 0;
      if (m.name === 'Labrador_Mat') o.material = paintCoat(o, m.map); else m.envMapIntensity = 0.4;
    });
    mixer = new THREE.AnimationMixer(model);
    for (const clip of gltf.animations) {
      if (clip.name === 'Look' || clip.name === 'Turn') continue;
      if (clip.name.startsWith('Jump')) {                           // take the forward travel off the root bone and move him ourselves
        const i = clip.tracks.findIndex(t => /^root\.position$/.test(t.name));
        if (i >= 0) { const tr = clip.tracks[i]; clip.userData = { times: tr.times, values: tr.values }; clip.tracks.splice(i, 1); }
      }
      const loops = ['Idle', 'Walk', 'Trot', 'Gallop', 'Sit_Idle', 'Lie_Idle'].includes(clip.name);
      if (loops) clip.duration -= 1 / 30;                            // loops carry a copy of the first frame at the end: drop it or every cycle hitches
      const a = act[clip.name] = mixer.clipAction(clip);
      if (!loops) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
    }
    play('Idle', 0); group.visible = true; api.ready = true; place();
    document.getElementById('playAs').hidden = false;
  });

  const STRIDE = { Walk: 1, Trot: 1, Gallop: 1 };
  function play(name, fade = 0.25) {
    const next = act[name]; if (!next || next === current) return next;
    const from = current?.getClip();
    next.reset().setEffectiveWeight(1).play();
    // between gaits, pick the new stride up where the old one was so the legs do not jump
    if (from && STRIDE[from.name] && STRIDE[name]) next.time = (current.time / from.duration % 1) * next.getClip().duration;
    if (current) current.crossFadeTo(next, fade, false);             // always from a pose he is in, never from the rest pose
    current = next; return next;
  }
  const ground = (x, z) => region ? Math.max(region.height(x, z), -0.25) : 0;
  function free(x, z) {
    if (region && !region.walkable(x, z)) return false;
    for (const b of boxes) if (x > b[0] - 0.28 && x < b[1] + 0.28 && z > b[2] - 0.28 && z < b[3] + 0.28) return false;
    return true;
  }
  function place() {
    group.position.set(state.x, ground(state.x, state.z), state.z);
    group.rotation.y = state.yaw + Math.PI / 2;
  }

  // ---------- moving ----------
  function travel(i) {                                               // forward metres of a jump clip's root at its current time
    const { times, values } = jump.clip.userData, t = Math.min(jump.t, times[times.length - 1]);
    let k = 0; while (k < times.length - 2 && times[k + 1] < t) k++;
    const u = (t - times[k]) / Math.max(1e-6, times[k + 1] - times[k]);
    return (values[k * 3 + i] + (values[(k + 1) * 3 + i] - values[k * 3 + i]) * Math.min(1, Math.max(0, u))) * SCALE;
  }
  function startJump() {
    if (jump.on || once || !api.ready) return;
    const name = state.v > 1.6 ? 'Jump_Running' : 'Jump', clip = act[name]?.getClip();
    if (!clip?.userData?.values) return;
    const v = clip.userData.values; let axis = 2, span = 0;
    for (let i = 0; i < 3; i++) { const d = Math.abs(v[v.length - 3 + i] - v[i]); if (d > span) { span = d; axis = i; } }
    Object.assign(jump, { on: true, t: 0, clip, axis, last: 0, sign: Math.sign(v[v.length - 3 + axis] - v[axis]) || 1 });
    play(name, 0.12);
  }
  function step(dt, wantYaw, turn, target) {
    if (jump.on) {
      jump.t += dt;
      const now = Math.abs(travel(jump.axis) - jump.clip.userData.values[jump.axis] * SCALE);   // metres forward so far
      const move = now - jump.last; jump.last = now;
      const nx = state.x + Math.cos(state.yaw) * move, nz = state.z - Math.sin(state.yaw) * move;
      if (free(nx, nz)) { state.x = nx; state.z = nz; }
      if (jump.t >= jump.clip.duration - 0.05) { jump.on = false; state.v = Math.min(state.v, GAITS[2]); band = state.gait ? 2 : 0; play(state.gait ? 'Trot' : 'Idle', 0.3); }
      place(); return;
    }
    const rate = 2.6 - 1.1 * Math.min(1, state.v / 6);
    if (wantYaw !== null) { const d = wrap(wantYaw - state.yaw); state.yaw += Math.sign(d) * Math.min(Math.abs(d), rate * dt); }
    else state.yaw += turn * rate * dt;
    state.v += Math.sign(target - state.v) * Math.min(Math.abs(target - state.v), (target > state.v ? 3 : 5) * dt);
    if (state.v > 0.02) {
      const nx = state.x + Math.cos(state.yaw) * state.v * dt, nz = state.z - Math.sin(state.yaw) * state.v * dt;
      if (free(nx, nz)) { state.x = nx; state.z = nz; blocked = 0; }
      else { state.v = 0; blocked += dt; }
    }
    if (!once) {
      const v = state.v;                                              // which loop, with a margin so it does not flicker at a boundary
      if (v < 0.08) band = 0; else if (band === 0) band = 1;
      if (band === 1 && v > 1.55) band = 2; else if (band === 2 && v < 1.25) band = 1;
      if (band === 2 && v > 2.9) band = 3; else if (band === 3 && v < 2.55) band = 2;
      const name = ['Idle', 'Walk', 'Trot', 'Gallop'][band];
      if (!(name === 'Idle' && current && ['Sit', 'Sit_Idle'].includes(current.getClip().name) && mode !== 'player' && target === 0))
        play(name, name === 'Idle' ? 0.3 : 0.22);
      if (NATURAL[name]) current.timeScale = Math.min(2.0, Math.max(0.75, v / NATURAL[name])); else if (current) current.timeScale = 1;
    }
    place();
    // lean into the slope a little so he does not float or sink on hills
    if (region && state.v > 0.05) {
      const f = 0.45, rise = ground(state.x + Math.cos(state.yaw) * f, state.z - Math.sin(state.yaw) * f) - ground(state.x - Math.cos(state.yaw) * f, state.z + Math.sin(state.yaw) * f);
      group.rotation.x = -Math.atan2(rise, 2 * f) * 0.8;
    } else group.rotation.x *= 0.9;
  }
  function action(name, then) {                                     // a one-off (bark, shake, sit...) that returns to standing
    if (once || jump.on || !act[name]) return;
    once = name; const a = play(name, 0.2); a.timeScale = 1;
    const done = e => { if (e.action !== a) return; mixer.removeEventListener('finished', done); if (once !== name) return; once = null; band = 0; play(then || 'Idle', then ? 0.05 : 0.35); };
    mixer.addEventListener('finished', done);
  }

  // ---------- on his own: wait by the barn, then keep the horse company ----------
  function companion(dt) {
    const H = horse.state, hv = Math.abs(H.v);
    const tx = H.x - Math.cos(H.yaw) * 1.9 + Math.sin(H.yaw) * 1.5, tz = H.z + Math.sin(H.yaw) * 1.9 + Math.cos(H.yaw) * 1.5;
    const d = Math.hypot(tx - state.x, tz - state.z), dh = Math.hypot(H.x - state.x, H.z - state.z);
    if (mode === 'home') { if (dh < 7 || (hv > 0.5 && dh < 60)) mode = 'follow'; else { rest(dt); step(dt, null, 0, 0); return; } }
    if (d > (still > 0.5 ? 3.2 : 1.1) || hv > 0.6) {
      if (once === 'Sit') return void step(dt, null, 0, 0);
      still = 0;
      let yaw = Math.atan2(-(tz - state.z), tx - state.x);
      if (blocked > 0.25) yaw += 1.2;                                  // nose along the rail until there is a way round
      const want = d > 12 ? GAITS[4] : d > 6 ? GAITS[3] : d > 2.6 ? GAITS[2] : GAITS[1];
      step(dt, yaw, 0, d < 0.5 ? 0 : want);
    } else { rest(dt); step(dt, null, 0, 0); }
  }
  function rest(dt) {
    still += dt;
    if (state.v > 0.05 || once || jump.on) return;
    const name = current?.getClip().name;
    if (still > 7 && name === 'Idle') action('Sit', 'Sit_Idle');
  }

  // ---------- being played ----------
  const held = new Set();
  api.key = (e, down) => {
    if (!api.active || api.open) return false;
    if (e.code === 'KeyE' || e.code === 'KeyM' || e.code === 'Escape') return false;
    if (!down) { held.delete(e.code); return true; }
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    if (e.repeat) return true;
    held.add(e.code);
    if (e.code.startsWith('Digit')) { const n = +e.code.slice(5); if (n >= 1 && n <= 5) api.setGait(n - 1); }
    else if (e.code === 'KeyW' || e.code === 'ArrowUp') api.setGait(state.gait + 1);
    else if (e.code === 'KeyS' || e.code === 'ArrowDown') api.setGait(state.gait - 1);
    else if (e.code === 'Space') startJump();
    else if (e.code === 'KeyB') { if (state.v < 0.1) action('Bark'); }
    else if (e.code === 'KeyT') { if (state.v < 0.1) action('Shake'); }
    else if (e.code === 'KeyG') { if (state.v < 0.1) action('Play_Bow'); }
    return true;
  };
  api.setGait = g => {
    state.gait = Math.min(4, Math.max(0, g));
    gaitButtons.forEach((b, i) => b.classList.toggle('on', i === state.gait));
  };
  function player(dt) {
    const turn = api.steer || ((held.has('KeyA') || held.has('ArrowLeft') ? 1 : 0) - (held.has('KeyD') || held.has('ArrowRight') ? 1 : 0));
    if (once && (state.gait || turn)) once = null;
    step(dt, null, turn, GAITS[state.gait]);
  }

  // ---------- who is being played ----------
  const pills = document.createElement('div'); pills.className = 'row'; pills.id = 'playAs'; pills.hidden = true;
  pills.setAttribute('role', 'group'); pills.setAttribute('aria-label', 'Play as');
  pills.innerHTML = '<button data-as="horse" class="pill on" aria-pressed="true">Horse</button><button data-as="lab" class="pill" aria-pressed="false">Lab</button>';
  document.getElementById('mapRow').after(pills);
  pills.onclick = e => { const b = e.target.closest('button'); if (b) api.control(b.dataset.as === 'lab'); };
  const label = examine.innerHTML;
  api.control = on => {
    if (!api.ready || on === api.active || api.open) return;
    wake();   // end the opening scene's camera
    api.active = on; held.clear(); api.steer = 0; blend = 0; still = 0;
    if (on) { off0.copy(camera.position).sub(controls.target); aim0.copy(controls.target).sub(aim.set(horse.state.x, horse.group.position.y, horse.state.z)); }
    for (const b of pills.children) { const me = (b.dataset.as === 'lab') === on; b.classList.toggle('on', me); b.setAttribute('aria-pressed', me); }
    examine.innerHTML = on ? 'Examine head <kbd>E</kbd>' : label;
    if (on) { standHorse(); mode = 'player'; if (once) { once = null; band = 0; play('Idle', 0.35); } api.setGait(0); }
    else { mode = 'follow'; state.gait = 0; standHorse(); }
  };
  const aim = new THREE.Vector3(), aim0 = new THREE.Vector3();
  const off = new THREE.Vector3(), off0 = new THREE.Vector3(), want = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  let lag = 0, lastYaw = 0;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), centre = new THREE.Vector3();
  api.tap = e => {                                                   // a tap on him: take control; a tap while playing him: bark
    if (!api.ready) return false;
    const r = canvas.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    centre.set(state.x, group.position.y + 0.36, state.z);
    if (ray.ray.distanceToPoint(centre) > 0.5) return false;
    if (api.active) { if (state.v < 0.1) action('Bark'); } else api.control(true);
    return true;
  };
  // The camera eases across to him and comes in closer, and back out to the horse's distance afterwards.
  api.camTarget = out => { centre.set(state.x, group.position.y + 0.42, state.z); out.lerp(centre, api.active ? blend : 1 - blend); };
  function zoom(dt) {
    if (blend >= 1) {                                                // keep the orbit point on him, and stay behind him through turns
      if (api.active) {
        aim.set(state.x, group.position.y + 0.42, state.z).sub(controls.target).multiplyScalar(1 - Math.exp(-5 * dt)); camera.position.add(aim); controls.target.add(aim);
        lag += wrap(state.yaw - lastYaw); const turn = lag * (1 - Math.exp(-6 * dt)); lag -= turn;
        camera.position.sub(controls.target).applyAxisAngle(UP, turn).add(controls.target);
      }
      lastYaw = state.yaw; return;
    }
    const before = blend; blend = Math.min(1, blend + dt / 0.9);
    const k = (blend - before) / Math.max(1e-4, 1 - before);
    // the orbit point goes to him (or back to where it sat on the horse), and the camera to a spot behind him
    if (api.active) { aim.set(state.x, group.position.y + 0.42, state.z); want.set(-Math.cos(state.yaw) * 3.1, 1.0, Math.sin(state.yaw) * 3.1); }
    else { aim.set(horse.state.x, horse.group.position.y, horse.state.z).add(aim0); want.copy(off0); }
    off.copy(camera.position).sub(controls.target).lerp(want, k);
    controls.target.lerp(aim, k); camera.position.copy(controls.target).add(off);
    lastYaw = state.yaw; lag = 0;
  }
  api.following = () => api.active || blend < 1;

  // ---------- E: the Canine Head Atlas ----------
  const veil = document.createElement('div'); veil.id = 'dogAtlas'; veil.hidden = true;
  veil.innerHTML = '<iframe title="Canine Head Atlas" allow="fullscreen"></iframe><button id="dogBack">Back to the Lab <kbd>Esc</kbd></button>';
  host.append(veil);
  const frame = veil.querySelector('iframe'), back = veil.querySelector('button');
  api.examine = () => {
    if (api.open || !api.active) return;
    api.open = true; state.gait = 0; state.v = 0; held.clear(); quiet();
    veil.hidden = false; requestAnimationFrame(() => veil.classList.add('on'));
    setTimeout(() => { if (api.open) { frame.src = ATLAS; back.focus(); } }, 450);     // after the fade to black
  };
  api.close = () => {
    if (!api.open) return;
    veil.classList.remove('on');
    setTimeout(() => { veil.hidden = true; frame.src = 'about:blank'; api.open = false; api.setGait(0); canvas.focus(); }, 450);
  };
  back.onclick = api.close;
  addEventListener('keydown', e => { if (api.open && e.code === 'Escape') { e.stopImmediatePropagation(); api.close(); } }, true);

  api.update = dt => {
    if (!api.ready || dt <= 0) return;
    state.time += dt;
    boxIn -= dt;
    if (boxIn < 0) { boxIn = 0.25; boxes.length = 0; for (const b of (region ? region.nearby(state.x, state.z, 5, obstacles.slice()) : obstacles)) boxes.push(b); }
    if (api.active) player(dt); else companion(dt);
    zoom(dt);
    mixer.update(dt);
  };
  api.names = NAMES;
  return api;
}
