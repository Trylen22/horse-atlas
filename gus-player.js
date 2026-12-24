// Free-roam Gus. The scripted mill encounter owns a separate rig in gus.js.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { steady } from './steady.js';

const speeds = [0, 1.13, 3.3, 4.7, 6.6];
const clips = ['Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop'];
const cadence = [1, 1.13, 6, 6, 8.12]; // sole travel in metres per clip second
const lift = [.003, 0, .043, .043, .058];

export function createGusPlayer({scene, region, obstacles, horse, showGait}) {
  const group = new T.Group(), held = new Set();
  const state = {x:0, z:0, yaw:0, v:0, gait:0};
  const api = {state, group, active:false, steer:0};
  let loading, mixer, actions, current, boxes, refresh, remaining = 0;
  group.name = 'Gus Varga';
  group.visible = false;
  scene.add(group);
  api.load = () => loading ??= steady('assets/gus-player.glb?v=2').then(file => new GLTFLoader().parseAsync(file, 'assets/')).then(({scene:model, animations}) => {
    mixer = new T.AnimationMixer(model);
    actions = clips.map(name => mixer.clipAction(T.AnimationClip.findByName(animations, name)));
    model.traverse(o => {
      if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; }
    });
    group.add(model);
  }).catch(error => { loading = null; throw error; });

  function nearby(x,z) {
    boxes = region ? region.nearby(x,z,6,obstacles.slice()) : obstacles;
    refresh = .2;
  }
  function free(x,z) {
    if (region && !region.walkable(x,z)) return false;
    const h = horse().state;
    if (Math.hypot(x-h.x,z-h.z) < 1.25) return false;
    return !boxes.some(([l,r,b,t]) => x>l-.26 && x<r+.26 && z>b-.26 && z<t+.26);
  }
  api.enter = () => {
    const h = horse().state;
    nearby(h.x,h.z);
    for (const radius of [2.3,3.8,5]) for (let i=0; i<12; i++) {
      const angle = h.yaw + Math.PI/2 + i*Math.PI/6;
      const x = h.x + radius*Math.cos(angle), z = h.z - radius*Math.sin(angle);
      if (!free(x,z)) continue;
      Object.assign(state,{x,z,yaw:h.yaw,v:0,gait:0});
      group.visible = api.active = true;
      current = actions[0].reset().play();
      api.update(0);
      return true;
    }
    return false;
  };
  api.leave = () => {
    group.visible = api.active = false;
    held.clear(); api.steer = remaining = 0;
    mixer.stopAllAction();
  };
  api.setGait = g => showGait(state.gait = T.MathUtils.clamp(g,0,4));
  api.turn = n => { remaining = n*Math.PI/2; };
  api.key = (e,down) => {
    if (!api.active || ['Escape','KeyM','KeyP','KeyC'].includes(e.code)) return false;
    if (!down) { held.delete(e.code); return true; }
    if (e.code.startsWith('Arrow') || e.code==='Space') e.preventDefault();
    if (e.repeat) return true;
    held.add(e.code);
    if (/^Digit[1-5]$/.test(e.code)) api.setGait(+e.code[5]-1);
    if (['KeyW','ArrowUp'].includes(e.code)) api.setGait(state.gait+1);
    if (['KeyS','ArrowDown'].includes(e.code)) api.setGait(state.gait-1);
    if (e.code==='Space') api.setGait(0);
    if (e.code==='KeyQ') api.turn(1);
    if (e.code==='KeyE' && e.shiftKey) api.turn(-1);
    if (e.code==='KeyR') api.turn(2);
    return true;
  };
  window.addEventListener('blur', () => { held.clear(); api.steer = 0; });
  api.update = dt => {
    if (!api.active) return;
    const manual = api.steer || (Number(held.has('KeyA')||held.has('ArrowLeft'))-Number(held.has('KeyD')||held.has('ArrowRight')));
    if (manual) remaining = 0;
    const step = dt*(2.7-.18*state.v), delta = T.MathUtils.clamp(remaining,-step,step);
    state.yaw += manual*step+delta;
    remaining -= delta;
    state.v += T.MathUtils.clamp(speeds[state.gait]-state.v,-6*dt,4*dt);
    if ((refresh-=dt)<=0) nearby(state.x,state.z);
    if (state.v>0) {
      const x = state.x+Math.cos(state.yaw)*state.v*dt, z = state.z-Math.sin(state.yaw)*state.v*dt;
      if (free(x,z)) Object.assign(state,{x,z});
      else { state.v=0; api.setGait(0); }
    }
    group.position.set(state.x,region ? region.height(state.x,state.z) : 0,state.z);
    group.rotation.y = state.yaw+Math.PI/2;
    const band = state.v<.08 ? 0 : state.v<1.85 ? 1 : state.v<5.65 ? 2 : 4;
    if (current!==actions[band]) {
      current.fadeOut(.16);
      current = actions[band].reset().fadeIn(.16).play();
    }
    current.timeScale = band ? Math.max(.5,state.v/cadence[band]) : 1;
    mixer.update(dt);
    // Blend sole offsets with the actions so foot strikes meet the ground.
    group.children[0].position.y = [0,1,2,4].reduce((y,i) =>
      y + (actions[i].isRunning() ? actions[i].getEffectiveWeight()*lift[i] : 0), 0);
  };
  return api;
}
