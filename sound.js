// Recorded sounds for the pasture: ambience that follows the time of day, wind that rises with speed,
// hoofbeats on grass, and the horse's voice. Files are in assets/sound/ (made by tools/make_sounds.py and
// tools/trim_sounds.py). Until a file has loaded, play() and hoof() return false and the page's synthesized
// sound is used instead.
const FILES = ['amb_day','amb_night','wind','whinny','nicker','snort','grunt','hoof_a','hoof_b','hoof_c','land','owl'];
const HOOVES = ['hoof_a','hoof_b','hoof_c'];

export function createSounds() {
  let actx = null, out = null;
  const buf = {}, loops = {};
  let lastHoof = '', idleIn = 14, owlIn = 25;

  function init(context, master) {
    if (actx) return;
    actx = context; out = master;
    for (const name of FILES) {
      fetch(`assets/sound/${name}.mp3`).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status))
        .then(data => actx.decodeAudioData(data)).then(b => { buf[name] = b; })
        .catch(e => console.warn('sound', name, e));
    }
  }

  function play(name, vol = 1, rate = 1) {
    const b = buf[name];
    if (!actx || !b || vol <= 0) return false;
    const src = actx.createBufferSource(), g = actx.createGain();
    src.buffer = b; src.playbackRate.value = rate; g.gain.value = vol;
    src.connect(g).connect(out); src.start();
    return true;
  }

  // One of three takes, never the same twice running, with a little pitch spread so a gallop is not a drum loop.
  function hoof(vol) {
    const ready = HOOVES.filter(n => buf[n] && n !== lastHoof);
    if (!ready.length) return false;
    lastHoof = ready[(Math.random() * ready.length) | 0];
    return play(lastHoof, Math.min(1, 0.25 + 0.75 * vol), 0.86 + Math.random() * 0.3);
  }

  // A loop is two overlapping copies crossfaded, so the file needs no seamless edit.
  function loop(name) {
    const b = buf[name];
    if (!b) return null;
    const L = loops[name] = { gain: actx.createGain(), next: actx.currentTime };
    L.gain.gain.value = 0; L.gain.connect(out);
    const fade = Math.min(2, b.duration / 4);
    L.feed = () => {
      while (L.next < actx.currentTime + 1) {
        const src = actx.createBufferSource(), g = actx.createGain(), t = Math.max(L.next, actx.currentTime);
        src.buffer = b;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + fade);
        g.gain.setValueAtTime(1, t + b.duration - fade); g.gain.linearRampToValueAtTime(0, t + b.duration);
        src.connect(g).connect(L.gain); src.start(t);
        L.next = t + b.duration - fade;
      }
    };
    return L;
  }
  function level(name, target) {
    const L = loops[name] || loop(name);
    if (!L) return;
    if (target > 0.001 || L.gain.gain.value > 0.001) L.feed();
    L.gain.gain.setTargetAtTime(target, actx.currentTime, 0.6);
  }

  // night: 0 by day to 1 in full dark. speed in m/s. standing: he is at Stand and still.
  function update(dt, on, night, speed, standing) {
    if (!actx) return;
    const k = on ? 1 : 0;
    level('amb_day', k * 0.55 * (1 - night));
    level('amb_night', k * 0.5 * night);
    level('wind', k * 0.5 * Math.min(1, Math.max(0, (speed - 3) / 9)) ** 1.5);
    if (!on) return;
    if (standing) {
      idleIn -= dt;
      if (idleIn < 0) { idleIn = 16 + 22 * Math.random(); play(Math.random() < 0.6 ? 'snort' : 'nicker', 0.5, 0.95 + 0.1 * Math.random()); }
    } else idleIn = Math.max(idleIn, 6);
    if (night > 0.8) {
      owlIn -= dt;
      if (owlIn < 0) { owlIn = 30 + 40 * Math.random(); play('owl', 0.22); }
    }
  }

  return { init, play, hoof, update, quiet: () => update(0, false, 0, 0, false) };
}
