// Recorded sounds for the pasture: ambience that follows the time of day, wind that rises with speed,
// hoofbeats on grass, and the horse's voice. Files are in assets/sound/ (made by tools/make_sounds.py and
// tools/trim_sounds.py). Until a file has loaded, play() and hoof() return false and the page's synthesized
// sound is used instead.
const FILES = ['amb_day','wind','whinny','nicker','snort','grunt','hoof_a','hoof_b','hoof_c','land','owl','music'];
const HOOVES = ['hoof_a','hoof_b','hoof_c'];

export function createSounds() {
  let actx = null, out = null;
  const buf = {}, loops = {};
  let lastHoof = '', idleIn = 14, owlIn = 25, musicOn = true;

  function init(context, master) {
    if (actx) return;
    actx = context; out = master;
    // Filtered noise with little bursts of faster ripples. The long bed
    // crossfades like the recorded loops; hoof splashes use its first 180 ms.
    const water=buf.water=actx.createBuffer(1,actx.sampleRate*6,actx.sampleRate);
    const w=water.getChannelData(0);
    let lo=0,hi=0;
    for(let i=0;i<w.length;i++) {
      const t=i/actx.sampleRate,n=Math.random()-.5;
      lo+=.045*(n-lo); hi+=.43*(n-hi);
      w[i]=(lo*1.8+.24*hi)*(.65+.15*Math.sin(t*6)+.13*Math.sin(t*14.5)+.08*Math.sin(t*37));
    }
    // Two short rustles from a fold, with a dry high-frequency edge.
    const paper=buf.paper=actx.createBuffer(1,actx.sampleRate*.36,actx.sampleRate);
    const samples=paper.getChannelData(0);
    let prev=0;
    for(let i=0;i<samples.length;i++) {
      const t=i/actx.sampleRate,n=Math.random()-.5;
      samples[i]=(n-prev)*(.72+.26*Math.sin(231*t))*
        (Math.exp(-(((t-.069)*26)**2))+.65*Math.exp(-(((t-.205)*18)**2)));
      prev=n;
    }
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
    if(name==='water') {
      g.gain.exponentialRampToValueAtTime(.001,actx.currentTime+.18);
    }
    if (name.startsWith('hoof')) {   // hooves are a low thud: nothing bright or metallic gets through
      const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.Q.value = 0.5;
      src.connect(lp).connect(g).connect(out);
    } else src.connect(g).connect(out);
    src.start();
    if(name==='water')src.stop(actx.currentTime+.19);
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
  function update(dt, on, night, speed, standing, water=0) {
    if (!actx) return;
    const k = on ? 1 : 0;
    level('water',k*water*.63);
    level('amb_day', k * 1.5 * (1 - night));
    // Night is left quiet (wind, the owl and the score): the generated cricket bed was a shrill metallic hum.
    level('music', k * (musicOn ? 0.45 : 0));
    level('wind', k * 0.8 * Math.min(1, Math.max(0, (speed - 3) / 9)) ** 1.5);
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

  return { init, play, hoof, update, music: on => { musicOn = on; }, quiet: () => update(0, false, 0, 0, false) };
}
