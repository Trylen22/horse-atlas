import * as T from 'three';

// Time of day as a fraction: 0 midnight, .25 sunrise, .5 noon, .75 sunset.
// MORNING puts the sun exactly where the fixed light used to be (30° up).
export const MORNING = .3494;
const KEY = 'horseAtlasDayNight';
const deg = Math.PI/180, tau = 2*Math.PI;
const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
const lerp = (a,b,t) => a+(b-a)*t;
const add = (to,c,k) => { to.r += c.r*k; to.g += c.g*k; to.b += c.b*k; return to; };
// Also runs downhill: ramp(4,-2,x) is 0 at 4 and 1 at -2.
const ramp = (a,b,x) => { const t = clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };

// How long an hour of the day lasts, in real seconds at 1×. Light changes fastest around sunrise
// and sunset, so those hours run at about a third of the speed of night and half that of midday.
// Only the rate varies: t still passes through every value, in order.
const NIGHT = 25, MIDDAY = 38, TWILIGHT = 75;
export function hourLength(t) {
  const h = 24*t;
  const dawn = ramp(4.4,5.4,h)*ramp(7.9,6.9,h), dusk = ramp(15.9,17,h)*ramp(20,19,h);
  return lerp(lerp(NIGHT,MIDDAY,ramp(5.4,7,h)*ramp(19,17.5,h)),TWILIGHT,Math.max(dawn,dusk));
}

// A colour grade inside the tone curve, so it costs no extra pass. In dim light the eye loses
// colour, greens and reds first, and shadows take the sky's colour; anything bright keeps its own.
// rgb: what the shadows lean toward, w: how far. All zero (any material that lacks the uniform, and
// other renderers, which use plain ACES) leaves the picture alone. A plain object: three clones
// vectors for each material but shares this one.
const grade = { x: 1, y: 1, z: 1, w: 0 };
{
  const pars = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
  if (!T.ShaderChunk.tonemapping_pars_fragment.includes(pars)) throw new Error('Tone mapping chunk changed: update daynight.js');
  T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace(pars,`
    uniform vec4 grade;
    vec3 CustomToneMapping( vec3 color ) {
      color = ACESFilmicToneMapping( color );
      float l = dot( color, vec3( .2126, .7152, .0722 ) );
      return mix( color, l*grade.rgb, grade.w*
        ( 1. - smoothstep( .06, .5, l ) )*( 1. - smoothstep( .12, .34, color.r - color.b ) ) );
    }`);
  for (const lib of Object.values(T.ShaderLib))
    if (lib.fragmentShader.includes('<tonemapping_fragment>')) lib.uniforms.grade = { value: grade };
}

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
  renderer.toneMapping = T.CustomToneMapping;
  const model = skyModel(renderer), exposure = renderer.toneMappingExposure;
  const east = new T.Vector3(-.24,0,.97).normalize(), south = new T.Vector3(-.97,0,-.24).normalize();
  const moonEast = new T.Vector3(.2,0,.98).normalize(), moonSouth = new T.Vector3(-.98,0,.2).normalize();
  const sunAt = new T.Vector3(), moonAt = new T.Vector3();
  const a3 = [0,0,0], b3 = [0,0,0], c3 = [0,0,0], sunRGB = [0,0,0];
  const col = (r,g,b) => new T.Color().setRGB(r,g,b);
  const P = {   // linear colours
    hemiDay: new T.Color(0xc4d8f0), hemiDusk: col(.62,.62,.86), hemiBlue: col(.50,.60,1), hemiNight: new T.Color(0x93a7d6),
    soilDay: new T.Color(0x5d7038), soilNight: new T.Color(0x2b3a4a),
    bolt: col(.80,.90,1.25), moonLight: col(.62,.76,1), afterglow: col(1,.68,.62),
    ember: col(1.75,.50,.07), rose: col(.92,.24,.36), moonFace: col(1,.96,.86),
    coral: col(1.9,.60,.23), pink: col(.95,.27,.34), plum: col(.40,.19,.30), violet: col(.075,.035,.17),
    blueZenith: col(.035,.075,.21), blueHorizon: col(.13,.17,.30),
    deepZenith: col(.013,.024,.070), deepHorizon: col(.040,.070,.135),
  };
  const tmp = new T.Color(), tmp2 = new T.Color(), tmpDir = new T.Vector3();
  // The palette handed to onTime callbacks. Colours are linear; "shown" ones are as displayed
  // (after the tone curve), for unlit materials that skip tone mapping.
  const now = {
    t: MORNING, elevation: 0, renderer,
    day: 1, golden: 0, night: 0,          // 0..1: daylight on the ground, low warm sun, night proper
    lamps: 0,                             // 0..1: lights that come on at dusk
    light: sunDir, lightPower: 0, moonlit: false, shade: 1,   // the shadow light, and how dark its shadows are
    lightColor: sun.color,
    sun: sunAt, moon: moonAt, toward: new T.Vector2(1,0),     // true directions; sun's compass heading
    fire: 0,                              // 0..1: the last light, coming up from under the clouds and onto the summits
    rake: 0,                              // 0..1: how much a low light rakes through grass and crowns; 0 in the morning
    canopy: 0, cover: 0,                  // 0..1: tree cover over the rider: set by the map, and as the eye has adjusted to it
    hazeSun: new T.Color(), hazeFar: new T.Color(),   // fog toward and away from the sun, for materials that mix it after the sRGB curve
    sunward: new T.Color(),                                   // shown sky behind the hills right under the sun
    horizonSun: new T.Color(), horizonFar: new T.Color(),     // shown sky behind the hills, toward and away from the sun
    skySun: new T.Color(), skyFar: new T.Color(), skyHigh: new T.Color(),   // the sky's own light, before the tone curve: low toward the sun, low away from it, and well up
    ambient: new T.Color(), ambientMorning: new T.Color(),    // shown mid-grey under the current light, and at MORNING
    cloudLit: new T.Color(), cloudShade: new T.Color(), cloudGlow: new T.Color(), drift: new T.Vector2()
  };
  const hooks = [];
  const view = document.getElementById('view');
  const state = { t: MORNING, playing: true, speed: 1, reach: 3.6, elevation: 0, night: 0, moonlit: false, bolt: 0 };
  state.flash = v => { if (v === state.bolt) return; state.bolt = v; apply(); };
  let minute = -1, touched = false, hold = 0;

  // Direct sunlight after its path through the air: warmer and weaker toward the horizon. The true
  // path grows without limit and leaves only deep red, which turns green ground to mud, so past
  // the light of a 19° sun it levels off at amber.
  function sunlight(elevation) {
    const e = Math.max(elevation,0);
    let mass = 1/(Math.sin(e*deg)+.15*Math.pow(e+3.885,-1.253));
    if (mass > 3) mass = 3+5*(1-Math.exp((3-mass)/7.5));
    sunRGB[0] = 1; sunRGB[1] = Math.exp(-.08*mass); sunRGB[2] = Math.exp(-.22*mass);
    return 5.2*Math.exp(-.05*mass)/.905;
  }
  // The same bands as twilight() in landscape.js.
  function twilight(y, facing) {
    const f = .5+.5*facing;
    return [Math.exp(-8*y)*f*f*f, Math.exp(-(((y-.17)/.15)**2))*(.3+.7*f)];
  }
  function horizon(azimuthX, azimuthZ, out, y = .06) {   // the sky at that height, just above the hills unless told, before tone mapping
    const k = Math.sqrt(1-y*y);
    const s = sky.sunPosition.value;
    model.air(y, azimuthX*k*s.x+y*s.y+azimuthZ*k*s.z, out);
    const d = sky.daylight.value, n = 1-Math.exp(-4*y), warm = sky.warm.value;
    const f = .5+.5*(azimuthX*now.toward.x+azimuthZ*now.toward.y), low = (1-warm.b)/.68;
    const w = Math.exp(-lerp(.7,2,f)*y);
    out[0] *= lerp(1,lerp(1-.26*low,1,f*f),w); out[1] *= lerp(1,lerp(1-.24*low,warm.g,f*f),w);
    out[2] *= lerp(1,lerp(1+.1*low,warm.b,f*f),w);
    const [ember,rose] = twilight(y,azimuthX*now.toward.x+azimuthZ*now.toward.y);
    for (const [i,c] of ['r','g','b'].entries())
      out[i] = out[i]*d+lerp(sky.nightHorizon.value[c],sky.nightZenith.value[c],n)+ember*sky.ember.value[c]+rose*sky.rose.value[c];
    return out;
  }

  // An unlit mid-tone surface under `light`, as the tone curve would show it.
  function shown(light, out) {
    a3[0] = .25*light.r; a3[1] = .25*light.g; a3[2] = .25*light.b;
    return model.display(a3,out);
  }

  const encode = c => Math.pow(Math.max(c,0),1/2.2);
  let morningHaze = null;
  function apply() {
    const t = state.t, hour = tau*(t-.25);
    orbit(sunAt, hour, east, south, 32*deg);
    orbit(moonAt, hour-Math.PI+.16, moonEast, moonSouth, 36*deg);
    const el = Math.asin(sunAt.y)/deg, moonEl = Math.asin(moonAt.y)/deg;
    const day = ramp(-6,12,el);              // daylight reaching the ground
    const golden = ramp(26,3,el);            // long warm light near the horizon
    const low = ramp(17,2,el);
    const dark = ramp(-3,-11,el);            // night proper
    const moonUp = ramp(0,9,moonEl);
    state.elevation = el; state.night = dark;
    now.t = t; now.elevation = el; now.day = day; now.golden = golden; now.night = dark;

    // Sky: hazier, more scattering near the horizon; the scattering dies out by nautical dusk.
    // The eye opens up as the light goes: without it dusk reads darker than moonlight.
    // It opens up under trees as well, by day.
    const cover = now.cover;
    renderer.toneMappingExposure = exposure*(1+.12*ramp(14,2,el)+.22*ramp(1,-6,el))*(1+.2*cover*day);
    const turbidity = lerp(2,4.2,golden), rayleigh = lerp(2.8,3,golden), mie = lerp(.004,.0045,golden), G = .8;
    lift(sky.sunPosition.value, sunAt, Math.sin(-1.5*deg));
    sky.turbidity.value = turbidity; sky.rayleigh.value = rayleigh;
    sky.mieCoefficient.value = mie; sky.mieDirectionalG.value = G;
    sky.daylight.value = ramp(-10,-1.5,el)*(1-.60*ramp(15,1,el));   // the high sky deepens before the horizon does
    // Preetham's low sun stays pale once tone mapped: redden the air near the horizon, as ozone and dust do.
    sky.warm.value.setRGB(1,lerp(1,.54,low),lerp(1,.32,low));
    model.set(sky.sunPosition.value.y, turbidity, rayleigh, mie, G);
    const below = ramp(1.5,-5,el), deep = ramp(-4,-13,el), glow = below*(1+.35*moonUp*dark);
    sky.nightZenith.value.copy(P.blueZenith).lerp(P.deepZenith,deep).multiplyScalar(glow);
    sky.nightHorizon.value.copy(P.blueHorizon).lerp(P.deepHorizon,deep).multiplyScalar(glow);
    // Overhead the warm air and the blue cancel to slate as the sun goes: violet lies over them for that half hour.
    const fire = ramp(13,2,el)*ramp(-9,-2.5,el);
    now.fire = fire; add(sky.nightZenith.value,P.violet,fire);
    const glowing = ramp(16,2,el)*ramp(-11,-2,el);
    sky.ember.value.copy(P.ember).multiplyScalar(.85*glowing);
    sky.rose.value.copy(P.rose).multiplyScalar(.24*ramp(7,-1,el)*ramp(-10,-3,el));
    // How much of the clear blue shows overhead, the glare round the sun, and which way the clouds are lit from.
    sky.clear.value = ramp(-5,5,el)*lerp(1,.86,ramp(20,3,el));
    sky.glare.value.setRGB(1,lerp(.92,.50,low),lerp(.78,.16,low)).multiplyScalar(ramp(-3,2,el)*lerp(.5,.85,low));
    lift(tmpDir,el < -7 ? moonAt : sunAt,.12); sky.sunFlat.value.set(tmpDir.x,tmpDir.z);
    const az = Math.hypot(sunAt.x,sunAt.z) || 1, sx = sunAt.x/az, sz = sunAt.z/az;
    now.toward.set(sx,sz); sky.toward.value.copy(now.toward);
    sky.stars.value = 2.2*ramp(-4,-12,el);
    sky.moonDir.value.copy(moonAt);
    sky.moon.value.copy(P.moonFace).multiplyScalar(ramp(-3,3,moonEl)*ramp(3,-5,el));
    now.drift.set(2*t,t);                    // whole turns of a cloud field per day: no seam at midnight

    // The one directional light: the sun, then the afterglow over the hills it set behind, then the moon.
    const moonlit = el < -7;
    const direct = ramp(-2,3,el), glowPower = 1.2*ramp(-7,-1.5,el)*(1-direct), moonPower = 2.1*moonUp*ramp(-7,-12,el);
    const sunPower = sunlight(el)*direct*(1+.25*golden);
    lift(sunDir, moonlit ? moonAt : sunAt, Math.sin(8*deg));
    if (moonlit) { sun.color.copy(P.moonLight); sun.intensity = moonPower; }
    else {
      sun.intensity = sunPower+glowPower;
      const k = glowPower/Math.max(1e-4,sun.intensity);
      sun.color.setRGB(sunRGB[0],sunRGB[1],sunRGB[2]).lerp(P.afterglow,k);
    }
    // Soft moon shadows: a wider map spreads the same texels, and the shadow is lighter.
    // Both change only at the swap, while the light is dark. Under trees the crowns leak light.
    sun.shadow.intensity = (moonlit ? .86 : 1)*(1-.16*cover);
    state.reach = moonlit ? 8 : 3.6; state.moonlit = moonlit;
    now.moonlit = moonlit; now.lightPower = sun.intensity;
    now.shade = moonlit ? .6*Math.min(1,moonPower/1.2) : Math.min(1,sun.intensity/2.6);
    now.rake = moonlit ? .3*Math.min(1,moonPower) : golden;

    // Sky light and bounce. With a low sun the shadows are lit by the blue sky, not by the sun,
    // so they go cool against the warm key. The night floor keeps a bay horse readable.
    const blue = ramp(1,-7,el);
    hemi.color.copy(P.hemiDay).lerp(tmp.copy(P.hemiDusk).lerp(P.hemiBlue,blue),golden).lerp(P.hemiNight,dark);
    hemi.groundColor.copy(P.soilNight).lerp(P.soilDay,day);
    const afterglow = ramp(-16,-5,el)*ramp(9,0,el);   // the sky still lights the ground for a while
    hemi.intensity = (lerp(.74,1.25,day)+(1+.55*blue)*afterglow+.2*golden*day)*(1+.95*cover*lerp(.75,1,day));
    // Lightning (quests.js) lights the whole valley from above for an instant: ground, trees, clouds and haze.
    const bolt = state.bolt;
    if (bolt) { hemi.color.lerp(P.bolt,Math.min(.85,bolt)); hemi.intensity += 4.2*bolt; }
    scene.environmentIntensity = .7*lerp(.22,1,day)+.5*bolt;
    const dusk = golden*(1-dark);
    grade.x = lerp(.93,.80,dark); grade.y = lerp(.95,.98,dark); grade.z = lerp(1.35,1.62,dark);
    grade.w = .16*dusk*ramp(12,-2,el)+.60*dark;

    // Fog and far ground take the horizon's radiance; hills can take its displayed colour.
    const c = Math.cos(28*deg), s = Math.sin(28*deg);
    horizon(sx*c-sz*s, sx*s+sz*c, a3);       // beside the sun, clear of its glare
    horizon(-sx, -sz, b3);
    fog.setRGB(lerp(b3[0],a3[0],.4),lerp(b3[1],a3[1],.4),lerp(b3[2],a3[2],.4));
    if (bolt) fog.lerp(P.bolt,.32*Math.min(1,bolt));
    now.skySun.setRGB(a3[0],a3[1],a3[2]); now.skyFar.setRGB(b3[0],b3[1],b3[2]);
    horizon(-sz,sx,c3,.5);                   // to one side, and with the clear blue the dome puts there
    { const k = sky.clear.value; now.skyHigh.setRGB(c3[0]*lerp(1,.17,k),c3[1]*lerp(1,.44,k),c3[2]*lerp(1,.90,k)); }
    model.display(a3,c3); now.sunward.setRGB(c3[0],c3[1],c3[2]);
    model.display(b3,c3); now.horizonFar.setRGB(c3[0],c3[1],c3[2]);
    now.horizonSun.copy(now.sunward).lerp(now.horizonFar,.7*golden);   // for mist seen from every side
    // Materials that mix fog after the sRGB curve need an encoded colour, or haze goes dark and
    // muddy as the light drops. Anchored so that the morning keeps the haze it was painted with.
    morningHaze ??= tmp.copy(now.horizonFar).lerp(now.sunward,.29).clone();
    for (const c of ['r','g','b']) {
      const k = .85*morningHaze[c]/encode(morningHaze[c]), even = lerp(now.horizonFar[c],now.sunward[c],.29);
      now.hazeSun[c] = k*encode(lerp(even,now.sunward[c],golden)); now.hazeFar[c] = k*encode(lerp(even,now.horizonFar[c],golden));
    }

    // For unlit scenery: the light the ground is getting, as a mid-grey would show it.
    tmp.copy(hemi.color).multiplyScalar(hemi.intensity*.55);
    tmp2.copy(sun.color).multiplyScalar(sun.intensity*.11);
    tmp.add(tmp2);
    shown(tmp,c3); now.ambient.setRGB(c3[0],c3[1],c3[2]);

    // Clouds keep the sun a little after the ground loses it.
    const high = sunlight(Math.max(el,1.5))*ramp(-8,-.5,el);
    tmp2.setRGB(sunRGB[0],sunRGB[1],sunRGB[2]).lerp(P.afterglow,.75*ramp(5,-2,el));   // lit from below, last
    tmp.copy(hemi.color).multiplyScalar(hemi.intensity*lerp(.3,1,day));
    add(add(now.cloudLit.copy(tmp2).multiplyScalar(.3*high),tmp,lerp(.5,.16,golden*day)),P.moonLight,.075*moonPower);
    add(now.cloudShade.copy(tmp2).multiplyScalar(.07*high),tmp,lerp(.95,.42,golden*day));
    // Around sunset the last light comes up from under them: coral on the lit side, plum in the folds.
    const spent = ramp(1,-7,el);
    now.cloudLit.lerp(tmp.copy(P.coral).lerp(P.pink,spent),.88*fire);
    now.cloudLit.multiplyScalar(lerp(1,.62,dark)); now.cloudShade.multiplyScalar(lerp(1,.34,dark));   // dark against the stars
    now.cloudShade.lerp(tmp.copy(P.plum).multiplyScalar(lerp(1,.55,spent)),.80*fire);
    if (bolt) { add(now.cloudLit,P.bolt,1.5*bolt); add(now.cloudShade,P.bolt,.7*bolt); }
    now.cloudGlow.copy(tmp2).multiplyScalar(.2*high*(.4+.6*golden));

    now.lamps = ramp(2,-4.5,el);
    if (view) view.classList.toggle('night', el < -.5);
    state.air?.(now);   // a shower over it all (weather.js)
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

  let drawn = -1, sheltered = 0;
  state.stir = () => { drawn = -1; };   // work the palette out again at the next update, though the clock may stand still
  state.update = dt => {
    if (state.playing && performance.now() > hold) state.t = (state.t+dt*state.speed*(state.rate??1)/(24*hourLength(state.t)))%1;
    // Eyes take a second or two to adjust under trees and out in the open again.
    now.cover += (now.canopy-now.cover)*(1-Math.exp(-1.4*dt));
    if (state.t === drawn && Math.abs(now.cover-sheltered) < .004) return;
    drawn = state.t; sheltered = now.cover;
    apply(); showTime();
  };
  state.set = t => { state.t = ((t%1)+1)%1; state.update(0); };
  // The first pass is the morning, the light every map's colours were painted for.
  const start = state.t;
  state.t = MORNING; apply(); now.ambientMorning.copy(now.ambient);
  state.t = start; state.update(0); showControls();
  return state;
}
