"""Joint pouches, bursae and tendon sheaths, drawn as if filled. What each covers and where it pouches: Sisson 1910, joints and muscles of the
limbs, and figures 195, 196, 205 and 206. Each is wrapped round this skeleton's own bones and tendons: modelled, not scanned."""
import numpy as np
from scipy.spatial import ConvexHull
from scipy.ndimage import gaussian_filter
from organs import tube,spline
from joints import DX,Z,limb,sesamoids,navicular
import parts as _p
S='synovial'; NR=36; ANG=np.linspace(0,360,NR,endpoint=False)
def tendon(id):
    import build; r=next(r for r in _p.PARTS if r['id']==id); return build.cord(r)[0]
def cut(grid,c,T):      # where a tendon's long lines cross a plane
    d=(grid-c)@T; out=[]
    for i,j in zip(*np.where(d[:-1]*d[1:]<=0)):
        a,b=d[i,j],d[i+1,j]; out.append(grid[i,j]+(grid[i+1,j]-grid[i,j])*(a/(a-b) if a!=b else 0))
    return np.array(out).reshape(-1,3)
def cuff(axis,bones=(),soft=(),R=.05,gap=.004,bulge=(),only=None,n=22,sleeve=False,solid=()):
    '''a sac round the bones and tendons that cross each level of `axis`. bulge: (where along it 0-1, angle, how far out, spread along, spread round);
    angles as on a limb: 0 in front, 90 outside, 180 behind, 270 inside'''
    import build
    C=spline(np.array(axis,float),n); T=np.gradient(C,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; a=np.radians(ANG); rad=np.full((n,NR),np.nan); mid=np.zeros((n,3)); E=[]
    for i,(c,t) in enumerate(zip(C,T)):
        e=np.array([1.,0,0]);e-=t*(e@t);e/=np.linalg.norm(e);f=-np.cross(t,e);E.append((e,f)); q=[cut(g,c,t) for g in [*soft,*solid]]
        for b in bones:
            s=build.B[b].section(plane_origin=c,plane_normal=t)
            if s is not None:q.append(np.array(s.vertices))
        q=np.concatenate(q) if q else np.zeros((0,3)); q=q[np.linalg.norm(q-c,axis=1)<R] if len(q) else q; q=q[only(q)] if only and len(q) else q
        mid[i]=c
        if len(q)<4:continue
        p=np.stack([(q-c)@e,(q-c)@f],1); h=ConvexHull(p); o=p[h.vertices].mean(0); mid[i]=c+e*o[0]+f*o[1]; u=np.stack([np.cos(a),np.sin(a)],1); nu=u@h.equations[:,:2].T; k=-(h.equations[:,2]+h.equations[:,:2]@o)
        rad[i]=np.where(nu>1e-6,k/np.where(nu>1e-6,nu,1),9).min(1)
    ok=np.isfinite(rad[:,0]); assert ok.sum()>2,('nothing here',axis); x=np.arange(n)
    for j in range(NR):rad[:,j]=np.interp(x,x[ok],rad[ok,j])
    for j in range(3):mid[:,j]=np.interp(x,x[ok],mid[ok,j])
    rad=gaussian_filter(rad,(1.4,1.2),mode=('nearest','wrap')); mid=gaussian_filter(mid,(1.4,0),mode='nearest'); s=np.linspace(0,1,n)[:,None]
    swell=np.sin(np.pi*np.clip(s,0,1))**.45
    r=rad+gap*swell-(.0015*(1-swell))
    for w,g,out,sw,sg in bulge:r=r+out*np.exp(-((s-w)/sw)**2)*np.exp(-(((ANG[None]-g+180)%360-180)/sg)**2)*np.minimum(1,swell*1.4)
    if sleeve:      # its ends close round the tendon
        end=np.minimum(s,1-s)/.07; r=r*np.where(end<1,.55+.45*np.sqrt(np.clip(1-(1-np.clip(end,0,1))**2,0,1)),1)
    e=np.array([q[0] for q in E]);f=np.array([q[1] for q in E]); return mid[:,None]+r[...,None]*(np.cos(a)[None,:,None]*e[:,None]+np.sin(a)[None,:,None]*f[:,None])
def pad(path,n0,nr=14,nu=18):return tube(path,nr=nr,nu=nu,n0=n0)
def syn(id,*rings,**k):return dict(id=id,layer=S,rings=[np.asarray(r) for r in rings],**k)
def along(k,ys,off=.008):return [q[:3] for q in limb(k,[[y,180,0,0,off] for y in ys])]
def foot(k,n,d):
    P=lambda *q:[[x+d,y,Z] for x,y in q]; b=lambda s:f'phalanx_{s}_{n}_l'; mc='metacarpal_3_l' if k=='f' else 'metatarsal_3_l'; fl=[tendon(f'{t}_digital_flexor_{n}') for t in('superficial','deep')]
    pd=np.array(navicular(d))
    return [
     syn(f'fetlock_joint_{n}',cuff(P((.318,.232),(.3175,.195),(.317,.168),(.323,.143)),(mc,b('prox')),solid=sesamoids(d),R=.045,gap=.003,bulge=[(.17,122,.013,.15,26),(.17,238,.013,.15,26),(.42,0,.006,.16,30)],n=26)),
     syn(f'pastern_joint_{n}',cuff(P((.352,.100),(.361,.081),(.369,.063)),(b('prox'),b('mid')),R=.04,gap=.003,bulge=[(.25,0,.003,.2,40),(.2,180,.005,.2,40)])),
     syn(f'coffin_joint_{n}',cuff(P((.368,.066),(.379,.047),(.386,.031)),(b('mid'),b('dist')),solid=[pd],R=.040,gap=.0025,bulge=[(.25,0,.008,.2,38),(.3,180,.007,.22,38)])),
     syn(f'navicular_bursa_{n}',pad([[.3435+d,.0325,Z+.021,.014,.0045],[.3395+d,.0310,Z+.011,.024,.006],[.3385+d,.0305,Z,.027,.0065],[.3395+d,.0310,Z-.011,.024,.006],[.3435+d,.0325,Z-.021,.014,.0045]],(-1,-.45,0))),
     syn(f'digital_sheath_{n}',cuff(along(k,(.262,.235,.20,.165,.13,.10,.075,.055)),soft=fl,R=.036,gap=.0035,sleeve=True,n=44,bulge=[(.12,90,.004,.1,45),(.12,270,.004,.1,45),(.80,180,.003,.12,60)])),
    ]
def parts():
    import build
    B=build.B; c=lambda *k:tuple(f'{x}_l' for x in k); V=lambda y,x,z:[[x,q,z] for q in y]
    dd,sd=tendon('deep_digital_flexor_fore'),tendon('superficial_digital_flexor_fore'); hd=tendon('deep_digital_flexor_hind')
    row1=c('carpal_radial','carpal_intermediate','carpal_ulnar');row2=c('carpal_2','carpal_3','carpal_4')
    f=B['femur_l'].vertices; t=f[(f[:,1]>1.235)&(f[:,1]<1.29)]; t=t[t[:,2].argsort()[:12]].mean(0)      # the outer face of the greater trochanter
    q=(1.100,1.712)      # the top of the jaw's condyle on the photographed skull
    slv=lambda k,id,ys,a:cuff([x[:3] for x in limb(k,[[y,g,0,0,.003] for y,g in zip(ys,a)])],soft=[tendon(id)],R=.024,gap=.0028,sleeve=True,n=26)
    return foot('f','fore',0)+foot('h','hind',DX)+[
     syn('jaw_joint',pad([[q[0]+.004,q[1]+.003,-.066,.020,.010],[q[0],q[1]+.005,-.086,.032,.014],[q[0]-.002,q[1]+.001,-.108,.020,.010]],(0,1,0))),
     syn('atlantal_bursa',pad([[.965,1.750,0,.022,.007],[.935,1.755,0,.036,.009],[.900,1.755,0,.024,.008]],(0,1,0)),mid=1),
     syn('supraspinous_bursa',pad([[.325,1.500,0,.024,.012],[.265,1.505,0,.044,.018],[.200,1.512,0,.044,.018],[.145,1.525,0,.022,.012]],(0,1,0)),mid=1),
     syn('shoulder_joint',cuff([[.383,1.190,-.150],[.392,1.150,-.160],[.392,1.105,-.168]],c('scapula','humerus'),R=.052,gap=.004,bulge=[(.45,60,.007,.2,35),(.5,200,.006,.2,40)])),
     syn('bicipital_bursa',pad([[.444,1.166,-.143,.034,.008],[.470,1.142,-.150,.056,.012],[.474,1.110,-.156,.056,.012],[.460,1.078,-.162,.032,.008]],(1,.3,0))),
     syn('infraspinatus_bursa',pad([[.398,1.146,-.206,.018,.006],[.415,1.128,-.212,.030,.009],[.424,1.108,-.212,.018,.006]],(0,0,-1))),
     syn('elbow_joint',cuff([[.285,.962,-.183],[.290,.915,-.184],[.293,.862,-.180]],c('humerus','radius_ulna'),R=.050,gap=.003,bulge=[(.18,180,.007,.16,45),(.5,30,.006,.2,30),(.72,125,.006,.14,28)],n=26)),
     syn('antebrachiocarpal_joint',cuff(V((.514,.492,.472),.322,-.156),('radius_ulna_l',)+row1,R=.052,gap=.003,bulge=[(.55,22,.006,.25,16),(.55,338,.006,.25,16),(.25,140,.008,.25,24)])),
     syn('middle_carpal_joint',cuff(V((.471,.460,.449),.322,-.158),row1+row2,R=.052,gap=.003,bulge=[(.5,22,.006,.3,16),(.5,338,.006,.3,16)])),
     syn('carpometacarpal_joint',cuff(V((.442,.433,.424),.320,-.157),row2+('metacarpal_3_l',),R=.050,gap=.0025)),
     syn('carpal_sheath',cuff(along('f',(.600,.56,.52,.48,.44,.40,.35,.300)),soft=[dd,sd],R=.045,gap=.0035,sleeve=True,n=50,bulge=[(.14,100,.006,.09,40),(.14,260,.006,.09,40)])),
     syn('extensor_sheaths_fore',slv('f','extensor_carpi_radialis',(.575,.53,.49,.455),(1,1,0,0)),slv('f','common_digital_extensor',(.565,.52,.47,.430),(40,36,30,26)),slv('f','lateral_digital_extensor',(.555,.51,.47,.425),(90,88,86,80))),
     syn('hip_joint',cuff([[-.962,1.291,-.108],[-.973,1.288,-.132],[-.988,1.280,-.160]],c('femur'),R=.044,gap=.004,bulge=[(.55,60,.004,.25,60)])),
     syn('trochanteric_bursa',pad([[t[0]+.028,t[1]+.010,t[2]+.012,.020,.007],[t[0],t[1]+.004,t[2]-.004,.038,.010],[t[0]-.026,t[1]-.006,t[2]+.006,.020,.007]],(0,0,-1))),
     syn('femoropatellar_joint',tube([[-.822,1.030,-.168,.040,.012],[-.800,1.000,-.168,.078,.022],[-.785,.955,-.165,.104,.030],[-.786,.910,-.162,.104,.034],[-.796,.872,-.158,.082,.028],[-.812,.848,-.154,.046,.014]],nr=22,nu=30,n0=(1,0,0))),
     syn('medial_femorotibial_joint',cuff([[-.855,.950,-.128],[-.858,.905,-.126],[-.860,.868,-.122]],c('femur','tibia'),R=.052,gap=.0035,only=lambda q:q[:,2]>-.158,bulge=[(.45,320,.008,.2,30)])),
     syn('lateral_femorotibial_joint',cuff([[-.862,.945,-.196],[-.870,.905,-.194],[-.875,.872,-.190]],c('femur','tibia'),R=.050,gap=.0035,only=lambda q:q[:,2]<-.166),tube([[-.832,.905,-.206,.018,.012],[-.822,.872,-.208,.024,.014],[-.822,.835,-.204,.022,.012],[-.828,.805,-.198,.012,.007]],nr=12,nu=20,n0=(1,0,-1)),tube([[-.905,.905,-.212,.016,.010],[-.925,.880,-.204,.024,.012],[-.932,.852,-.188,.014,.008]],nr=12,nu=14,n0=(-1,0,-.4))),
     syn('tarsocrural_joint',cuff([[-1.020,.574,-.150],[-1.019,.540,-.151],[-1.016,.505,-.154],[-1.018,.470,-.155]],c('tibia','talus'),R=.052,gap=.004,bulge=[(.55,318,.015,.17,30),(.55,40,.005,.17,25),(.22,215,.012,.13,24),(.22,140,.012,.13,24)],n=30)),
     syn('proximal_intertarsal_joint',cuff([[-1.040,.470,-.155],[-1.040,.460,-.155],[-1.040,.451,-.155]],c('talus','calcaneus','tarsal_central','tarsal_4'),R=.052,gap=.0025)),
     syn('distal_intertarsal_joint',cuff([[-1.024,.4535,-.154],[-1.026,.447,-.154],[-1.027,.4405,-.154]],c('tarsal_central','tarsal_3'),R=.045,gap=.0025)),
     syn('tarsometatarsal_joint',cuff([[-1.043,.441,-.155],[-1.043,.433,-.155],[-1.043,.424,-.155]],c('tarsal_3','tarsal_4','metatarsal_3'),R=.050,gap=.0025,bulge=[(.5,150,.005,.35,25)])),
     syn('tarsal_sheath',cuff([x.mean(0) for x in hd if .345<x.mean(0)[1]<.625][::2],soft=[hd],R=.032,gap=.0045,sleeve=True,n=46,bulge=[(.13,90,.005,.09,50),(.13,270,.007,.09,50)])),
     syn('extensor_sheaths_hind',slv('h','long_digital_extensor',(.560,.51,.45,.37),(11,7,6,6)),slv('h','lateral_digital_extensor_hind',(.560,.52,.47,.420),(84,84,84,62))),
     syn('calcaneal_bursa',pad([[-1.068,.650,-.160,.016,.006],[-1.086,.618,-.160,.024,.009],[-1.1045,.588,-.161,.032,.008],[-1.1075,.555,-.161,.026,.006],[-1.105,.525,-.161,.014,.005]],(-1,0,0),nu=26)),
     syn('cunean_bursa',pad(limb('h',[[.470,306,.012,.004,.0005],[.458,290,.020,.006,.0005],[.445,272,.018,.005,.0005]]),(-.2,0,1))),
    ]
