// Recorded sounds for the pasture: ambience that follows the time of day, wind that rises with speed,
// hoofbeats on grass, and the horse's voice. Files are in assets/sound/ (made by tools/make_sounds.py and
// tools/trim_sounds.py). Until a file has loaded, play() and hoof() return false and the page's synthesized
// sound is used instead.
const FILES = ['amb_day','wind','whinny','nicker','snort','grunt','hoof_a','hoof_b','hoof_c','land','owl','music','shotgun','gunbreak','door','crack','thud_a','thud_b','moo_a','moo_b','moo_c','baa_a','baa_b','baa_c','goat_a','goat_b'];
const HOOVES = ['hoof_a','hoof_b','hoof_c'];

export function createSounds() {
  let actx = null, out = null;
  const buf = {}, loops = {};
  let lastHoof = '', idleIn = 14, owlIn = 25, musicOn = true, hushed = false, raining = 0, shower = 0;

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
    // The small brass bell at the field lanes.
    const bell=buf.bell=actx.createBuffer(1,actx.sampleRate*.84,actx.sampleRate);
    const chime=bell.getChannelData(0);
    for(let i=0;i<chime.length;i++) {
      const t=i/actx.sampleRate,a=t*2*Math.PI*712;
      chime[i]=Math.min(1,t*600)*Math.exp(-6*t)*(.55*Math.sin(a)+.26*Math.sin(2.65*a)+.11*Math.sin(4.1*a));
    }
    synthMill(actx, buf);
    // An empty milk can: a thin tin ring, out of tune with itself, and the knock that started it.
    const can=buf.can=actx.createBuffer(1,actx.sampleRate*.7,actx.sampleRate),cn=can.getChannelData(0);
    for(let i=0;i<cn.length;i++){const q=i/actx.sampleRate;let v=0;for(const [f,g,d] of [[318,.5,9],[611,.42,11],[947,.34,14],[1492,.24,19],[2263,.16,27],[3391,.1,40]])v+=g*Math.sin(2*Math.PI*f*q+f)*Math.exp(-d*q);cn[i]=.55*v+(Math.random()*2-1)*.35*Math.exp(-q*160);}
    // Somewhere new: four soft notes going up, each left to ring.
    const found=buf.found=actx.createBuffer(1,actx.sampleRate*3.4,actx.sampleRate),fd=found.getChannelData(0);
    [[293.66,0],[440,.16],[587.33,.32],[739.99,.5]].forEach(([f,at],k)=>{for(let i=Math.floor(at*actx.sampleRate);i<fd.length;i++){const q=i/actx.sampleRate-at,e=Math.min(1,q*60)*Math.exp(-(1.5+.25*k)*q);fd[i]+=.2*e*(Math.sin(2*Math.PI*f*q)+.35*Math.sin(4*Math.PI*f*q)*Math.exp(-3*q)+.12*Math.sin(6.01*Math.PI*f*q)*Math.exp(-6*q));}});
    // The farm phone: two bells a third apart under a fast clapper, two rings to a call. And the receiver coming up.
    const ringer=buf.phone=actx.createBuffer(1,actx.sampleRate*2.4,actx.sampleRate),ph1=ringer.getChannelData(0);
    for(let i=0;i<ph1.length;i++) {
      const t=i/actx.sampleRate,u=t<.75?t:t-1.05,on=u>=0 && u<.75?1:0,off=u>=.75?Math.exp(-(u-.75)*5):on,hit=(u*22)%1;
      if(u<0){ph1[i]=ph1[i-1]*.0+Math.exp(-(t-.75)*5)*.16*Math.sin(2*Math.PI*1180*t);continue;}
      ph1[i]=off*(on?.45+.55*Math.exp(-hit*3.2):1)*(.17*Math.sin(2*Math.PI*1180*t)+.15*Math.sin(2*Math.PI*1465*t)+.05*Math.sin(2*Math.PI*3120*t));
    }
    const lift=buf.phone_up=actx.createBuffer(1,actx.sampleRate*.2,actx.sampleRate),li=lift.getChannelData(0);
    for(let i=0;i<li.length;i++){const t=i/actx.sampleRate;li[i]=(Math.exp(-t*90)+.7*(t>.09?Math.exp(-(t-.09)*70):0))*(Math.random()-.5);}
    // A pickup coming up a track and stopping: a slow diesel idle, close to nothing at first.
    const motor=buf.engine=actx.createBuffer(1,actx.sampleRate*9.5,actx.sampleRate),mo=motor.getChannelData(0);
    let low=0,ph=0;
    for(let i=0;i<mo.length;i++) {
      const t=i/actx.sampleRate,f=t<7.6?34-5*Math.min(1,t/7.6):27;ph+=2*Math.PI*f/actx.sampleRate;
      low+=.05*(Math.random()-.5-low);
      const env=Math.min(1,(t/7)**2)*(t>8.9?Math.exp(-(t-8.9)*14):1);
      mo[i]=env*(.42*Math.sin(ph)+.24*Math.sin(2*ph+.6)+.13*Math.sin(3.02*ph)+1.9*low)*(.8+.2*Math.sin(ph/2));
    }
    synthRide(actx, buf);
    // The storm (quests.js): steady rain, and thunder: a crack, then the roll.
    const wet=buf.rain=actx.createBuffer(1,actx.sampleRate*5,actx.sampleRate),we=wet.getChannelData(0);
    for(let i=0,a=0,b=0;i<we.length;i++){const n=Math.random()-.5;a+=.35*(n-a);b+=.03*(n-b);we[i]=.5*(a-b)+(Math.random()<.0009?.35*n:0);}
    const boom=buf.thunder=actx.createBuffer(1,actx.sampleRate*4.6,actx.sampleRate),th=boom.getChannelData(0);
    for(let i=0,a=0,b=0;i<th.length;i++){const t=i/actx.sampleRate,n=Math.random()-.5;a+=.5*(n-a);b+=.012*(n-b);
      th[i]=.9*a*Math.exp(-t*13)+b*7.5*Math.min(1,t*14)*Math.exp(-t*.95)*(.65+.35*Math.sin(t*7.3)*Math.sin(t*2.9+1));}
    // A shower (weather.js): softer than the storm, mostly leaves and grass, with single drops close by. And thunder a long way
    // off: no crack, one roll swelling and going round the hills.
    const soft=buf.shower=actx.createBuffer(1,actx.sampleRate*7,actx.sampleRate),so=soft.getChannelData(0);
    for(let i=0,a=0,b=0,c=0,p=0,q=0,w=0;i<so.length;i++) {
      const n=Math.random()-.5;a+=.22*(n-a);b+=.22*(a-b);c+=.02*(b-c);
      if(Math.random()<.0011){p=.05+.16*Math.random()**2;w=.10+.16*Math.random();q=0;}
      p*=.988;q+=w;so[i]=.62*(b-c)*(.86+.14*Math.sin(i/actx.sampleRate*1.7952))+p*Math.sin(q)*.5;
    }
    const roll=buf.roll=actx.createBuffer(1,actx.sampleRate*9,actx.sampleRate),ro=roll.getChannelData(0);
    for(let i=0,a=0,b=0;i<ro.length;i++) {
      const t=i/actx.sampleRate;a+=.016*(Math.random()-.5-a);b+=.05*(a-b);
      ro[i]=b*11*Math.min(1,t/1.3)**2*Math.min(1,(9-t)/3)*(.30+.55*Math.exp(-((t-1.9)**2)/.9)+.42*Math.exp(-((t-3.7)**2)/.6)+.30*Math.exp(-((t-5.4)**2)/1.4));
    }
    for (const name of FILES) {
      fetch(`assets/sound/${name}.mp3`).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status))
        .then(data => actx.decodeAudioData(data)).then(b => { buf[name] = b; })
        .catch(e => console.warn('sound', name, e));
    }
  }

  function play(name, vol = 1, rate = 1, bright = 1400) {
    const b = buf[name];
    if (!actx || !b || vol <= 0) return false;
    const src = actx.createBufferSource(), g = actx.createGain();
    src.buffer = b; src.playbackRate.value = rate; g.gain.value = vol;
    if(name==='water') {
      g.gain.exponentialRampToValueAtTime(.001,actx.currentTime+.18);
    }
    if (name.startsWith('hoof')) {   // hooves are a low thud: nothing bright or metallic gets through
      const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = bright; lp.Q.value = 0.5;
      src.connect(lp).connect(g).connect(out);
    } else src.connect(g).connect(out);
    src.start();
    if(name==='water')src.stop(actx.currentTime+.19);
    return true;
  }

  // A scene's music: one take, and the way to end it early.
  function cue(name, vol = 1) {
    if (!actx || !buf[name]) return null;
    const src = actx.createBufferSource(), g = actx.createGain();
    src.buffer = buf[name]; g.gain.value = vol; src.connect(g).connect(out); src.start();
    return () => { g.gain.setTargetAtTime(0, actx.currentTime, .12); src.stop(actx.currentTime + .8); };
  }

  // One of three takes, never the same twice running, with a little pitch spread so a gallop is not a drum loop.
  // under: 'grass', 'dirt' (packed trail: shorter, brighter) or 'wood' (planks: a hollow knock over the thud).
  function hoof(vol, under = 'grass') {
    const ready = HOOVES.filter(n => buf[n] && n !== lastHoof);
    if (!ready.length) return false;
    lastHoof = ready[(Math.random() * ready.length) | 0];
    if (under === 'wood') play('board', Math.min(1, 0.2 + 0.5 * vol), 0.88 + Math.random() * 0.26);
    return play(lastHoof, Math.min(1, 0.25 + 0.75 * vol) * (under === 'wood' ? 0.7 : 1),
      (under === 'dirt' ? 0.98 : 0.86) + Math.random() * 0.3, under === 'dirt' ? 2300 : 1400);
  }

  // Breathing. At the canter and gallop a horse takes exactly one breath a stride, out as the forelegs load:
  // the gait drives it. Work builds with speed and time; pulled up, he blows on his own rhythm until it is paid off.
  let work = 0, beat = 0, blow = 0;
  function breathe(dt, on, speed, stride) {
    work = Math.min(1, Math.max(0, work + dt * (speed > 4.5 ? 0.05 * (speed / 11) ** 2 : speed > 2 ? -0.018 : -0.035)));
    const passed = stride < beat - 0.5; beat = stride;
    if (!on || !actx) return;
    if (speed > 4.5) {
      blow = 0.5;
      if (passed) play('breath', (0.05 + 0.3 * work) * Math.min(1, (speed - 4) / 4), 1.12 + 0.1 * Math.random());
    } else if (work > 0.12 && (blow -= dt) < 0) {
      play('breath', 0.06 + 0.34 * work, 0.82 + 0.12 * Math.random());
      blow = 1.5 - 0.85 * work;
    }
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
    if(raining || loops.rain)level('rain',k*raining*.8);
    if(shower || loops.shower)level('shower',k*shower*.62);
    level('amb_day', k * 1.5 * (1 - night) * (1 - .8*shower));   // the birds sit it out
    // Night is left quiet (wind, the owl and the score): the generated cricket bed was a shrill metallic hum.
    level('music', k * (musicOn && !hushed ? 0.45 : 0));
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

  // Load a recording on demand (Gus's voice loads with Gus, near the mill). No-op before audio starts.
  function load(name, url) {
    if (!actx || name in buf) return !!buf[name];
    buf[name] = null;
    fetch(url).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(d => actx.decodeAudioData(d))
      .then(b => { buf[name] = b; }).catch(e => { delete buf[name]; console.warn('sound', name, e); });
  }

  return { rain: v => { raining = v; }, shower: v => { shower = v; }, init, play, cue, hoof, breathe, update, load, music: on => { musicOn = on; }, hush: on => { hushed = on; }, quiet: () => update(0, false, 0, 0, false) };
}

// Gus's door and shotgun, synthesized (no recorded takes): a muzzle crack over a low thump, then the valley
// answering with three darker slaps; the break-open as dry metal clicks; the door as stick-slip pulses through
// three wood resonances.
function synthMill(actx, buf) {
  const rate = actx.sampleRate;
  function make(name, seconds, fill) {
    const b = buf[name] = actx.createBuffer(1, Math.floor(rate * seconds), rate), d = b.getChannelData(0);
    fill(d);
    let peak = 0; for (const v of d) peak = Math.max(peak, Math.abs(v));
    if (peak) for (let i = 0; i < d.length; i++) d[i] *= .9 / peak;
  }
  // Two-pole resonator, gain-normalized: f in Hz, q as decay per sample.
  function ring(f, q) {
    const w = 2 * Math.PI * f / rate, a1 = 2 * q * Math.cos(w), a2 = -q * q;
    let y1 = 0, y2 = 0;
    return x => { const y = x * (1 - q) + a1 * y1 + a2 * y2; y2 = y1; y1 = y; return y; };
  }
  make('shotgun', 5.5, d => {
    let lo = 0, lo2 = 0;
    const echoes = [[0, 1, 1], [.42, .34, .5], [1.08, .2, .32], [1.86, .1, .2]];
    for (let i = 0; i < d.length; i++) {
      const t = i / rate;
      let v = 0;
      for (const [at, gain, bright] of echoes) {
        const u = t - at;
        if (u < 0) continue;
        const n = Math.random() * 2 - 1;
        // Crack: wideband, 25 ms; body: noise that dies over ~0.5 s; the echoes are duller and longer.
        v += gain * (n * (at ? 0 : Math.exp(-u / .025)) + bright * n * Math.exp(-u / (at ? .55 : .32)) * .55);
      }
      lo += .18 * (v - lo); lo2 += .06 * (lo - lo2);
      const thump = Math.sin(2 * Math.PI * 52 * t) * Math.exp(-t / .12) * 1.4;
      d[i] = lo * .55 + lo2 * 1.1 + thump + (t < .03 ? v * .5 : 0);
    }
  });
  make('gunbreak', 2.2, d => {
    const clicks = [[0, 1, 2300], [.06, .5, 1500], [.42, .35, 900], [.55, .3, 950], [1.12, .45, 1200], [1.28, .45, 1150], [1.72, 1, 2100], [1.76, .6, 3200]];
    for (const [at, gain, f] of clicks) {
      const r = ring(f, .9985), start = Math.floor(at * rate);
      for (let i = 0; i < rate * .12 && start + i < d.length; i++) {
        const x = i < rate * .002 ? (Math.random() * 2 - 1) * gain : 0;
        d[start + i] += r(x) * 6;
      }
    }
  });
  make('door', 2.1, d => {
    const rs = [ring(310, .997), ring(730, .996), ring(1340, .994)];
    let next = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / rate;
      let x = 0;
      if (i >= next && t < 1.85) {
        x = 1;
        const hz = 26 + 30 * Math.sin(t * 2.3) ** 2 + 8 * Math.random();
        next = i + Math.floor(rate / hz);
      }
      const env = Math.min(1, t / .08) * Math.min(1, (2.05 - t) / .3);
      d[i] = env * (rs[0](x) * 1.2 + rs[1](x) * .8 + rs[2](x) * .35);
    }
  });
}

// Riding sounds without a recorded take: one hoof on bridge planks, and one breath out through the nostrils.
function synthRide(actx, buf) {
  const rate = actx.sampleRate;
  const make = (name, seconds, fill) => {
    const b = buf[name] = actx.createBuffer(1, Math.floor(rate * seconds), rate), d = b.getChannelData(0);
    fill(d);
    let peak = 0; for (const v of d) peak = Math.max(peak, Math.abs(v));
    for (let i = 0; i < d.length; i++) d[i] *= .9 / (peak || 1);
  };
  make('board', .34, d => {
    for (let i = 0; i < d.length; i++) {
      const t = i / rate, w = 2 * Math.PI * t;
      d[i] = Math.min(1, t * 900) * (Math.sin(w * 118) * Math.exp(-t * 17) + .62 * Math.sin(w * 207) * Math.exp(-t * 24)
        + .3 * Math.sin(w * 391) * Math.exp(-t * 38) + .12 * (Math.random() * 2 - 1) * Math.exp(-t * 90));
    }
  });
  make('squelch', .42, d => {      // something heavy put down in mud, and the mud letting go of it
    let lo = 0, a = 0, b = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / rate, n = Math.random() * 2 - 1, f = 190 + 620 * Math.max(0, t - .14) ** .8 + 60 * Math.sin(t * 61), k = 2 * Math.PI * f / rate;
      lo += .25 * (n - lo); b += k * (lo * .5 - a - .28 * b); a += k * b;                 // noise through a throat that opens
      const pop = .55 + .45 * Math.sign(Math.sin(2 * Math.PI * (17 + 34 * t) * t)) * Math.min(1, t * 9);
      d[i] = a * pop * Math.min(1, t * 160) * Math.exp(-Math.max(0, t - .2) * 13) + .5 * Math.sin(2 * Math.PI * 74 * t) * Math.exp(-t * 26);
    }
  });
  make('shake', 1.0, d => {        // a horse shaking himself: loose hide and mane, thirteen to the second
    let lo = 0, hi = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / rate, n = Math.random() * 2 - 1, beat = Math.abs(Math.sin(Math.PI * 8.3 * t));
      lo += .3 * (n - lo); hi += .02 * (lo - hi);
      d[i] = (lo - hi) * beat ** 3 * Math.sin(Math.PI * Math.min(1, t)) ** .6;
    }
  });
  make('bells', .55, d => {        // a few small sleigh bells, shaken once
    const tones = [2790, 3410, 4120, 4870, 5630, 6890].map(f => [f, Math.random() * .05, 9 + Math.random() * 9]);
    for (let i = 0; i < d.length; i++) {
      const t = i / rate;
      for (const [f, at, k] of tones) for (const again of [0, .07]) { const u = t - at - again; if (u > 0) d[i] += Math.sin(2 * Math.PI * f * u) * Math.exp(-u * k * 1.5) * Math.min(1, u * 900) * (again ? .45 : 1); }
    }
  });
  make('chime', 1.6, d => {        // a musical box's middle C
    for (let i = 0; i < d.length; i++) {
      const t = i / rate, w = 2 * Math.PI * 523.25 * t;
      d[i] = Math.min(1, t * 700) * (Math.sin(w) * Math.exp(-t * 3.4) + .42 * Math.sin(w * 2.01) * Math.exp(-t * 6) + .22 * Math.sin(w * 5.43) * Math.exp(-t * 15));
    }
  });
  make('tear', .4, d => {          // wrapping paper
    let lo = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / rate, n = Math.random() * 2 - 1; lo += .35 * (n - lo);
      d[i] = (n - lo) * (.35 + .65 * (Math.sin(2 * Math.PI * (38 + 60 * t) * t) > .1 ? 1 : 0)) * Math.sin(Math.PI * Math.min(1, t / .4)) ** .5;
    }
  });
  make('sip', .3, d => {          // water drawn in between his lips
    let lo = 0, hi = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / rate, n = Math.random() * 2 - 1, k = .10 + .22 * t / .3;
      lo += k * (n - lo); hi += .05 * (lo - hi);
      d[i] = (lo - hi) * (.55 + .45 * Math.sin(2 * Math.PI * (24 + 40 * t) * t)) * Math.sin(Math.PI * Math.min(1, t / .3)) ** 1.4;
    }
  });
  make('breath', .42, d => {
    let lo = 0, lo2 = 0, hi = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / rate, n = Math.random() * 2 - 1;
      lo += .16 * (n - lo); lo2 += .16 * (lo - lo2); hi += .03 * (lo2 - hi);
      const flutter = 1 + .22 * Math.sin(2 * Math.PI * 27 * t) * Math.exp(-t * 9);   // soft edge of the nostril
      d[i] = (lo2 - hi) * flutter * Math.min(1, t / .035) * Math.max(0, 1 - t / .42) ** 1.7;
    }
  });
}
