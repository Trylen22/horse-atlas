// Mud on a coat (mud.js says how much): COAT is the horse's, DOG the dog's. uMud: how much of him, 0 to 1. uWash: metres up
// him that the water has had it off. uDry: 0 wet and dark, 1 dry and pale.
const fresh=()=>({uMud:{value:0},uWash:{value:-1},uDry:{value:0}});
export const COAT=fresh(),DOG=fresh();

// Mud on a coat, laid on by where each bit of him is when he stands (the unposed vertex), so it moves with him.
// size: how many of the mesh's own units make a metre and a half or so of animal. hair: a tint and no more.
export function muddy(material,u,size=1,hair=false) {
  const was=material.onBeforeCompile,key=material.customProgramCacheKey?.();
  material.onBeforeCompile=(sh,r)=>{was?.call(material,sh,r);Object.assign(sh.uniforms,u);
    const end='#include <metalnessmap_fragment>';if(!sh.fragmentShader.includes(end))throw Error('mud: nowhere to put it');
    if(hair){sh.fragmentShader='uniform float uMud,uDry,uWash;\n'+sh.fragmentShader.replace(end,end+'\ndiffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.05,.033,.02),vec3(.21,.15,.095),uDry),.62*uMud*(1.-smoothstep(.9,1.5,uWash)));');return;}
    const top='void main() {';
    sh.vertexShader=sh.vertexShader.replace(top,'varying vec3 vMud;\n'+top+'\nvMud=position*'+size.toFixed(5)+';');
    sh.fragmentShader=sh.fragmentShader.replace(top,`varying vec3 vMud; uniform float uMud,uDry,uWash;
      float mudH(vec3 p){p=fract(p*.3183099+vec3(.71,.113,.419));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float mudN(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(mudH(i),mudH(i+vec3(1,0,0)),f.x),mix(mudH(i+vec3(0,1,0)),mudH(i+vec3(1,1,0)),f.x),f.y),mix(mix(mudH(i+vec3(0,0,1)),mudH(i+vec3(1,0,1)),f.x),mix(mudH(i+vec3(0,1,1)),mudH(i+vec3(1,1,1)),f.x),f.y),f.z);}
      `+top).replace(end,end+`
      if(uMud>.002) {
        float big=mudN(vMud*4.3),mid=mudN(vMud*13.),fine=mudN(vMud*47.),n=.5*big+.33*mid+.17*fine;
        float lim=mix(.80,.40,uMud),on=smoothstep(lim,lim+.07,n),left=smoothstep(uWash-.03,uWash+.07,vMud.y+.10*(mid-.5));
        float k=on*left,edge=k*(1.-k)*4.;
        vec3 mud=mix(vec3(.047,.030,.018),vec3(.205,.145,.09),uDry)*(.62+.42*mid+.38*fine);
        diffuseColor.rgb=mix(diffuseColor.rgb,mud*(1.-.35*edge),k*(.93-.12*uDry*fine));
        roughnessFactor=mix(roughnessFactor,mix(.34+.25*fine,.97,uDry),k);
      }`);};
  material.customProgramCacheKey=()=>(key??'')+(hair?'-mudhair':'-mud'+size.toFixed(5));material.needsUpdate=true;
  return material;
}

