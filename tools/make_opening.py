"""The opening's theme, written and synthesized here (no samples, no licence): 144 BPM, 22 bars, cut points on bar lines.
python3 tools/make_opening.py  ->  assets/sound/opening.mp3      opening.js cuts to the same bars."""
import numpy as np, subprocess
from pathlib import Path
from scipy.signal import butter, sosfilt, fftconvolve
SR=44100; BEAT=60/144; BAR=4*BEAT; N=int((22*BAR+2.2)*SR)
rng=np.random.default_rng(7)
NOTE={n:i for i,n in enumerate(['C','C#','D','D#','E','F','F#','G','G#','A','Bb','B'])}
hz=lambda s:440*2**((NOTE[s[:-1]]+12*(int(s[-1])+1)-69)/12)
def filt(x,f,kind='low',o=2): return sosfilt(butter(o,f,kind,fs=SR,output='sos'),x)
def bus(): return np.zeros((2,N))
def put(b,x,t,vol=1,pan=0):
    i=int(t*SR); x=x[:max(0,N-i)]
    b[0,i:i+len(x)]+=x*vol*np.cos((pan+1)*np.pi/4); b[1,i:i+len(x)]+=x*vol*np.sin((pan+1)*np.pi/4)
def saw(f,n,det=0):
    p=rng.random()+np.arange(n)*f*2**(det/1200)/SR
    out=np.zeros(n); k=1
    while k*f<9000 and k<28: out+=np.sin(2*np.pi*k*p)/k; k+=1
    return out*.55
def env(n,a,d,s,r):
    t=np.arange(n)/SR; L=n/SR
    e=np.minimum(1,t/a)*(s+(1-s)*np.exp(-t/d)); return e*np.clip((L-t)/r,0,1)
def kick(p=1): 
    t=np.arange(int(.34*SR))/SR; return p*(np.sin(2*np.pi*(46*t+ 95*.035*(1-np.exp(-t/.035))))*np.exp(-t/.11)+.25*rng.normal(size=len(t))*np.exp(-t/.004))
def taiko(f=62):
    t=np.arange(int(1.1*SR))/SR; b=np.sin(2*np.pi*(f*t+f*1.1*.06*(1-np.exp(-t/.06))))*np.exp(-t/.3)
    return b+filt(rng.normal(size=len(t)),900)*np.exp(-t/.05)*.8
def snare():
    t=np.arange(int(.26*SR))/SR; return .55*np.sin(2*np.pi*185*t)*np.exp(-t/.06)+.8*filt(rng.normal(size=len(t)),1400,'high')*np.exp(-t/.085)
def hat(d=.03):
    t=np.arange(int(d*6*SR))/SR; return filt(rng.normal(size=len(t)),7500,'high')*np.exp(-t/d)
def crash():
    t=np.arange(int(2.4*SR))/SR; return filt(rng.normal(size=len(t)),3800,'high')*np.exp(-t/.7)
def pluck(f,L=1.6):
    n=int(L*SR); p=int(SR/f); buf=filt(rng.uniform(-1,1,p),5200); out=np.zeros(n)
    for i in range(0,n,p):
        m=min(p,n-i); out[i:i+m]=buf[:m]; buf=.5*(buf+np.roll(buf,1))*.996
    return out
def lead(f,L):
    n=int((L+.05)*SR); t=np.arange(n)/SR; vib=1+.006*np.sin(2*np.pi*5.8*t)*np.clip((t-.12)/.2,0,1)
    ph=np.cumsum(f*vib)/SR; x=np.zeros(n)
    for det in (-7,0,7):
        q=ph*2**(det/1200); k=1
        while k*f<8000 and k<16: x+=np.sin(2*np.pi*k*q)/k*(1.25 if k%2 else .8); k+=1
    return x*.3*env(n,.012,.25,.72,.05)
drums,music,low,wet=bus(),bus(),bus(),bus()
T=lambda bar,beat=0:bar*BAR+beat*BEAT
CH={'Dm':['D3','A3','D4','F4','A4'],'Bb':['Bb2','F3','Bb3','D4','F4'],'C':['C3','G3','C4','E4','G4'],'Am':['A2','E3','A3','C4','E4'],
    'A':['A2','E3','A3','C#4','E4'],'Gm':['G2','D3','G3','Bb3','D4'],'F':['F2','C3','F3','A3','C4'],'D':['D3','A3','D4','F#4','A4']}
bars=['Dm','Bb','C','A','Bb','C','Am','Dm','Bb','C','Dm','Dm','Bb','C','Am','A','Gm','F','A','Bb','C','D']
for i,c in enumerate(bars):
    last=i==21; L=BAR*(1 if not last else 2.1); n=int(L*SR); quiet=i<4 or 16<=i<19
    for j,s in enumerate(CH[c]):
        x=sum(saw(hz(s),n,d) for d in ((-11,0,12) if not quiet else (-6,6)))
        x=filt(x,1100 if quiet else 3200)*env(n,.35 if quiet else .02,.8,.75,.12 if not last else 2.4)
        put(wet if quiet else music,x,T(i),.075 if quiet else .05,(j-2)*.32)
    r=hz(CH[c][0])/ (2 if hz(CH[c][0])>90 else 1)
    if quiet: put(low,np.sin(2*np.pi*r*np.arange(n)/SR)*env(n,.2,1,.8,.2),T(i),.22)
    else:
        # The bass gallops: long, short, short.
        for b in range(4 if not last else 1):
            for off,l in ((0,.46),(.5,.22),(.75,.22)) if not last else ((0,7),):
                m=int(l*BEAT*SR*1.0); y=filt(saw(r,m)+.6*np.sin(2*np.pi*r*np.arange(m)/SR),900)*env(m,.004,.3,.7,.02 if not last else 2)
                put(low,y,T(i,b+off),.34)
# drums: a galloping kit
for i in range(22):
    if i<2: continue
    if i in (2,3):
        put(drums,taiko(),T(i),.55); put(drums,taiko(70),T(i,2),.4)
        if i==3:
            for k in range(16): put(drums,snare(),T(3,k/4),.05+.028*k,.1)
        continue
    if 16<=i<19:
        put(drums,taiko(55),T(i),.6); put(drums,taiko(66),T(i,2.5),.32)
        if i==18:
            for k in range(8): put(drums,taiko(70+4*k),T(18,2+k/4),.14+.05*k)
        continue
    if i==21: put(drums,kick(),T(i),.9);put(drums,taiko(48),T(i),1);put(drums,crash(),T(i),.4);continue
    for b in range(4):
        put(drums,kick(),T(i,b),.82 if b%2==0 else .5); put(drums,taiko(64),T(i,b+.5),.15,-.4); put(drums,taiko(74),T(i,b+.75),.22,.4)
        if b%2: put(drums,snare(),T(i,b),.6)
        for h in range(4): put(drums,hat(.02 if h%2 else .035),T(i,b+h/4),.11 if h%2 else .18,.3)
    if i in (4,8,12,14,19,20): put(drums,crash(),T(i),.38,-.2)
    if 8<=i<12:
        for b in (0,2): put(drums,taiko(50),T(i,b),.55)                 # a hit for every face
    if i in (7,11,13,15):
        for k in range(8): put(drums,snare(),T(i,2+k/4),.2+.05*k,(-1)**k*.2)
# riser into the first drums, and into the jump
for a,b,v in ((2,4,.2),(14.6,16,.16),(18.2,19,.2)):
    n=int((b-a)*BAR*SR); t=np.linspace(0,1,n); x=rng.normal(size=n); y=np.zeros(n); B=2048
    for k in range(0,n,B): y[k:k+B]=filt(x[k:k+B],500+7000*(k/n)**2,'high')
    put(wet,y*t**2.4,T(a),v)
tune={0:'D5:2 A5:2',1:'G5:1 F5:1 D5:2',2:'E5:2 G5:2',3:'A5:4',
 4:'D5:1 F5:1 A5:1.5 G5:.5',5:'G5:1 E5:.5 F5:.5 G5:1 C6:1',6:'A5:1 C6:.5 A5:.5 G5:1 E5:1',7:'F5:.5 E5:.5 D5:2 A4:.5 C5:.5',
 8:'D6:1.5 C6:.5 A5:1 F5:1',9:'G5:1.5 A5:.5 C6:1 G5:1',10:'A5:3 F5:.5 G5:.5',11:'A5:1 A5:.5 C6:.5 D6:2',
 12:'F5:.5 G5:.5 A5:1 D6:1 A5:1',13:'G5:1 C6:1 E6:1 C6:1',14:'E6:1.5 D6:.5 C6:1 A5:1',15:'A5:.5 B5:.5 C#6:.5 E6:.5 A6:2',
 16:'D5:2 Bb4:1 A4:1',17:'A4:2 F4:1 G4:1',18:'E5:2 C#5:2',19:'D6:2 F6:1 D6:1',20:'E6:2 C6:1 G5:1',21:'F#6:5'}
for i,l in tune.items():
    b=0
    for tok in l.split():
        s,d=tok.split(':'); d=float(d); quiet=i<4 or 16<=i<19
        if quiet: put(wet,pluck(hz(s),2.4),T(i,b),.5,.1); put(wet,pluck(hz(s)*2,1.4),T(i,b),.12,-.3)
        else:
            y=lead(hz(s),d*BEAT*.96); put(music,y,T(i,b),.27); put(wet,y,T(i,b)+.75*BEAT,.06,.5)
            put(music,pluck(hz(s)/2,.7),T(i,b),.3,-.35)
        b+=d
for i in list(range(4,16))+[19,20]:                                  # plucked sixteenths underneath
    c=CH[bars[i]]
    for k in range(16): put(music,pluck(hz(c[[1,2,3,4,3,2,4,3][k%8]])*2,.4),T(i,k/4),.11,.55*(-1)**k)
n=int(2.2*SR); t=np.arange(n)/SR
ir=np.stack([filt(rng.normal(size=n),5200)*np.exp(-t/.55) for _ in range(2)]); ir/=np.sqrt((ir**2).sum(1,keepdims=True))
send=wet+.22*music+.16*drums
rev=np.stack([fftconvolve(send[k],ir[k])[:N] for k in range(2)])
# the kick ducks everything sustained, so the gallop stays clear
duck=np.ones(N)
for i in range(4,16):
    for b in range(4):
        a=int(T(i,b)*SR); m=int(.16*SR); duck[a:a+m]=np.minimum(duck[a:a+m],.5+.5*np.linspace(0,1,m))
mix=(music+low)*duck+drums*.9+wet*.8+rev*.5
mix=np.stack([filt(m,32,'high') for m in mix]); mix/=np.percentile(np.abs(mix),99.7); mix=np.tanh(mix*1.05)*.86
f=int(1.6*SR); mix[:,-f:]*=np.linspace(1,0,f)**1.5
out=Path(__file__).parent.parent/'assets/sound/opening.mp3'
p=subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-b:a','160k',str(out)],input=mix.T.astype('<f4').tobytes(),check=True)
for i in range(22): print(i,bars[i],round(20*np.log10(np.sqrt((mix[:,int(T(i)*SR):int(T(i+1)*SR)]**2).mean())),1),end=' | ')
print('\n',round(N/SR,2),'s',out.stat().st_size//1024,'KB')
