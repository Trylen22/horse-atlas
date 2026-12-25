// What can be seen from here, and where on the screen each part shows best. Every part is drawn small in a flat colour
// of its own, and the picture is read back: a part behind another has no pixels.
import * as T from 'three';

export function createSight(renderer,scene,camera) {
  const target=new T.WebGLRenderTarget(4,4,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  const flat=new T.ShaderMaterial({
    uniforms:{id:{value:new T.Vector2()},halved:{value:9}}, side:T.DoubleSide, blending:T.NoBlending,
    vertexShader:'varying float across; void main(){ vec4 w=modelMatrix*vec4(position,1.); across=w.z; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader:'uniform vec2 id; uniform float halved; varying float across; void main(){ if(across>halved) discard; gl_FragColor=vec4(id,1.,1.); }'
  });
  let W=0,H=0,ids=new Uint16Array(0);
  // items: the parts to draw. all: every part there is. halved: those cut down the middle, or null.
  function look(items,all,halved,aspect) {
    W=400; H=Math.max(1,Math.round(W/aspect)); target.setSize(W,H);
    const shown=all.map(m=>m.visible), draw=new Set(items), back=scene.background, hooks=items.map(m=>m.onBeforeRender);
    all.forEach(m=>{ m.visible=draw.has(m); });
    items.forEach((m,i)=>{ m.onBeforeRender=()=>{
      flat.uniforms.id.value.set((i&255)/255,(i>>8)/255); flat.uniforms.halved.value=halved?.(m)?0:9; flat.uniformsNeedUpdate=true;
    }; });
    const was=renderer.getRenderTarget(), px=new Uint8Array(W*H*4);
    scene.background=null; scene.overrideMaterial=flat;
    try {
      renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene,camera);
      renderer.readRenderTargetPixels(target,0,0,W,H,px);
    } finally {
      renderer.setRenderTarget(was); scene.overrideMaterial=null; scene.background=back;
      all.forEach((m,i)=>{ m.visible=shown[i]; }); items.forEach((m,i)=>{ m.onBeforeRender=hooks[i]; });
    }
    ids=new Uint16Array(W*H);
    for (let i=0;i<ids.length;i++) ids[i]=px[i*4+2]>200?px[i*4]+px[i*4+1]*256+1:0;
    // How far each pixel is from the edge of its own part, in two passes.
    const deep=new Uint16Array(W*H), same=(i,j)=>ids[j]===ids[i]?deep[j]:0;
    for (let y=1;y<H-1;y++) for (let x=1;x<W-1;x++) { const i=y*W+x; if (ids[i]) deep[i]=1+Math.min(same(i,i-1),same(i,i-W),same(i,i-W-1),same(i,i-W+1)); }
    const sum=new Map();
    for (let y=H-2;y>0;y--) for (let x=W-2;x>0;x--) {
      const i=y*W+x, k=ids[i]; if (!k) continue;
      deep[i]=Math.min(deep[i],1+Math.min(same(i,i+1),same(i,i+W),same(i,i+W+1),same(i,i+W-1)));
      const s=sum.get(k)||{n:0,x:0,y:0,best:-1e9}; s.n++; s.x+=x; s.y+=y; sum.set(k,s);
    }
    for (let y=1;y<H-1;y++) for (let x=1;x<W-1;x++) {
      const i=y*W+x, s=ids[i] && sum.get(ids[i]); if (!s) continue;
      const v=Math.min(deep[i],12)-.06*Math.hypot(x-s.x/s.n,y-s.y/s.n); if (v>s.best) { s.best=v; s.at=[x,y]; }
    }
    // As three.js counts the screen: -1 to 1, up and to the right.
    return new Map([...sum].map(([k,s])=>[items[k-1],{size:s.n,x:(s.at[0]+.5)*2/W-1,y:(s.at[1]+.5)*2/H-1}]));
  }
  // Is this part what shows at a point of the last picture, give or take two pixels?
  function shows(items,m,x,y) {
    const k=items.indexOf(m)+1, a=Math.floor((x+1)*W/2), b=Math.floor((y+1)*H/2);
    for (let j=b-2;j<=b+2;j++) for (let i=a-2;i<=a+2;i++) if (i>=0 && j>=0 && i<W && j<H && ids[j*W+i]===k) return true;
    return false;
  }
  return {look,shows};
}
