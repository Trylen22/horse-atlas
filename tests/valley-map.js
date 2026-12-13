// A north-up shaded relief render, directly from the live elevation and biome samplers.
() => {
  const {ground,noise,forest,meadow,gorge,places,trails,ramp}=horse.region;
  const n=1600,cv=document.createElement('canvas');
  cv.height=cv.width=n;
  const g=cv.getContext('2d'),im=g.createImageData(n,n),h=new Float32Array(n*n);
  const at=(x,z)=>[(x+1600)/2,(z+2800)/2];
  for(let i=0;i<n;i++)for(let j=0;j<n;j++) h[i*n+j]=ground(j*2-1600,i*2-2800);
  const mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k);
  for(let i=0;i<n;i++)for(let j=0;j<n;j++) {
    const k=i*n+j,x=j*2-1600,z=i*2-2800,y=h[k];
    const dx=(h[k+1]??y)-(h[k-1]??y),dz=(h[k+n]??y)-(h[k-n]??y);
    const hillshade=(dx+dz+5)/Math.sqrt(50+dx*dx+dz*dz);
    const grain=noise(x,z,4),grove=noise(x,z,46);
    let rgb=mix([149,170,104],[220,191,101],meadow(x,z));
    const wood=Math.max(ramp(.49,.79,grove)*.64*(1-meadow(x,z)),forest(x,z));
    rgb=mix(rgb,[29,72,60],wood);
    if(Math.abs(x-757)<72 && Math.abs(z+471)<52)rgb=x%10<4?[76,121,51]:[182,176,91];
    rgb=mix(rgb,[140,132,115],ramp(75,160,y));
    rgb=mix(rgb,[237,232,212],ramp(168,284,y));
    let light=.59+.54*hillshade+.12*(grain-.5);
    if(y>20 && y%20<.47)light*=.88;
    if(y<-1 && (x>gorge(z)+18 || y<-35)) {
      rgb=[55,132,153];light=1.17+.11*noise(x,z,18);
    }
    for(let a=0;a<3;a++)im.data[k*4+a]=rgb[a]*light;
    im.data[k*4+3]=255;
  }
  g.putImageData(im,0,0);
  g.lineJoin='round';g.lineCap='round';
  for(const path of trails) {
    g.beginPath();
    for(const p of path)g.lineTo(...at(...p));
    g.lineWidth=4;g.strokeStyle='#60392388';g.stroke();
    g.lineWidth=2;g.strokeStyle='#ffdf98';g.stroke();
  }
  g.fillStyle='#fcf1ca';
  g.fillRect(...at(-52,-36),52,36);
  g.fillStyle='#94402c';g.fillRect(...at(-15,-36),7,7);
  g.strokeStyle='#68614c';g.lineWidth=4;
  g.beginPath();g.moveTo(61,1550);g.lineTo(1535,1550);g.stroke();
  function title(x,y,text,size=29) {
    g.font='bold '+size+'px Georgia,serif';g.textAlign='center';
    g.lineWidth=5;g.strokeStyle='#20352b';g.strokeText(text,x,y);
    g.fillStyle='#fff7df';g.fillText(text,x,y);
  }
  for(const [key,label] of Object.entries({
    farm:'Home Farm',mill:'Old Mill & covered bridge',homestead:'Abandoned Homestead',
    orchard:'Orchard Hill',meadow:'Wildflower Meadow',lake:'Juniper Lake & marsh',
    creek:'Willow Creek',forest:'Old Pine Forest',lookout:'Lookout ruins',
    falls:'Cascade Falls',hidden:'Hidden Valley',upper:'Upper meadow',ridge:'Granite Ridge'
  })) {
    const [x,y]=at(...places[key]);
    g.beginPath();g.arc(x,y,7,0,2*Math.PI);g.fillStyle='#913e2e';g.fill();
    g.strokeStyle='#fff4cd';g.lineWidth=3;g.stroke();
    title(x,y-21,label);
  }
  title(343,1537,'South wall & old forest',25);
  g.save();g.translate(76,950);g.rotate(-Math.PI/2);title(0,0,'River gorge',26);g.restore();
  title(1492,113,'N ↑',36);
  g.strokeStyle='#ffedb4';g.lineWidth=6;
  g.beginPath();g.moveTo(1215,1506);g.lineTo(1465,1506);g.stroke();
  title(1340,1482,'500 m',24);
  return cv.toDataURL("image/jpeg",.94);
}
