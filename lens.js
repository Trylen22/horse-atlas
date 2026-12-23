// The last step of a frame. The world is drawn into our own smoothed buffer, then put on the screen with a little bloom,
// a grade and a fine grain.
//
// Why our own buffer: with the canvas's built-in antialiasing, Chrome's OpenGL path on NVIDIA drops whole draws at
// random (sky, hills, his body; about one frame in four on Chrome 159). atlas.js met the same thing and supersamples.
// The same four samples in a render target do not drop anything, and cost the same.
import * as T from 'three';

const FULL=`varying vec2 at; void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); }`;

export function lens(renderer) {
  const make=samples=>{
    const rt=new T.WebGLRenderTarget(4,4,{samples,depthBuffer:!!samples,resolveDepthBuffer:false,
      minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false});
    // Three only applies the tone curve and sRGB when drawing to the screen, or to what it takes for a headset's
    // screen. Materials here mix haze in after that curve, so the buffer has to look like a screen to them.
    // The format is named because three would otherwise give the two halves of the buffer different ones.
    if(samples){rt.isXRRenderTarget=true;rt.texture.colorSpace=T.SRGBColorSpace;rt.texture.internalFormat='RGBA8';}
    return rt;
  };
  const view=make(4),half=[make(0),make(0),make(0)],back=[make(0),make(0)];
  const size=new T.Vector2(),scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const triangle=new T.BufferGeometry();                    // one triangle over the whole screen
  triangle.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  triangle.setAttribute('uv',new T.Float32BufferAttribute([0,0,2,0,0,2],2));
  const quad=new T.Mesh(triangle);quad.frustumCulled=false;scene.add(quad);scene.matrixWorldAutoUpdate=false;
  const pass=(uniforms,fragmentShader)=>new T.ShaderMaterial({uniforms,vertexShader:FULL,fragmentShader,depthTest:false,depthWrite:false,toneMapped:false});
  const U=()=>({src:{value:null},add:{value:null},px:{value:new T.Vector2()}});

  // Only what is near white glows: the sun, its path on the water, lamps, lit cloud edges. Weighted by brightness so a
  // single glittering pixel cannot make the whole glow blink.
  const bright=pass(U(),`varying vec2 at; uniform sampler2D src; uniform vec2 px;
    vec4 tap(vec2 o){ vec3 c=texture2D(src,at+o*px).rgb; float l=max(c.r,max(c.g,c.b)); float k=smoothstep(.80,1.,l); return vec4(c*k,1.)/(1.+l*k); }
    void main(){ vec4 s=tap(vec2(-1.,-1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,1.))+tap(vec2(1.,1.)); gl_FragColor=vec4(s.rgb/s.a,1.); }`);
  const down=pass(U(),`varying vec2 at; uniform sampler2D src; uniform vec2 px;
    void main(){ vec3 c=texture2D(src,at).rgb*4.;
      c+=texture2D(src,at+px*vec2(-1.,-1.)).rgb+texture2D(src,at+px*vec2(1.,-1.)).rgb+texture2D(src,at+px*vec2(-1.,1.)).rgb+texture2D(src,at+px).rgb;
      gl_FragColor=vec4(c/8.,1.); }`);
  const up=pass(U(),`varying vec2 at; uniform sampler2D src,add; uniform vec2 px;
    void main(){ vec3 c=vec3(0.);
      c+=texture2D(src,at+px*vec2(-2.,0.)).rgb+texture2D(src,at+px*vec2(2.,0.)).rgb+texture2D(src,at+px*vec2(0.,-2.)).rgb+texture2D(src,at+px*vec2(0.,2.)).rgb;
      c+=2.*(texture2D(src,at+px*vec2(-1.,1.)).rgb+texture2D(src,at+px).rgb+texture2D(src,at+px*vec2(1.,-1.)).rgb+texture2D(src,at-px).rgb);
      gl_FragColor=vec4(.5*texture2D(add,at).rgb+.62*c/12.,1.); }`);
  const finish=pass({...U(),glow:{value:null},bloom:{value:0},seed:{value:0}},`varying vec2 at; uniform sampler2D src,glow; uniform float bloom,seed;
    float grain(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    void main(){
      vec3 c=texture2D(src,at).rgb;
      #ifdef GLOW
        vec3 g=texture2D(glow,at).rgb*bloom; c=1.-(1.-c)*(1.-min(g,1.));      // screen: never past white
      #endif
      // A little more life in dull colours, a gentle toe and shoulder, and corners a touch darker.
      float l=dot(c,vec3(.2126,.7152,.0722)),s=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
      c=mix(vec3(l),c,1.+.16*(1.-s));
      c=mix(c,c*c*(3.-2.*c),.16);
      vec2 v=at-.5; c*=1.-.30*dot(v,v);
      c+=(grain(gl_FragCoord.xy+seed)-.5)/255.;                               // breaks up bands in the sky
      gl_FragColor=vec4(c,1.);
    }`);
  finish.defines={GLOW:1};

  function draw(material,target,src,add) {
    const u=material.uniforms;u.src.value=src.texture;if(add)u.add.value=add.texture;
    u.px.value.set(1/src.width,1/src.height);
    quad.material=material;renderer.setRenderTarget(target);renderer.render(scene,camera);
  }
  const api={
    on:true,glow:true,strength:.55,view,
    render(world,eye) {
      if(!api.on){renderer.render(world,eye);return;}
      renderer.getDrawingBufferSize(size);
      const w=size.x,h=size.y;
      if(view.width!==w || view.height!==h) {
        view.setSize(w,h);
        half.forEach((t,i)=>t.setSize(Math.max(1,w>>(i+2)),Math.max(1,h>>(i+2))));
        back.forEach((t,i)=>t.setSize(half[i].width,half[i].height));
      }
      const info=renderer.info,reset=info.autoReset,clear=renderer.autoClear;
      renderer.setRenderTarget(view);renderer.render(world,eye);
      info.autoReset=false;renderer.autoClear=false;                          // the counters keep describing the world
      if(api.glow) {
        draw(bright,half[0],view);draw(down,half[1],half[0]);draw(down,half[2],half[1]);
        draw(up,back[1],half[2],half[1]);draw(up,back[0],back[1],half[0]);
        finish.uniforms.glow.value=back[0].texture;finish.uniforms.bloom.value=api.strength;
      }
      if(!!finish.defines.GLOW!==api.glow){if(api.glow)finish.defines.GLOW=1;else delete finish.defines.GLOW;finish.needsUpdate=true;}
      finish.uniforms.seed.value=(finish.uniforms.seed.value+7.13)%97;
      draw(finish,null,view);
      info.autoReset=reset;renderer.autoClear=clear;
    }
  };
  return api;
}
