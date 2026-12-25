"""The hoof and what lies between it and the bones. Form, slopes and proportions: Sisson 1910, chapter on the hoof and figures 573 to 582.
Built round this skeleton's own coffin bone: modelled, not scanned. The fore foot is drawn once and set back for the hind foot, a little narrower."""
import numpy as np
from organs import tube,spline
from vessels import tree
from joints import DX,Z
H='hoof'; END=np.radians(150)      # the wall runs this far round to each heel
def outline(f,xc,front,rear,b):return np.stack([xc+np.where(np.cos(f)>0,front,rear)*np.cos(f),b*np.sin(f)],-1)
def wall(f,v):      # a point on the outside of the wall: f round from the toe, v from the coronet (0) to the ground (1)
    f=np.asarray(f,float); c=outline(f,.372,.045,.068,.050); g=outline(f,.397,.066,.0866,.062); top=np.interp(c[...,0],[.313,.417],[.022,.052]); p=c+(g-c)*v
    return np.stack([p[...,0],top+(-.0145-top)*v,p[...,1]],-1)
def inward(f,v):
    d=1e-3; t=wall(f+d,v)-wall(f-d,v); n=np.stack([-t[...,2],0*f,t[...,0]],-1); n/=np.linalg.norm(n,axis=-1)[...,None]; n*=np.sign((n*(np.array([.38,0,0])-wall(f,v)*[1,0,1])).sum(-1))[...,None]; return n
def skin(f,a,b,v,pleat=0):      # a curved plate between depths a and b under the outside of the wall; both are functions of (f, v)
    F=np.asarray(f); rows=[]
    for i,q in enumerate(F):
        o=np.array([wall(q,w)+inward(np.array(q),w)*a(q,w) for w in v]); n=np.array([wall(q,w)+inward(np.array(q),w)*(b(q,w)) for w in v])
        if pleat:o+=np.array([inward(np.array(q),w) for w in v])*(pleat*(i%2))
        rows.append(np.concatenate([o,n[::-1]]))
    return np.array(rows)
heel=lambda f:np.abs(f)/END
def thick(f,v):return np.interp(v,[0,.06,.24,1],[.0015,.0022,1,1])*(np.interp(heel(f),[0,.5,1],[.0100,.0075,.0055]) if v>.2 else 1) if v>=.24 or v<=.06 else np.interp(v,[.06,.24],[.0022,np.interp(heel(f),[0,.5,1],[.0100,.0075,.0055])])
def bar(s):      # the wall turned in at the heel, running forward beside the frog
    a=np.linspace(0,1,12); rows=[]
    for q in a:
        x=.3235+.066*q; z=s*(.0300-.0185*q); lo=-.0145+.0035*q; hi=.004-.0085*q; w=.0024*(1-.45*q); rows.append([[x,lo,z-w],[x,(lo+hi)/2,z-w],[x,hi,z-w*.5],[x,hi,z+w*.5],[x,(lo+hi)/2,z+w],[x,lo,z+w]])
    return np.array(rows)
def sole(top,low):      # a crescent between the wall and the V of the bars and frog
    f=np.linspace(-np.radians(140),np.radians(140),56); r=np.linspace(0,1,9); rows=[]
    for q in f:
        s=q/np.radians(140); o=wall(q,.97)+inward(np.array(q),.97)*(thick(q,1)+.0022); i=np.array([.4170-.081*abs(s)**1.15,0,.0285*s]); p=o+(i-o)*r[:,None]; arch=np.sin(r*np.pi/2)
        a=p.copy(); a[:,1]=low[0]+(low[1]-low[0])*arch; c=p.copy(); c[:,1]=top[0]+(top[1]-top[0])*arch; rows.append(np.concatenate([a,c[::-1]]))
    return np.array(rows)
def block(xs,lo,hi,half,low=None,notch=None,n=28):      # a wedge given by its height and width along the foot
    a=np.linspace(0,2*np.pi,n,endpoint=False); rows=[]
    for k,x in enumerate(xs):
        c,s=np.cos(a),np.sin(a); z=half[k]*np.sign(c)*np.abs(c)**.8; m,h=(lo[k]+hi[k])/2,(hi[k]-lo[k])/2; y=m+h*np.sign(s)*np.abs(s)**.7; mid=np.exp(-(z/(half[k]*.30+1e-6))**2)
        if low is not None:y+=np.where(s<0,mid*low[k],0)
        if notch is not None:y+=np.where(s>0,mid*notch[k],0)
        rows.append(np.stack([np.full(n,x),y,z],-1))
    return np.array(rows)
def smooth_rows(xs,*cols,n=30):
    P=spline(np.stack([xs,*cols],-1),n); return [P[:,i] for i in range(P.shape[1])]
def foot(narrow,d):
    f=np.linspace(-END,END,64); v=np.r_[0,.03,.06,.12,.18,.24,np.linspace(.36,1,7)]
    place=lambda r:np.asarray(r)*[1,1,narrow]+[d,0,Z]
    horn=[skin(f,lambda q,w:0,thick,v),bar(1),bar(-1)]
    line=[tube([[*(wall(q,.975)+inward(np.array(q),.975)*(thick(q,1)+.0011))*[1,0,1]+[0,-.0128,0],.0026,.0050] for q in np.linspace(-np.radians(142),np.radians(142),44)],nr=8,nu=60,n0=(0,1,0))]
    # the frog: its groove below, its ridge (the frog-stay) above
    x,lo,hi,w,g,r=smooth_rows([.3110,.3150,.3250,.3400,.3600,.3850,.4050,.4155],[-.004,-.0120,-.0165,-.0168,-.0160,-.0145,-.0120,-.0095],[.004,.0070,.0050,.0020,-.0010,-.0030,-.0040,-.0060],[.014,.0230,.0235,.0205,.0165,.0100,.0045,.0010],[.001,.0050,.0080,.0085,.0065,.0020,0,0],[0,.0010,.0040,.0050,.0035,.0008,0,0]); frog=[block(x,lo,hi,w,low=g,notch=r)]
    # the digital cushion: a wedge from under the end of the deep flexor tendon back to the two bulbs of the heel
    x,lo,hi,w,r=smooth_rows([.2985,.3020,.3100,.3200,.3290,.3400,.3600,.3820],[.0140,.0100,.0080,.0085,.0090,.0062,.0030,.0008],[.0200,.0270,.0360,.0410,.0330,.0165,.0070,.0026],[.0130,.0220,.0265,.0265,.0255,.0245,.0190,.0080],[-.002,-.0085,-.0110,-.0070,-.0020,0,0,0]); cushion=[block(x,lo,hi,w,notch=r)]
    lam=np.linspace(-np.radians(143),np.radians(143),220); vl=np.linspace(.25,.965,8)
    laminae=[skin(lam,lambda q,w:thick(q,w)+.0004,lambda q,w:thick(q,w)+.0052,vl,pleat=.0011)]
    vc=np.linspace(.015,.235,7); crown=[skin(np.linspace(-np.radians(148),np.radians(148),60),lambda q,w:thick(q,w)+.0004,lambda q,w:thick(q,w)+.0012+.0072*np.sin(np.pi*np.clip((w-.0)/.25,.05,.95))**.7,vc)]
    under=[sole((-.0004,-.0004),(-.0034,-.0026))]
    return {'hoof_wall':horn,'hoof_sole':[sole((-.0042,-.0034),(-.0128,-.0092))],'white_line':line,'frog':frog,'digital_cushion':cushion,'lamellar_corium':laminae,'coronary_corium':crown,'sole_corium':under},place
def parts():
    out=[]
    for n,narrow,d in(('fore',1,0),('hind',.95,DX)):
        made,place=foot(narrow,d); out+=[dict(id=f'{k}_{n}',layer=H,rings=[place(r) for r in rings]) for k,rings in made.items()]
    return out
def plexus(d,narrow):      # the coronary venous plexus: two rings round the coronet, cross-linked, draining up at the heels
    at=lambda f,v,o:list(np.array(wall(f,v)+inward(np.array(f),v)*o)*[1,1,narrow]+[d,0,Z])
    g=np.random.default_rng(4); a=np.linspace(-2.45,2.45,19); up=[at(q,-.10,.004+.0016*g.random()) for q in a]; low=[at(q,.10,.0125+.002*g.random()) for q in a]
    links=[(.0026,.0026,[up[i],[(p+q)/2+.0012*(-1)**i for p,q in zip(up[i],low[i+1])],low[i+1]]) for i in range(0,18,2)]+[(.0026,.0026,[low[i],[(p+q)/2 for p,q in zip(low[i],up[i+1])],up[i+1]]) for i in range(1,17,2)]
    return tree(f"coronary_plexus_{'hind' if d else 'fore'}",'vein',(.0034,.0034),up,low,*links)
VEINS=[plexus(0,1),plexus(DX,.95)]
