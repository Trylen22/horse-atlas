import * as T from 'three';

// Time of day as a fraction: 0 midnight, .25 sunrise, .5 noon, .75 sunset.
// MORNING puts the sun exactly where the fixed light used to be (30° up).
export const MORNING = .3494;
const DAY = 360;                      // seconds for a full day at 1×
const KEY = 'horseAtlasDayNight';
const deg = Math.PI/180, tau = 2*Math.PI;
const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
const lerp = (a,b,t) => a+(b-a)*t;
const add = (to,c,k) => { to.r += c.r*k; to.g += c.g*k; to.b += c.b*k; return to; };
// Also runs downhill: ramp(4,-2,x) is 0 at 4 and 1 at -2.
const ramp = (a,b,x) => { const t = clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };

// The Preetham model from three's Sky.js, evaluated for single directions, and the
// renderer's ACES curve. The dome draws the sky; this predicts the colour it will put
// behind the ridges so fog and haze can match without reading pixels back.
function skyModel(renderer) {
  const rayleighRGB = [5.804542996261093e-6,1.3562911419845635e-5,3.0265902468824876e-5];
  const mieRGB = [1.8399918514433978e14,2.7798023919660528e14,4.0790479543861094e14];
  const floor = [0,.0003,.00075], betaR = [0,0,0], betaM = [0,0,0];
  let E = 0, g = .8, low = 0;
  return {
    set(sunY, turbidity, rayleigh, mie, G) {
      E = 1000*Math.max(0,1-Math.exp(-(1.6110731556870734-Math.acos(clamp(sunY,-1,1)))/1.5));
      g = G; low = clamp(Math.pow(1-sunY,5),0,1);
      for (let i=0;i<3;i++) {
        betaR[i] = rayleighRGB[i]*rayleigh;
        betaM[i] = .434*.2*turbidity*1e-17*mieRGB[i]*mie;
      }
    },
    // Radiance toward (x,y,z) with the sun `toSun` (cosine) away, before tone mapping.
    air(y, toSun, out) {
      const zenith = Math.acos(clamp(y,0,1));
      const path = 1/(Math.cos(zenith)+.15*Math.pow(93.885-zenith/deg,-1.253));
      const rPhase = .05968310365946075*(1+(toSun*.5+.5)**2);
      const mPhase = .07957747154594767*(1-g*g)/Math.pow(1-2*g*toSun+g*g,1.5);
      for (let i=0;i<3;i++) {
        const fex = Math.exp(-(betaR[i]*8400+betaM[i]*1250)*path);
        const scatter = E*(betaR[i]*rPhase+betaM[i]*mPhase)/(betaR[i]+betaM[i]);
        const lin = Math.pow(scatter*(1-fex),1.5)*lerp(1,Math.sqrt(scatter*fex),low);
        out[i] = Math.pow((lin+.1*fex)*.04+floor[i],1/2.4);
      }
      return out;
    },
    // ACESFilmicToneMapping as in three's tonemapping_pars_fragment.
    display(c, out) {
      const k = renderer.toneMappingExposure/.6, r = c[0]*k, g = c[1]*k, b = c[2]*k;
      const fit = v => (v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081);
      const x = fit(.59719*r+.35458*g+.04823*b), y = fit(.07600*r+.90834*g+.01566*b), z = fit(.02840*r+.13383*g+.83777*b);
      out[0] = clamp(1.60475*x-.53108*y-.07367*z,0,1);
      out[1] = clamp(-.10208*x+1.10813*y-.00605*z,0,1);
      out[2] = clamp(-.00327*x-.07276*y+1.07602*z,0,1);
      return out;
    }
  };
}

// out = rise·cos(angle) + (up·cos(tilt) + lean·sin(tilt))·sin(angle)
function orbit(out, angle, rise, lean, tilt) {
  const c = Math.cos(angle), s = Math.sin(angle), k = s*Math.sin(tilt);
  return out.set(c*rise.x+k*lean.x, s*Math.cos(tilt), c*rise.z+k*lean.z);
}
// A light skimming the ground gives endless shadows: hold it a few degrees up.
function lift(out, from, least) {
  out.copy(from);
  if (out.y >= least) return out;
  const flat = Math.hypot(out.x,out.z) || 1, k = Math.sqrt(1-least*least)/flat;
  return out.set(out.x*k, least, out.z*k);
}

/* One time value drives everything any map shares: sun and moon, the sky dome's
   uniforms (`sky`: three's Sky uniforms plus the night ones landscape.js adds), stars,
   the directional light, hemisphere light, fog and exposure. Nothing here knows what
   stands on the map. Map pieces (ridges, forest, clouds, lamps, baked shade) call
   onTime(callback) and read the palette `now`; see its fields below.
   sunDir is the shared direction of the one shadow-casting light: the sun by day,
   the moon at night. It is swapped while the light is dark, so nothing pops. */
export function dayNight({ scene, renderer, sun, hemi, sunDir, fog, sky }) {
  const model = skyModel(renderer), exposure = renderer.toneMappingExposure;
  const east = new T.Vector3(-.24,0,.97).normalize(), south = new T.Vector3(-.97,0,-.24).normalize();
  const moonEast = new T.Vector3(.2,0,.98).normalize(), moonSouth = new T.Vector3(-.98,0,.2).normalize();
  const sunAt = new T.Vector3(), moonAt = new T.Vector3();
  const a3 = [0,0,0], b3 = [0,0,0], c3 = [0,0,0], sunRGB = [0,0,0];
  const col = (r,g,b) => new T.Color().setRGB(r,g,b);
  const P = {   // linear colours
    hemiDay: new T.Color(0xc4d8f0), hemiDusk: col(1,.72,.5), hemiNight: new T.Color(0x93a7d6),
    soilDay: new T.Color(0x5d7038), soilNight: new T.Color(0x2b3a4a),
    moonLight: col(.60,.73,1), moonFace: col(1,.96,.86),
    blueZenith: col(.035,.075,.21), blueHorizon: col(.13,.17,.30),
    deepZenith: col(.016,.028,.075), deepHorizon: col(.040,.058,.115),
  };
  const tmp = new T.Color(), tmp2 = new T.Color();
  // The palette handed to onTime callbacks. Colours are linear; "shown" ones are as displayed
  // (after the tone curve), for unlit materials that skip tone mapping.
  const now = {
    t: MORNING, elevation: 0, renderer,
    day: 1, golden: 0, night: 0,          // 0..1: daylight on the ground, low warm sun, night proper
    lamps: 0,                             // 0..1: lights that come on at dusk
    light: sunDir, lightPower: 0, moonlit: false, shade: 1,   // the shadow light, and how dark its shadows are
    sun: sunAt, moon: moonAt, toward: new T.Vector2(1,0),     // true directions; sun's compass heading
    horizonSun: new T.Color(), horizonFar: new T.Color(),     // shown sky behind the hills, toward and away from the sun
    ambient: new T.Color(), ambientMorning: new T.Color(),    // shown mid-grey under the current light, and at MORNING
    cloudLit: new T.Color(), cloudShade: new T.Color(), cloudGlow: new T.Color(), drift: new T.Vector2()
  };
  const hooks = [];
  const view = document.getElementById('view');
  const state = { t: MORNING, playing: true, speed: 1, reach: 3.6, elevation: 0, night: 0, moonlit: false };
  let minute = -1, touched = false, hold = 0;

  // Direct sunlight after its path through the air: redder and weaker toward the horizon.
  function sunlight(elevation) {
    const e = Math.max(elevation,0);
    const mass = 1/(Math.sin(e*deg)+.15*Math.pow(e+3.885,-1.253));
    sunRGB[0] = 1; sunRGB[1] = Math.exp(-.08*mass); sunRGB[2] = Math.exp(-.22*mass);
    return 5.2*Math.exp(-.05*mass)/.905;
  }
  function horizon(azimuthX, azimuthZ, out) {   // sky just above the hills, before tone mapping
    const y = .06, k = Math.sqrt(1-y*y);
    const s = sky.sunPosition.value;
    model.air(y, azimuthX*k*s.x+y*s.y+azimuthZ*k*s.z, out);
    const d = sky.daylight.value, n = 1-Math.exp(-4*y), w = Math.exp(-2*y), warm = sky.warm.value;
    out[0] *= lerp(1,warm.r,w); out[1] *= lerp(1,warm.g,w); out[2] *= lerp(1,warm.b,w);
    out[0] = out[0]*d+lerp(sky.nightHorizon.value.r,sky.nightZenith.value.r,n);
    out[1] = out[1]*d+lerp(sky.nightHorizon.value.g,sky.nightZenith.value.g,n);
    out[2] = out[2]*d+lerp(sky.nightHorizon.value.b,sky.nightZenith.value.b,n);
    return out;
  }

  // An unlit mid-tone surface under `light`, as the tone curve would show it.
  function shown(light, out) {
    a3[0] = .25*light.r; a3[1] = .25*light.g; a3[2] = .25*light.b;
    return model.display(a3,out);
  }

  function apply() {
    const t = state.t, hour = tau*(t-.25);
    orbit(sunAt, hour, east, south, 32*deg);
    orbit(moonAt, hour-Math.PI+.16, moonEast, moonSouth, 36*deg);
    const el = Math.asin(sunAt.y)/deg, moonEl = Math.asin(moonAt.y)/deg;
    const day = ramp(-6,12,el);              // daylight reaching the ground
    const golden = ramp(26,3,el);            // long warm light near the horizon
    const low = ramp(13,1.5,el);
    const dark = ramp(-3,-11,el);            // night proper
    const moonUp = ramp(0,9,moonEl);
    state.elevation = el; state.night = dark;
    now.t = t; now.elevation = el; now.day = day; now.golden = golden; now.night = dark;

    // Sky: hazier, more scattering near the horizon; the scattering dies out by nautical dusk.
    // The eye opens up as the light goes: without it dusk reads darker than moonlight.
    renderer.toneMappingExposure = exposure*(1+.12*ramp(14,2,el)+.22*ramp(1,-6,el));
    const turbidity = lerp(2,8.5,golden), rayleigh = lerp(2.8,3,golden), mie = lerp(.004,.0055,golden), G = .8;
    lift(sky.sunPosition.value, sunAt, Math.sin(-1.5*deg));
    sky.turbidity.value = turbidity; sky.rayleigh.value = rayleigh;
    sky.mieCoefficient.value = mie; sky.mieDirectionalG.value = G;
    sky.daylight.value = ramp(-10,-1.5,el);
    // Preetham's low sun stays pale once tone mapped: redden the air near the horizon, as ozone and dust do.
    sky.warm.value.setRGB(lerp(1,.92,low),lerp(1,.6,low),lerp(1,.3,low));
    model.set(sky.sunPosition.value.y, turbidity, rayleigh, mie, G);
    const below = ramp(1.5,-5,el), deep = ramp(-4,-13,el), glow = below*(1+.35*moonUp*dark);
    sky.nightZenith.value.copy(P.blueZenith).lerp(P.deepZenith,deep).multiplyScalar(glow);
    sky.nightHorizon.value.copy(P.blueHorizon).lerp(P.deepHorizon,deep).multiplyScalar(glow);
    sky.stars.value = 2.2*ramp(-4,-12,el);
    sky.moonDir.value.copy(moonAt);
    sky.moon.value.copy(P.moonFace).multiplyScalar(ramp(-3,3,moonEl)*ramp(3,-5,el));
    now.drift.set(2*t,t);                    // whole turns of a cloud field per day: no seam at midnight

    // The one directional light.
    const moonlit = el < -3.5;
    const sunPower = sunlight(el)*ramp(-3,2.5,el), moonPower = .95*moonUp*ramp(-4,-10,el);
    lift(sunDir, moonlit ? moonAt : sunAt, Math.sin(6*deg));
    if (moonlit) { sun.color.copy(P.moonLight); sun.intensity = moonPower; }
    else { sun.color.setRGB(sunRGB[0],sunRGB[1],sunRGB[2]); sun.intensity = sunPower; }
    // Soft moon shadows: a wider map spreads the same texels, and the shadow is lighter.
    // Both change only at the swap, while the light is dark.
    sun.shadow.intensity = moonlit ? .8 : 1;
    state.reach = moonlit ? 8 : 3.6; state.moonlit = moonlit;
    now.moonlit = moonlit; now.lightPower = sun.intensity;
    now.shade = moonlit ? .55*Math.min(1,moonPower/.6) : Math.min(1,sunPower/2.6);

    // Sky light and bounce. The night floor keeps a bay horse readable.
    hemi.color.copy(P.hemiNight).lerp(tmp.copy(P.hemiDay).lerp(P.hemiDusk,golden*.7),day);
    hemi.groundColor.copy(P.soilNight).lerp(P.soilDay,day);
    const afterglow = ramp(-13,-4,el)*ramp(9,0,el);   // the sky still lights the ground for a while
    hemi.intensity = lerp(.74,1.25,day)+.42*afterglow+.8*golden*day;
    scene.environmentIntensity = .7*lerp(.22,1,day);

    // Fog and far ground take the horizon's radiance; hills can take its displayed colour.
    const az = Math.hypot(sunAt.x,sunAt.z) || 1, sx = sunAt.x/az, sz = sunAt.z/az;
    const c = Math.cos(28*deg), s = Math.sin(28*deg);
    horizon(sx*c-sz*s, sx*s+sz*c, a3);       // beside the sun, clear of its glare
    horizon(-sx, -sz, b3);
    fog.setRGB(lerp(b3[0],a3[0],.4),lerp(b3[1],a3[1],.4),lerp(b3[2],a3[2],.4));
    model.display(a3,c3); now.horizonSun.setRGB(c3[0],c3[1],c3[2]);
    model.display(b3,c3); now.horizonFar.setRGB(c3[0],c3[1],c3[2]);
    now.toward.set(sx,sz);

    // For unlit scenery: the light the ground is getting, as a mid-grey would show it.
    tmp.copy(hemi.color).multiplyScalar(hemi.intensity*.55);
    tmp2.copy(sun.color).multiplyScalar(sun.intensity*.11);
    tmp.add(tmp2);
    shown(tmp,c3); now.ambient.setRGB(c3[0],c3[1],c3[2]);

    // Clouds keep the sun a little after the ground loses it.
    const high = sunlight(Math.max(el,1.5))*ramp(-8,-.5,el);
    tmp2.setRGB(sunRGB[0],sunRGB[1],sunRGB[2]);
    tmp.copy(hemi.color).multiplyScalar(hemi.intensity*lerp(.3,1,day));
    add(add(now.cloudLit.copy(tmp2).multiplyScalar(.3*high),tmp,.5),P.moonLight,.22*moonPower);
    add(now.cloudShade.copy(tmp2).multiplyScalar(.07*high),tmp,.95);
    now.cloudGlow.copy(tmp2).multiplyScalar(.16*high*(.4+.6*golden));

    now.lamps = ramp(2,-4.5,el);
    if (view) view.classList.toggle('night', el < -.5);
    for (const hook of hooks) hook(now);
  }
  // Called now and whenever the time of day changes. Keep it cheap: it can run every frame.
  state.onTime = hook => { hooks.push(hook); hook(now); return state; };
  state.now = now;

  // ── "Time of day" in the menu panel ──
  const slider = document.getElementById('tod'), readout = document.getElementById('todV');
  const play = document.getElementById('todPlay'), speeds = [...document.querySelectorAll('[data-tods]')];
  const clock = t => {
    const minutes = Math.round(t*1440)%1440, h = Math.floor(minutes/60), m = minutes%60;
    return ((h+11)%12+1)+':'+String(m).padStart(2,'0')+(h<12 ? ' am' : ' pm');
  };
  function showTime() {
    if (!slider) return;
    const minutes = Math.round(state.t*1440)%1440;
    if (minutes === minute) return;
    minute = minutes;
    slider.value = minutes/60;
    slider.setAttribute('aria-valuetext', readout.value = clock(state.t));
    slider.closest('.slide').classList.toggle('changed', Math.abs(minutes/60-slider.defaultValue) > .02);
  }
  function showControls() {
    if (!play) return;
    play.classList.toggle('on', state.playing);
    play.textContent = state.playing ? 'Pause' : 'Play';
    play.setAttribute('aria-pressed', state.playing);
    for (const b of speeds) b.classList.toggle('on', +b.dataset.tods === state.speed);
  }
  function save() {
    touched = true;
    try { localStorage.setItem(KEY, JSON.stringify({ t: +state.t.toFixed(4), playing: state.playing, speed: state.speed })); } catch (e) {}
  }
  try {   // only someone who has used the control gets their time back; everyone else starts in the morning
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && saved.t >= 0 && saved.t < 1) {
      state.t = saved.t; state.playing = !!saved.playing; state.speed = saved.speed === 4 ? 4 : 1; touched = true;
    }
  } catch (e) {}
  if (slider) {
    slider.addEventListener('input', () => {
      state.t = (slider.value/24)%1; hold = performance.now()+700;   // the cycle waits while you drag
      minute = -1; apply(); showTime(); save();
    });
    play.addEventListener('click', () => { state.playing = !state.playing; showControls(); save(); });
    for (const b of speeds) b.addEventListener('click', () => { state.speed = +b.dataset.tods; showControls(); save(); });
    addEventListener('pagehide', () => { if (touched) save(); });
  }

  let drawn = -1;
  state.update = dt => {
    if (state.playing && performance.now() > hold) state.t = (state.t+dt*state.speed*(state.rate??1)/DAY)%1;
    if (state.t === drawn) return;
    drawn = state.t;
    apply(); showTime();
  };
  state.set = t => { state.t = ((t%1)+1)%1; state.update(0); };
  // The first pass is the morning, the light every map's colours were painted for.
  const start = state.t;
  state.t = MORNING; apply(); now.ambientMorning.copy(now.ambient);
  state.t = start; state.update(0); showControls();
  return state;
}
