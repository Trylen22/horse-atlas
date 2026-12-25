"""The last parts: the muscles in the skin, the muscles round the anus and vulva of the mare, and the horn that is not hoof (chestnut and ergot).
Attachments from Sisson 1910 (panniculus carnosus; the rectum and anus; the vulva; the ergot and chestnut) and his figures 263 and 407.
The tail of this skeleton hangs low over the pelvis, so the passage there is narrower than in life and what goes through it is flattened."""
import numpy as np
from parts import sheet,slab,cord,f,h,SUP,DEEP,TEN
from vessels import tree
from organs import tube
A=np.array
def girdle(p,q,a,b,t,n=40):      # a ring of muscle round a passage running from p to q: half-widths a (sideways) and b, t thick
    p,q=A(p,float),A(q,float);T=q-p;L=np.linalg.norm(T);T/=L;V=np.cross(T,[0,0,1.]);u=np.linspace(0,1,7);bulge=t*np.sqrt(np.clip(1-(2*u-1)**4,.02,1)); rows=[]
    for k in np.linspace(0,2*np.pi,n):
        d=lambda r:A([0,0,1.])*np.cos(k)*(a+r)+V*np.sin(k)*(b+r); rows.append([p+T*L*s+d(g) for s,g in zip(u,bulge)]+[p+T*L*s+d(0) for s in u[::-1]])
    return A(rows)
S=(0,0,-1)
def horn(id,at,ys,off,w,t,ang):      # a flat oval of horn on the skin
    y=np.linspace(*ys,9);k=np.sqrt(np.clip(1-np.linspace(-1,1,9)**2,.03,1)); return cord(id,'hoof',*[at(q,ang,w*e,t*e,off) for q,e in zip(y,k)],n=(26,14),power=1)
def ergot(n,at,k):return [horn('ergot_'+n,at,(.166,.140),.030,.020,.015,180),
    tree('ergot_ligament_'+n,TEN,(.004,.003),*[(.0045,.0035,[(k,.150,180+s*8,.032),(k,.130,180+s*32,.024),(k,.108,180+s*58,.014),(k,.086,180+s*82,.006)]) for s in(1,-1)])]
PARTS=[
 sheet('cutaneus_faciei','skin',.003,[(1.030,1.545),(.985,1.470)],[(1.105,1.500),(1.055,1.392)],[(1.195,1.440),(1.150,1.350)],[(1.262,1.392),(1.245,1.345)],[(1.315,1.345),(1.312,1.330)],ends=(.10,.08),on='s',over=.006,square=5,n=(30,13)),
 sheet('cutaneus_colli','skin',.006,[(.500,1.130),(.525,1.062)],[(.580,1.300),(.640,1.172)],[(.700,1.420),(.755,1.318)],[(.800,1.500),(.850,1.410)],[(.885,1.545),(.925,1.460)],ends=(.05,.30),on='s',over=.022,square=5,n=(30,13)),
 sheet('cutaneus_omobrachialis','skin',.005,[(.300,1.500),(.180,1.490),(.050,1.455)],[(.355,1.320),(.230,1.300),(.095,1.275)],[(.425,1.150),(.285,1.130),(.135,1.110)],[(.400,1.010),(.300,.985),(.185,.975)],ends=(.16,.06),on='s',over=.004,square=5,n=(30,19)),
 sheet('cutaneus_trunci','skin',.007,[(-.735,1.030),(-.728,.960)],[(-.590,1.160),(-.560,.895)],[(-.300,1.350),(-.260,.862)],[(-.050,1.300),(-.020,.895)],[(.150,1.170),(.180,.965)],ends=(.08,.05),on='s',over=.007,square=5,n=(38,25)),
 # ── round the anus and vulva ──
 slab('levator_ani',DEEP,.007,[(-.950,1.405,-.066),(-.955,1.380,-.074),(-.965,1.352,-.082)],[(-1.040,1.392,-.044),(-1.045,1.370,-.050),(-1.050,1.350,-.052)],[(-1.100,1.370,-.032),(-1.105,1.358,-.034),(-1.108,1.346,-.034)],[(-1.150,1.334,-.022),(-1.147,1.318,-.024),(-1.143,1.304,-.021)],ends=(.10,.08)),
 cord('retractor_clitoridis',DEEP,[-1.045,1.408,-.030,.012,.004,*S],[-1.105,1.366,-.041,.012,.004,*S],[-1.152,1.312,-.029,.012,.004,*S],[-1.150,1.284,-.020,.010,.004,*S],[-1.150,1.240,-.0175,.008,.003,*S],flesh=(.02,.98)),
 cord('constrictor_vulvae',SUP,[-1.166,1.292,-.019,.016,.004,*S],[-1.153,1.262,-.020,.024,.005,*S],[-1.150,1.215,-.019,.024,.005,*S],[-1.146,1.180,-.014,.020,.005,-.2,-.3,-1],[-1.143,1.168,-.003,.014,.005,0,-1,-.2],flesh=(.02,.98)),
 tree('caudal_rectal_nerve','nerve',(.004,.002),[[-.965,1.398,-.052],[-1.050,1.372,-.060],[-1.110,1.352,-.044],[-1.150,1.320,-.030]],(.002,.0014,[[-1.130,1.338,-.037],[-1.152,1.300,-.028],[-1.158,1.282,-.024]])),
 # ── horn ──
 horn('chestnut_fore',f,(.590,.650),.020,.026,.008,245),horn('chestnut_hind',h,(.452,.494),.010,.018,.007,245),*ergot('fore',f,'f'),*ergot('hind',h,'h')]
def solids():return [dict(id='sphincter_ani_externus',layer=SUP,mid=1,rings=[girdle([-1.146,1.3245,0],[-1.166,1.299,0],.0185,.0155,.006)]),
 dict(id='constrictor_vestibuli',layer=DEEP,mid=1,rings=[girdle([-1.130,1.319,0],[-1.143,1.286,0],.0205,.0085,.004)]),
 dict(id='vulva',layer='organ',mid=1,rings=[tube([[-1.140,1.296,0,.020,.034],[-1.150,1.262,0,.028,.030],[-1.150,1.215,0,.028,.028],[-1.143,1.180,0,.018,.018]],nr=14,nu=26)])]
