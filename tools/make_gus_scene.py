"""Music for Gus's scene (gusscene.js): the opening's theme at half pace, plucked strings over a low pad, minor until she clears.
python3 tools/make_gus_scene.py  ->  assets/sound/gus_scene.mp3     72 BPM, 12 bars; gusscene.js cuts to the same bars."""
from pathlib import Path
exec((Path(__file__).parent/'make_opening.py').read_text().split('drums,music,low,wet=')[0].split('"""',2)[2])
BEAT=60/72; BAR=4*BEAT; BARS=12; N=int((BARS*BAR+3)*SR); rng=np.random.default_rng(11)
T=lambda bar,beat=0:bar*BAR+beat*BEAT
CH={'Dm':['D3','A3','D4','F4'],'Bb':['Bb2','F3','Bb3','D4'],'Gm':['G2','D3','G3','Bb3'],'A':['A2','E3','A3','C#4'],'F':['F2','C3','A3','C4'],
    'C':['C3','G3','C4','E4'],'D':['D3','A3','D4','F#4'],'G':['G2','D3','B3','D4']}
bars=['Dm','Bb','Gm','A','Dm','F','Bb','C','A','D','G','D']
tune={0:'D5:2 A5:2',1:'G5:1 F5:1 D5:2',2:'D5:2 Bb4:1 A4:1',4:'D5:3 A4:1',5:'C5:2 A4:2',6:'D5:1 F5:1 A5:2',7:'G5:1 E5:1 C5:2',8:'E5:2 C#5:2',
      9:'F#5:2 A5:2',10:'B5:1.5 A5:.5 G5:2',11:'F#5:4'}
pad,low,wet=bus(),bus(),bus()
for i,c in enumerate(bars):
    last=i==BARS-1; L=BAR*(1.05 if not last else 1.8); n=int(L*SR); warm=i>=9
    for j,s in enumerate(CH[c]):
        x=filt(sum(saw(hz(s),n,d) for d in (-7,0,8)),620 if i<4 else 850 if not warm else 1500)*env(n,.9,1.5,.8,.5 if not last else 3)
        put(pad,x,T(i),(.05 if i!=3 else .035)*(1.35 if warm else 1),(j-1.5)*.4)
    r=hz(CH[c][0])/(2 if hz(CH[c][0])>90 else 1)
    put(low,np.sin(2*np.pi*r*np.arange(n)/SR)*env(n,.5,1.5,.8,.5),T(i),.2)
    if i>=4:                                                   # a slow broken chord under the water
        for k in range(8): put(wet,pluck(hz(CH[c][[0,1,2,3,2,1,2,1][k]])*2,1.8),T(i,k/2),.14,.5*(-1)**k)
for i,l in tune.items():
    b=0
    for tok in l.split():
        s,d=tok.split(':'); put(wet,pluck(hz(s),3),T(i,b),.5,.08)
        if i>=9: put(wet,pluck(hz(s)*2,2),T(i,b),.1,-.3)
        b+=float(d)
n=int(3*SR); t=np.arange(n)/SR
ir=np.stack([filt(rng.normal(size=n),4200)*np.exp(-t/.8) for _ in range(2)]); ir/=np.sqrt((ir**2).sum(1,keepdims=True))
rev=np.stack([fftconvolve((wet+.4*pad)[k],ir[k])[:N] for k in range(2)])
mix=pad+low+wet*.8+rev*.6; mix=np.stack([filt(m,32,'high') for m in mix]); mix/=np.percentile(np.abs(mix),99.8); mix=np.tanh(mix*.9)*.8
f=int(2.6*SR); mix[:,-f:]*=np.linspace(1,0,f)**1.4
out=Path(__file__).parent.parent/'assets/sound/gus_scene.mp3'
subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-b:a','112k',str(out)],input=mix.T.astype('<f4').tobytes(),check=True)
for i in range(BARS): print(i,bars[i],round(20*np.log10(np.sqrt((mix[:,int(T(i)*SR):int(T(i+1)*SR)]**2).mean())),1),end=' | ')
print('\n',round(N/SR,2),'s',out.stat().st_size//1024,'KB')
