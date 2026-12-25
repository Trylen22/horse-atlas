"""What a check of the horse against a full list still found missing: the tear gland, third eyelid and tear duct, small glands of the mouth, the throat
muscles, the false nostril, the nerves of the neck, the discs, the bands over the tendons, the udder and the midline of the belly.
Sisson 1910 (the eye; mouth and pharynx; joints of the column and pelvis; mammary glands). Modelled on this skeleton, not scanned."""
import numpy as np
from scipy.spatial import cKDTree
import build
from parts import cord,DEEP,TEN
from vessels import tree
from organs import tube,part,skin,spline
from joints import DX,sesamoids
from small import fan,line,C,R,d,up,out,patch
from synovia import cuff,along,tendon,ANG
A=np.array; S=(0,0,-1); O='organ'; B=build.B
s=lambda x,y,o=0:('s',x,y,o)
eye=lambda a,b,c:C+d*R*a+out*R*b+up*R*c
# ── the neck: where each nerve leaves, between one vertebra and the next ──
CORD=A([[.965,1.700],[.927,1.704],[.85,1.648],[.735,1.565],[.64,1.500],[.57,1.430],[.51,1.365],[.445,1.325],[.37,1.332],[.27,1.350],[.14,1.374],[-.07,1.390],[-.28,1.383],[-.47,1.409],[-.61,1.430],[-.72,1.437],[-.80,1.447],[-.86,1.452]])[::-1]      # the middle of the spinal cord, from organs.py
CANAL=lambda x:np.interp(x,CORD[:,0],CORD[:,1])
def joint(a,b):      # the middle of the gap between two vertebral bodies, its direction, and how big the end plates are
    p,q=(build.points(B[k],6e5) for k in(a,b)); D,i=cKDTree(q).query(p); y=CANAL(p[:,0]); ok=(np.abs(p[:,2])<.030)&(p[:,1]<y-.008)&(D<.030); P=p[ok];Q=q[i[ok]];m=(P+Q)/2; keep=D[ok]<np.quantile(D[ok],.45); return m[keep]
LINE=['c2_axis','c3','c4','c5','c6','c7']+[f't{i:02d}' for i in range(1,18)]+[f'l{i}' for i in range(1,7)]+['sacrum']
def discs():
    out=[];mids=[]
    for a,b in zip(LINE,LINE[1:]):
        m=joint(a,b); c=np.median(m,0);c[2]=0; mids.append(c); half=np.clip(np.quantile(np.abs(m[:,2]),.93),.012,.027)
        t=A([1.,(CANAL(c[0]+.03)-CANAL(c[0]-.03))/.06,0]);t/=np.linalg.norm(t); n=A([-t[1],t[0],0]); h=np.clip((np.quantile((m-c)@n,.95)-np.quantile((m-c)@n,.05))/2,.010,.026); c=c+n*np.mean([np.quantile((m-c)@n,.95),np.quantile((m-c)@n,.05)])
        k=.0075 if a[0]=='c' else .0035 if a[0]=='t' else .0055
        out.append(tube([[*(c-t*k),half*2,h*2],[*c,half*2.06,h*2.06],[*(c+t*k),half*2,h*2]],nr=16,nu=8,n0=tuple(n),cap=(.12,.12),ease=0))
    return out,mids
DISC,MID=discs()
def necknerves():
    o=[]
    for i,(x,y,_) in enumerate(MID[:4]):      # C3 to C6: out of the foramen, round the muscle, and onto the surface as skin branches
        y=CANAL(x)-.004; o+=[(.0055,.004,[[x,y,-.012],[x-.004,y-.012,-.045],[x-.018,y-.050,-.070],s(x-.030,y-.095,.001)]),(.0035,.002,[s(x-.030,y-.095,.001),s(x-.050,y-.130,.001),s(x-.085,y-.170,.001)]),(.0035,.002,[s(x-.030,y-.095,.001),s(x-.010,y-.135,.001),s(x-.018,y-.185,.001)]),
            (.0045,.002,[[x-.002,y-.006,-.032],[x-.012,y+.030,-.048],[x-.022,y+.075,-.044],[x-.020,y+.110,-.030]])]
    return o
NECK=necknerves()
MUSCLES=[
 fan('pharyngeal_constrictors',DEEP,(.034,.034,[[1.066,1.624,-.003],[1.066,1.610,-.022],[1.064,1.575,-.032],[1.064,1.538,-.030]]),(.034,.036,[[1.040,1.632,-.003],[1.036,1.614,-.024],[1.028,1.588,-.036],[1.018,1.560,-.037]]),(.032,.034,[[1.014,1.632,-.003],[1.008,1.610,-.022],[.996,1.582,-.035],[.982,1.553,-.036]]),(.024,.030,[[1.142,1.566,-.026],[1.104,1.590,-.027],[1.080,1.612,-.018],[1.062,1.624,-.004]]),flat=.11),
 line('stylopharyngeus',DEEP,S,[1.044,1.640,-.050,.008,.004],[1.052,1.618,-.038,.012,.005],[1.066,1.592,-.029,.018,.003],flesh=(.06,.95)),
]
LATE=[
 tree('auriculopalpebral_nerve','nerve',(.0035,.002),[[1.010,1.670,-.072],s(1.045,1.712),s(1.090,1.728),s(1.150,1.695)],(.002,.0014,[s(1.090,1.728),s(1.120,1.726),s(1.158,1.712)]),(.0025,.0014,[s(1.030,1.700),s(1.024,1.735),s(1.030,1.765)])),
 tree('cervical_nerves','nerve',(.006,.004),[[.905,1.688,-.012],[.905,1.680,-.040],s(.915,1.655,.001)],(.004,.002,[s(.915,1.655,.001),s(.950,1.672,.001),s(.975,1.718,.001),s(.985,1.755,.001)]),(.004,.002,[s(.915,1.655,.001),s(.945,1.600,.001),s(.990,1.530,.001),s(1.060,1.455,.001)]),*NECK),
 tree('sacroiliac_ligaments',TEN,(.012,.012),*[(.020,.018,[[-.814,1.470,-.046],[-.835-.028*i,1.492,-.024],[-.850-.045*i,1.506,-.006]]) for i in range(3)],*[(.022,.024,[[-.822+.004*i,1.462-.012*i,-.052],[-.870-.018*i,1.452-.006*i,-.046],[-.915-.030*i,1.450,-.030]]) for i in range(3)],flat=.13),
 cord('linea_alba',TEN,*[[x,y,0,w,.003,0,-1,0] for x,y,w in((-.060,.832,.010),(-.180,.812,.014),(-.300,.812,.018),(-.440,.824,.018),(-.560,.862,.014),(-.680,.950,.012),(-.790,1.068,.016))],mid=1,flesh=(0,0),n=(50,10)),
 cord('prepubic_tendon',TEN,[-.780,1.058,0,.020,.004,0,-1,0],[-.840,1.140,0,.060,.007,0,-1,0],[-.895,1.222,0,.120,.010,0,-1,0],[-.922,1.262,0,.150,.010,0,-1,0],mid=1,flesh=(0,0),n=(24,14)),
]
def band(axis,a0,a1,t,**k):      # a strap over the tendons: part of the way round, t thick
    G=cuff(axis,**k); a=(ANG-a0)%360; j=[i for i in np.argsort(a) if a[i]<=(a1-a0)%360]; o=G[:,j]; c=G.mean(1)[:,None]; v=o-c; v/=np.linalg.norm(v,axis=2)[...,None]
    e=np.sqrt(np.clip(1-np.linspace(-1,1,len(o))**6,.03,1))[:,None,None]*np.sqrt(np.clip(1-np.linspace(-1,1,len(j))**8,.03,1))[None,:,None]
    return np.concatenate([o+v*t*e,o[:,::-1]],1)
def front(y):      # a short axis along the long digital extensor where it passes height y
    c=tendon('long_digital_extensor').mean(1); c=c[c[:,1].argsort()]; at=lambda q:A([np.interp(q,c[:,1],c[:,0]),q,np.interp(q,c[:,1],c[:,2])]); t=at(y+.02)-at(y-.02); t/=np.linalg.norm(t); return [at(y)+t*k-A([.012,0,0]) for k in(.012,.004,-.004,-.012)]
def straps():
    out=[]; carp=[f'carpal_{k}_l' for k in('radial','intermediate','ulnar','2','3','4')]; acc=tube([[.297,.474,-.186,.026,.012],[.281,.474,-.186,.043,.011],[.262,.473,-.180,.046,.012],[.250,.472,-.174,.034,.011]],nr=14,nu=16)
    for n,k,dx in(('fore','f',0),('hind','h',DX)):
        fl=[tendon(f'{t}_digital_flexor_{n}') for t in('superficial','deep')]
        out+=[('palmar_annular_'+n,[band(along(k,(.190,.178,.166,.152)),82,278,.0022,soft=fl,solid=sesamoids(dx),R=.045,gap=.0012,n=14)]),
              ('digital_annular_'+n,[band(along(k,(.128,.116,.104,.092)),84,276,.0018,soft=fl,bones=(f'phalanx_prox_{n}_l',),R=.040,gap=.0010,n=14)])]
    ex=[tendon(t) for t in('extensor_carpi_radialis','common_digital_extensor','lateral_digital_extensor')]
    out+=[('flexor_retinaculum_fore',[band(along('f',(.506,.485,.462,.438)),150,292,.0025,soft=[tendon('superficial_digital_flexor_fore'),tendon('deep_digital_flexor_fore')],bones=carp,solid=[acc],R=.062,gap=.0010,n=16)]),
          ('extensor_retinaculum_fore',[band(along('f',(.535,.505,.470,.435)),275,95,.0018,soft=ex,bones=[*carp,'radius_ulna_l'],R=.090,gap=.0034,n=18)]),
          ('flexor_retinaculum_hind',[band(along('h',(.575,.545,.515,.485)),178,292,.0022,soft=[tendon('deep_digital_flexor_hind')],bones=('calcaneus_l','talus_l','tibia_l'),R=.075,gap=.0010,n=16)]),
          ('extensor_retinacula_hind',[band(front(y),288,72,.0022,soft=[tendon(t) for t in tn],bones=bn,R=.065,gap=.0036,n=10) for y,bn,tn in((.625,('tibia_l',),('long_digital_extensor','fibularis_tertius','tibialis_cranialis')),(.520,('talus_l','tarsal_central_l'),('long_digital_extensor','fibularis_tertius')),(.425,('metatarsal_3_l','tarsal_3_l'),('long_digital_extensor','lateral_digital_extensor_hind')))])]
    return [dict(id=i,layer=TEN,rings=r) for i,r in out]
def solids():
    return [
     dict(id='lacrimal_gland',layer=O,rings=[patch(C,R,(d,up,out),35,140,58,112,1.10,1.34)]),
     dict(id='third_eyelid',layer=O,rings=[patch(C,R,(d,up,out),145,218,32,88,1.02,1.13),patch(C,R,(d,up,out),160,205,88,126,1.08,1.30)]),
     dict(id='nasolacrimal_duct',layer=O,rings=[tube([[*eye(.55,-1.25,-.55),.004,.004],[1.236,1.586,-.066,.0045,.0045],[1.272,1.538,-.052,.004,.004],[1.312,1.474,-.043,.0035,.0035],[1.362,1.405,-.039,.004,.004],[1.408,1.352,-.036,.005,.005]],nr=8,nu=40)]),
     dict(id='nasal_diverticulum',layer=O,rings=[tube([[1.408,1.372,-.044,.018,.012],[1.394,1.392,-.044,.026,.016],[1.372,1.420,-.040,.024,.014],[1.350,1.450,-.036,.018,.010],[1.330,1.472,-.032,.008,.006]],nr=14,nu=22)]),
     dict(id='sublingual_gland',layer=O,rings=[tube([[1.326,1.284,-.014,.008,.004],[1.282,1.324,-.026,.015,.006],[1.236,1.364,-.033,.018,.007],[1.186,1.402,-.035,.010,.004]],nr=10,nu=22,shape=lambda u,a:1+.10*np.sin(u[:,None]*46+3*np.sin(a*2)[None]))]),
     dict(id='buccal_glands',layer=O,rings=[skin([[1.150,1.494,.012,.006],[1.205,1.452,.015,.008],[1.262,1.408,.012,.006],[1.305,1.376,.008,.005]],0,0,40,-.003),skin([[1.165,1.420,.010,.006],[1.212,1.382,.013,.007],[1.262,1.346,.010,.006],[1.300,1.322,.007,.005]],0,0,40,-.003)]),
     dict(id='palatine_tonsil',layer=O,rings=[tube([[1.078,1.516,-.026,.012,.005],[1.102,1.496,-.030,.019,.006],[1.128,1.476,-.032,.018,.006],[1.150,1.460,-.031,.008,.004]],nr=10,nu=16)]),
     dict(id='mammary_gland',layer=O,rings=[tube([[-.768,1.055,-.034,.13,.045],[-.754,1.005,-.0375,.160,.066],[-.750,.955,-.0385,.14,.067],[-.752,.918,-.038,.085,.050],[-.755,.896,-.038,.036,.029],[-.757,.862,-.038,.019,.017]],nr=20,nu=34,cap=(.6,.7))]),
     dict(id='intervertebral_discs',layer=TEN,mid=1,rings=DISC),
     *straps()]
