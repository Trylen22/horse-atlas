"""Organs, as rings like everything else, each fitted inside the ribs and the belly wall of this skeleton. Position and form follow
Sisson (1910), the chapters on the digestive, respiratory and urogenital systems and the heart, and his figures 258 to 277, 361 to 377
and 419 to 429 (263, 267, 270 and 271 after Ellenberger show them in place). Coordinates: +x nose, +y up, +z the horse's right."""
import numpy as np
from scipy.ndimage import gaussian_filter
from build import at,RIBS,ENV,HEAD,gx,gy,on,spline,smooth
O='organ'
# ── the room there is: half the width of the cavity at (x, y), its floor and its roof ──
_f=smooth(-.60,-.44,gx)[:,None]      # behind the ribs the flank takes over
W=gaussian_filter(_f*np.where(RIBS>.075,RIBS-.013,np.maximum(ENV-.05,0))+(1-_f)*np.maximum(ENV-.078,0),3)
def wide(x,y):return np.maximum(at(W,x,y),.004)
FX=np.linspace(-1.2,.45,166); FY=np.array([next((y for y in np.arange(.80,1.3,.004) if at(ENV,x,y)>.115 or (x>-.45 and at(ENV,x,y)>.10)),1.3) for x in FX]); FY=gaussian_filter(FY,3)
def soft(v,lim,k=.22):      # presses flat against the wall, but keeps some of its relief
    a=np.abs(v);e=lim*(1-k); return np.sign(v)*np.where(a>e,e+lim*k*np.tanh((a-e)/(lim*k)),a)
def inside(R,gap=0,floor=True):
    '''what reaches the wall is pressed against it'''
    R=R.copy(); x,y=R[...,0],R[...,1]
    if floor:lo=np.interp(x,FX,FY)+.010+gap;d=y-lo; y=lo+np.where(d<.03,.03*np.exp(np.minimum(d-.03,0)/.03),d); R[...,1]=y
    R[...,2]=soft(R[...,2],np.maximum(wide(x,y)-gap,.004)); return R
def fit(path,k=.5,gap=.004):
    '''the middle of a tube moved in until its side just reaches the wall'''
    p=np.array([[*q,q[3]][:5] if len(q)<5 else q[:5] for q in path],float); w=np.maximum(wide(p[:,0],p[:,1])-gap-p[:,4]*k,0); p[:,2]=np.clip(p[:,2],-w,w); return p
def tube(path,nr=14,step=.012,pouch=0,pitch=.07,bands=0,rings=0,cap=(1,1),power=1,shape=None,n0=(0,0,-1),nu=None,ease=6):
    '''path points [x, y, z, w, t]: a tube with round ends. pouch: depth of the folds between the sacculations; bands: the taeniae'''
    p=np.array([[*q,q[3]][:5] if len(q)<5 else q[:5] for q in path],float); L=np.linalg.norm(np.diff(p[:,:3],axis=0),axis=1).sum(); nu=nu or max(12,int(L/step)); C=spline(p,nu*4)
    for _ in range(ease):C[1:-1,:3]=(C[:-2,:3]+2*C[1:-1,:3]+C[2:,:3])/4
    d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C[:,:3],axis=0),axis=1))]; L=d[-1]; e0,e1=C[0,3]/2*cap[0],C[-1,3]/2*cap[1]
    s=np.linspace(0,L,nu); s=np.unique(np.r_[s,e0*(1-np.cos(np.linspace(.02,np.pi/2,5))) if cap[0] else [],L-e1*(1-np.cos(np.linspace(.02,np.pi/2,5))) if cap[1] else []]); s=s[np.r_[True,np.diff(s)>1e-5]]
    C=np.stack([np.interp(s,d,C[:,k]) for k in range(5)],1); k=np.ones(len(s))
    if cap[0]:k*=np.sqrt(np.clip(1-(1-np.clip(s/max(e0,1e-6),0,1))**2,.0004,1))
    if cap[1]:k*=np.sqrt(np.clip(1-(1-np.clip((L-s)/max(e1,1e-6),0,1))**2,.0004,1))
    T=np.gradient(C[:,:3],s,axis=0);T/=np.linalg.norm(T,axis=1)[:,None]; N=np.zeros_like(T);n=np.array(n0,float)      # the frame is carried along, so that it does not spin
    for i in range(len(s)):n=n-T[i]*(n@T[i]);n/=np.linalg.norm(n);N[i]=n
    B=np.cross(T,N); a=np.linspace(0,2*np.pi,nr,endpoint=False); ca,sa=(np.sign(f)*np.abs(f)**power for f in(np.cos(a),np.sin(a))); r=np.ones((len(s),nr))
    if bands:
        band=np.exp(-((((a*bands/(2*np.pi)+.5)%1)-.5)/.13)**2); r-=.09*band
    else:band=np.zeros(nr)
    if pouch:r-=pouch*(np.abs(np.cos(np.pi*s/pitch))**6)[:,None]*(1-band)*k[:,None]
    if rings:r+=.05*np.cos(2*np.pi*s/rings)[:,None]
    if shape is not None:r*=shape(s/L,a)
    r*=k[:,None]; return C[:,None,:3]+B[:,None]*(C[:,3]/2)[:,None,None]*(r*ca)[...,None]+N[:,None]*(C[:,4]/2)[:,None,None]*(r*sa)[...,None]
def shell(outer,inner):      # two faces of a flat organ, each rows x columns x 3
    return np.concatenate([outer,inner[:,::-1]],1)

# ── the diaphragm: its attachment along the costal arch and the height of its dome, by height ──
DY=[.86,.90,.94,.99,1.05,1.12,1.20,1.27,1.34]; DE=[.02,-.05,-.15,-.27,-.38,-.455,-.495,-.50,-.50]; DC=[.02,.035,.035,.03,.015,-.03,-.13,-.27,-.47]
from scipy.interpolate import PchipInterpolator
edge,crown=PchipInterpolator(DY,DE),PchipInterpolator(DY,DC)
def dw(y):return np.maximum(wide(edge(y),y),.02)
def dome(y,z):
    y=np.clip(y,.86,1.34); return edge(y)+(crown(y)-edge(y))*np.clip(1-(np.abs(z)/dw(y))**2,0,1)**.6
def diaphragm():
    y=np.linspace(.875,1.335,30)[:,None];v=np.linspace(-1,1,31)[None,:]; v=np.sign(v)*np.abs(v)**.8; z=v*dw(y)*.995; y=y*np.ones_like(z); f=np.stack([dome(y,z),y,z],-1);b=f.copy();b[...,0]-=.006; return shell(f,b)

# ── the lungs: what the ribs, the heart, the great vessels and the diaphragm leave ──
def lung(right):
    x=np.linspace(.335,-.485,46); low=np.interp(x,[-.485,-.42,-.34,-.24,-.12,0,.05,.085,.115,.15,.19,.225,.25,.29,.335],[1.325,1.235,1.155,1.085,1.015,.965,.95,.955,.985 if not right else 1.0,1.045 if not right else 1.03,1.06 if not right else 1.055,1.05,1.035,1.055,1.12] if not right else [1.325,1.235,1.155,1.085,1.015,.965,.95,.945,.95,.975,1.03,1.045,1.03,1.05,1.12])
    top=np.interp(x,[-.485,-.40,-.2,.1,.22,.29,.32,.335],[1.345,1.352,1.352,1.345,1.325,1.270,1.215,1.16]); low=gaussian_filter(low,.7); n=13; u=np.linspace(0,1,n)[None,:]; y=top[:,None]+(low-top)[:,None]*u; X=x[:,None]*np.ones_like(y)
    out=wide(X,y)-.003; t=np.clip((X+.008-edge(np.clip(y,.86,1.34)))/np.minimum(crown(np.clip(y,.86,1.34))-edge(np.clip(y,.86,1.34)),-1e-3 if False else 1e9),0,1)
    base=dw(np.clip(y,.86,1.34))*np.sqrt(np.clip(1-t**(1/.6),0,1)); base=np.where(X>crown(np.clip(y,.86,1.34)),0,base)
    hx,hy,hz=(.165,1.00,.082) if not right else (.175,1.02,.066); q=np.clip(1-((X-hx)/.115)**2-((y-hy)/.115)**2,0,1); heart=hz*np.sqrt(q)
    mid=.016+.022*np.exp(-((y-1.34)/.03)**2)+.012*np.exp(-((y-1.2)/.05)**2)*(X>.05); inn=np.maximum(np.maximum(base+.004,heart),mid); inn=np.minimum(inn,out-.003)
    k=np.sqrt(np.clip(1-np.abs(2*u-1)**5,0,1)); m=(out+inn)/2; h=(out-inn)/2*np.maximum(k,.04); e=np.ones(46);e[:4]=[.12,.55,.8,.95];e[-3:]=[.8,.5,.1]; h=h*e[:,None]; o=gaussian_filter(m+h,.6);i=gaussian_filter(m-h,.6)
    s=1 if right else -1; return shell(np.stack([X,y,s*o],-1),np.stack([X,y,s*i],-1))

# ── the liver lies on the back of the diaphragm, highest on the right, lowest on the left ──
def liver():
    n,m=26,15; s=np.linspace(0,1,n)[:,None];v=np.linspace(-1,1,m)[None,:]; cy=np.interp(s,[0,.25,.5,.75,1],[1.275,1.205,1.125,1.06,1.00]);cz=np.interp(s,[0,.25,.5,.75,1],[.150,.110,.035,-.055,-.125]); h=np.interp(s,[0,.08,.25,.45,.52,.62,.72,.85,1],[.020,.075,.125,.122,.108,.100,.104,.085,.016])
    y=np.minimum(cy+v*h*.74,1.325); z=cz-v*h*.67; notch=.10*np.exp(-((s-.52)/.03)**2)+.07*np.exp(-((s-.68)/.025)**2); y=y+np.where(v<0,notch*(-v)**3*.35,0); w=dw(y)*.93; z=np.clip(z,-w,w); f=np.stack([dome(y,z)-.012,y,z],-1); T=.062*np.clip(1-v**2*.92,0,1)**.7*np.clip(1-(2*s-1)**6,.05,1)*np.interp(s,[0,.3,.6,1],[1,1.15,.8,.7])
    b=f.copy();b[...,0]-=np.maximum(T,.004); return shell(f,b)
def spleen():
    n,m=26,11; P=spline([[-.535,1.285,.075],[-.475,1.225,.095],[-.38,1.145,.085],[-.28,1.075,.060],[-.20,1.03,.036],[-.165,1.01,.010]],n); T=np.gradient(P[:,:2],axis=0);T/=np.linalg.norm(T,axis=1)[:,None];N=np.stack([-T[:,1],T[:,0]],1); v=np.linspace(-1,1,m); e=np.ones(n);e[:3]=[.35,.75,.93]
    q=P[:,None,:2]+N[:,None]*(P[:,2]*e)[:,None,None]*v[None,:,None]; w=wide(q[...,0],q[...,1])-.004; t=.030*np.clip(1-np.abs(v)**3,0,1)[None]**.6*np.interp(np.arange(n),[0,3,18,n-1],[.4,1,.9,.2])[:,None]+.003
    return shell(np.stack([q[...,0],q[...,1],-w],-1),np.stack([q[...,0],q[...,1],-w+t],-1))
def coils(layers,x0,x1,y0,y1,pitch,seed,jitter=.012):
    '''a long bowel folded into a box: up and down, back and forth, layer upon layer'''
    r=np.random.default_rng(seed);p=[]
    for k,z in enumerate(layers):      # z: how far out toward the wall, 0 to 1
        m=int(round((x0-x1)/pitch)); xs=np.linspace(x0,x1,m)[::1 if k%2==0 else -1]
        for i,x in enumerate(xs):
            a,b=(y0,y1) if i%2==0 else (y1,y0); top=np.interp(x,[x1,x0],[0,.02]); p+=[[x,a+(top if a==y1 else 0),z],[x,b+(top if b==y1 else 0),z]]
    p=np.array(p);p+=r.normal(0,jitter,p.shape)*[1,1.3,0]; p[:,2]=-p[:,2]*(wide(p[:,0],p[:,1])-.03)+r.normal(0,jitter*.6,len(p)); return p
def bowel(p,w,**k):return tube(fit([[*q,w,w] for q in p]),**{'ease':60,**k})
kidney=lambda dent:lambda u,a:1-dent*np.exp(-((u[:,None]-.5)/.16)**2)*np.exp(-((np.abs(((a+np.pi)%(2*np.pi))-np.pi))/.7)**2)[None]

def part(id,*rings,**k):return dict(id=id,layer=k.pop('layer',O),rings=[np.asarray(r) for r in rings],mid=None if k.get('only') else 1,**k)
L,R=dict(only='left'),dict(only='right')
def skin(path,w,t,n=30,off=0):      # a gland lying on the muscles
    P=spline([[*q[:2],*(q[2:] or [w,t])] for q in path],n); e=np.sqrt(np.clip(1-np.abs(np.linspace(-1,1,n))**4,.01,1)); a=np.linspace(0,2*np.pi,12,endpoint=False); out=[]
    T=np.gradient(P[:,:2],axis=0);T/=np.linalg.norm(T,axis=1)[:,None]
    for i in range(n):
        c=on('s',P[i,0],P[i,1],0,0,off);N=c[5:8];B=np.cross([*T[i],0],N);B/=np.linalg.norm(B); out.append(c[:3]+B*(P[i,2]/2*e[i]*np.cos(a))[:,None]+N*(P[i,3]/2*e[i]*np.sin(a))[:,None])
    return np.array(out)
def parts():
    vent=[[-.505,1.145,.165,.05],[-.47,1.085,.160,.09],[-.39,1.01,.150,.15],[-.27,.955,.135,.175],[-.15,.925,.105,.175],[-.065,.92,.055,.17],[-.045,.92,0,.165]]
    lvent=[[-.045,.92,0,.165],[-.07,.92,-.055,.17],[-.16,.925,-.108,.18],[-.30,.94,-.130,.19],[-.45,.96,-.135,.19],[-.58,1.00,-.122,.175],[-.66,1.080,-.10,.135],[-.735,1.145,-.065,.10]]
    pelvic=[[-.735,1.145,-.065,.10],[-.79,1.18,-.03,.085],[-.795,1.225,.005,.08],[-.755,1.235,-.015,.075],[-.71,1.195,-.055,.075]]
    ldors=[[-.71,1.195,-.055,.075],[-.63,1.13,-.09,.08],[-.52,1.09,-.10,.09],[-.38,1.075,-.105,.10],[-.24,1.05,-.10,.115],[-.13,1.035,-.075,.13],[-.075,1.035,-.02,.135],[-.075,1.045,.03,.14]]
    rdors=[[-.075,1.045,.03,.14],[-.12,1.075,.085,.165],[-.22,1.115,.115,.20],[-.33,1.155,.105,.215],[-.42,1.19,.06,.19],[-.465,1.235,.0,.13],[-.49,1.262,-.045,.085],[-.505,1.265,-.075,.07]]
    cut=lambda *c:dict(cap=c); g=dict(nr=26,step=.0095)
    return [
     # chest
     part('left_ventricle',inside(tube([[.118,1.075,-.022,.135,.130],[.112,1.02,-.028,.140,.135],[.103,.955,-.034,.105,.105],[.098,.905,-.036,.055,.055],[.097,.885,-.036,.030,.030]],nr=20,cap=(.4,1),nu=26),.004,False)),
     part('right_ventricle',inside(tube([[.215,1.078,-.012,.115,.120],[.208,1.03,-.006,.120,.130],[.178,.975,-.008,.105,.115],[.143,.925,-.016,.070,.080],[.118,.900,-.024,.035,.040]],nr=20,cap=(.4,1),nu=26),.004,False)),
     part('left_atrium',tube([[.082,1.070,.012,.085,.08],[.100,1.092,-.012,.115,.090],[.125,1.094,-.050,.095,.062],[.158,1.082,-.078,.050,.034],[.185,1.072,-.082,.02,.02]],nr=16,nu=24)),
     part('right_atrium',tube([[.092,1.070,.035,.07,.06],[.130,1.082,.046,.105,.080],[.180,1.088,.044,.125,.084],[.232,1.082,.024,.090,.064],[.262,1.074,-.012,.045,.036],[.260,1.068,-.036,.02,.02]],nr=16,nu=26)),
     part('trachea',tube([[.962,1.545,0,.050,.044],[.88,1.492,0,.052,.044],[.78,1.405,0,.054,.044],[.67,1.285,0,.054,.044],[.565,1.172,0,.054,.044],[.485,1.112,0,.052,.046],[.41,1.128,.002,.05,.05],[.32,1.185,.006,.05,.05],[.22,1.205,.012,.05,.05],[.140,1.197,.010,.052,.048]],nr=14,step=.0042,rings=.0185,cap=(0,0)),
        tube([[.150,1.198,-.004,.036],[.105,1.190,-.030,.034],[.055,1.180,-.052,.026],[-.06,1.205,-.075,.018],[-.20,1.245,-.095,.010]],nr=10,cap=(0,1)),tube([[.150,1.198,.022,.038],[.105,1.190,.045,.036],[.055,1.180,.062,.028],[-.06,1.205,.085,.018],[-.20,1.245,.10,.010]],nr=10,cap=(0,1))),
     part('left_lung',lung(False),**L), part('right_lung',lung(True),**R),
     part('oesophagus',tube([[.985,1.598,0,.034,.022],[.915,1.560,-.006,.030,.020],[.80,1.462,-.022,.028,.020],[.68,1.335,-.036,.026,.020],[.565,1.205,-.038,.026,.020],[.48,1.150,-.034,.026,.020],[.40,1.178,-.026,.026,.020],[.31,1.232,-.010,.028,.020],[.20,1.258,-.002,.028,.020],[.05,1.243,-.012,.028,.022],[-.12,1.243,-.018,.028,.022],[-.26,1.250,-.026,.028,.024],[-.335,1.248,-.04,.028,.026]],nr=10,step=.02,cap=(0,0))),
     dict(part('diaphragm',diaphragm()),layer='muscle_deep',sheet=1),
     # abdomen
     part('liver',liver()),
     part('stomach',inside(tube([[-.435,1.275,-.105,.10,.10],[-.385,1.245,-.120,.165,.15],[-.31,1.185,-.125,.195,.17],[-.235,1.125,-.105,.165,.15],[-.195,1.090,-.045,.125,.115],[-.195,1.098,.010,.095,.09],[-.215,1.135,.055,.06,.06]],nr=22,nu=40,cap=(1,0)),.035,False),**L),
     part('duodenum',bowel([[-.215,1.135,.055],[-.235,1.175,.105],[-.30,1.225,.155],[-.40,1.285,.170],[-.52,1.315,.158],[-.64,1.318,.130],[-.70,1.310,.075],[-.69,1.300,.0],[-.62,1.292,-.05],[-.56,1.275,-.075]],.042,nr=10,step=.016,cap=(0,0)),**R),
     part('jejunum',bowel(coils([.30,.52,.75,1],-.43,-.765,1.080,1.212,.050,3,.015),.049,nr=10,step=.015),**L),
     part('ileum',bowel([[-.745,1.10,-.03],[-.71,1.045,-.005],[-.66,1.035,.02],[-.605,1.075,.05],[-.575,1.125,.075]],.036,nr=10,cap=(0,0)),**R),
     part('caecum',inside(tube(fit([[-.455,1.195,.140,.12,.11],[-.52,1.235,.140,.165,.14],[-.61,1.235,.135,.19,.165],[-.675,1.18,.120,.19,.17],[-.683,1.10,.100,.18,.16],[-.61,1.005,.075,.18,.16],[-.50,.925,.045,.175,.15],[-.36,.885,.020,.13,.12],[-.25,.862,.008,.08,.075],[-.19,.857,.004,.05,.05]],.42),pouch=.13,pitch=.072,bands=4,**g),.003),**R),
     part('right_ventral_colon',inside(tube(fit(vent,.40),pouch=.12,pitch=.068,bands=4,cap=(.5,0),**g),.004),**R),
     part('left_ventral_colon',inside(tube(fit(lvent,.40),pouch=.12,pitch=.068,bands=4,cap=(0,0),**g),.004),**L),
     part('pelvic_flexure',tube(pelvic,nr=16,bands=1,cap=(0,0)),**L),
     part('left_dorsal_colon',inside(tube(fit(ldors,.45,.012),nr=20,bands=1,cap=(0,0)),.012),**L),
     part('right_dorsal_colon',inside(tube(fit(rdors,.40),nr=24,bands=3,pouch=.04,pitch=.10,cap=(0,0)),.022,False),**R),
     part('small_colon',bowel([[-.505,1.265,-.075],[-.53,1.245,-.11],*coils([.98,.68],-.56,-.79,1.235,1.315,.062,8,.007),[-.80,1.30,-.10],[-.80,1.335,-.05],[-.83,1.362,-.012]],.058,nr=14,step=.0085,pouch=.17,pitch=.036,bands=2,cap=(0,0)),**L),
     part('rectum',tube([[-.83,1.366,-.012,.054,.052],[-.90,1.384,-.004,.056,.056],[-.98,1.386,0,.062,.050],[-1.04,1.378,0,.058,.036],[-1.09,1.368,0,.050,.019],[-1.115,1.358,0,.042,.018],[-1.140,1.332,0,.036,.023],[-1.166,1.299,0,.032,.028]],nr=14,cap=(0,.3),n0=(0,1,0))),
     part('spleen',spleen(),**L),
     part('pancreas',tube([[-.30,1.262,.125,.05,.016],[-.355,1.290,.085,.085,.018],[-.40,1.298,.03,.075,.018],[-.435,1.298,-.03,.055,.016],[-.465,1.300,-.075,.035,.012]],nr=12,n0=(0,1,0))),
     part('right_kidney',tube([[-.395,1.318,.098,.09,.045],[-.435,1.322,.100,.145,.055],[-.485,1.326,.098,.150,.055],[-.535,1.328,.092,.09,.040]],nr=20,nu=26,shape=kidney(.22),n0=(0,1,0)),**R),
     part('left_kidney',tube([[-.485,1.316,-.088,.075,.045],[-.53,1.318,-.090,.105,.056],[-.60,1.322,-.092,.115,.058],[-.665,1.326,-.090,.08,.048]],nr=20,nu=28,shape=lambda u,a:kidney(.24)(u,a+np.pi),n0=(0,1,0)),**L),
     part('adrenal_glands',tube([[-.40,1.308,.040,.03,.014],[-.485,1.312,.043,.030,.014]],nr=10,nu=14),tube([[-.455,1.308,-.030,.03,.014],[-.54,1.312,-.032,.030,.014]],nr=10,nu=14)),
     part('ureters',*[tube([[-.50 if s>0 else -.585,1.312,s*.048,.008],[-.68,1.335,s*.050,.007],[-.82,1.350,s*.070,.007],[-.93,1.335,s*.062,.007],[-1.00,1.302,s*.024,.007]],nr=8,step=.02) for s in(1,-1)]),
     part('urinary_bladder',tube([[-.845,1.300,0,.075,.046],[-.90,1.308,0,.105,.054],[-.965,1.314,0,.085,.046],[-1.02,1.326,0,.035,.026],[-1.055,1.334,0,.018,.016]],nr=16,nu=24,n0=(0,1,0))),
     part('ovaries',*[tube([[-.628,1.262,s*.150,.036,.036],[-.655,1.258,s*.152,.042,.040],[-.688,1.262,s*.150,.034,.034]],nr=12,nu=16,shape=lambda u,a:1-.22*np.exp(-((u[:,None]-.5)/.18)**2)*np.exp(-((a-np.pi/2)/.6)**2)[None]) for s in(1,-1)]),
     part('uterus',tube([[-.835,1.330,0,.075,.030],[-.90,1.344,0,.080,.024],[-.955,1.350,0,.045,.024],[-.985,1.351,0,.036,.022]],nr=14,cap=(.6,0),n0=(0,1,0)),*[tube([[-.862,1.325,s*.012,.052,.036],[-.815,1.305,s*.055,.052,.044],[-.765,1.278,s*.105,.050,.046],[-.71,1.268,s*.140,.040,.038],[-.69,1.268,s*.148,.018,.018]],nr=12,cap=(.5,1)) for s in(1,-1)]),
     part('vagina',tube([[-.965,1.349,0,.050,.024],[-1.02,1.344,0,.066,.024],[-1.07,1.341,0,.056,.019],[-1.105,1.348,0,.046,.010],[-1.127,1.326,0,.040,.012],[-1.140,1.290,0,.034,.016]],nr=14,cap=(.6,.2),n0=(0,1,0))),
     # head, neck and spinal canal
     part('brain',*[tube([[1.022,1.702,s*.021,.042,.040],[1.055,1.702,s*.024,.050,.050],[1.095,1.696,s*.024,.050,.048],[1.132,1.680,s*.016,.030,.032]],nr=14,nu=18,n0=(0,1,0),shape=lambda u,a:1+.035*np.sin(u[:,None]*38+4*np.sin(a*3)[None])) for s in(1,-1)],tube([[.990,1.702,0,.042,.032],[1.010,1.704,0,.054,.042],[1.030,1.702,0,.045,.036]],nr=14,nu=12,n0=(0,1,0)),tube([[1.075,1.684,0,.034,.022],[1.02,1.684,0,.028,.020],[.965,1.700,0,.018,.014]],nr=10,cap=(1,0),n0=(0,1,0))),
     part('spinal_cord',tube([[.965,1.700,0,.018,.014],[.927,1.704,0,.017,.013],[.85,1.648,0,.017,.013],[.735,1.565,0,.017,.013],[.64,1.500,0,.017,.013],[.57,1.430,0,.018,.014],[.51,1.365,0,.020,.015],[.445,1.325,0,.020,.015],[.37,1.332,0,.017,.013],[.27,1.350,0,.014,.011],[.14,1.374,0,.014,.011],[-.07,1.390,0,.014,.011],[-.28,1.383,0,.014,.011],[-.47,1.409,0,.014,.011],[-.61,1.430,0,.018,.013],[-.72,1.437,0,.018,.013],[-.80,1.447,0,.010,.008],[-.86,1.452,0,.004,.004]],nr=8,step=.02,cap=(0,1),n0=(0,1,0))),
     dict(id='eye',layer=O,rings=[tube([[1.183,1.617,-.064,.045,.045],[1.190,1.617,-.1085,.045,.045]],nr=18,nu=16,n0=(0,1,0))]),
     part('tongue',tube([[1.060,1.490,0,.045,.055],[1.105,1.470,0,.055,.065],[1.185,1.415,0,.052,.050],[1.275,1.355,0,.050,.038],[1.345,1.315,0,.055,.022],[1.390,1.295,0,.040,.012]],nr=14,nu=30)),
     part('larynx',tube([[1.055,1.590,0,.030,.040],[1.030,1.572,0,.052,.066],[.995,1.556,0,.056,.066],[.962,1.545,0,.050,.050]],nr=16,nu=18,cap=(.5,0))),
     dict(id='guttural_pouch',layer=O,rings=[tube([[.985,1.625,-.026,.045,.030],[1.010,1.632,-.030,.070,.042],[1.045,1.645,-.030,.060,.038],[1.080,1.655,-.024,.028,.022]],nr=16,nu=20)]),
     dict(id='thyroid_gland',layer=O,rings=[tube([[.905,1.520,-.030,.020,.014],[.925,1.533,-.032,.034,.018],[.948,1.546,-.031,.020,.014]],nr=12,nu=14)]),
     dict(id='parotid_gland',layer=O,rings=[skin([[1.018,1.700,.030,.014],[1.000,1.660,.052,.022],[.975,1.600,.066,.026],[.952,1.540,.066,.026],[.938,1.485,.044,.016]],0,0,30,.007)]),
     dict(id='mandibular_gland',layer=O,rings=[tube([[.925,1.612,-.050,.030,.018],[.945,1.555,-.054,.036,.020],[.985,1.495,-.048,.036,.018],[1.040,1.445,-.040,.030,.014],[1.085,1.415,-.034,.014,.010]],nr=12)]),
    ]
