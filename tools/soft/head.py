"""Inside the horse's head (nose, sinuses, palate, throat), the ear, and the lymph nodes of the whole horse. The first shapes serve the
cow as well. Courses and positions: Sisson 1910, figures 37 to 40 and his chapters on the nose, the sinuses and the lymphatic system."""
import numpy as np
from organs import tube,part,skin,spline,on,O
from vessels import tree
U=dict(n0=(0,1,0))      # with this a tube's points are [x, y, z, width, height]
def ear(points,out,size=1):      # a leaf of cartilage, rolled into a tube at its base
    A=np.array; axis=spline(A(points),30); u=np.linspace(0,1,30)
    half=np.interp(u,[0,.12,.3,.55,.8,.94,1],[.040,.050,.064,.062,.044,.022,.006])*size; bend=np.radians(np.interp(u,[0,.15,.35,.6,1],[165,140,95,68,45])); back=np.interp(u,[0,.3,1],[0,.012,.008]); T=np.gradient(axis,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; rows=[]
    for i in range(30):
        o=A(out,float); o-=T[i]*(o@T[i]); o/=np.linalg.norm(o); v=np.cross(T[i],o); f=np.linspace(-1,1,17)*bend[i]; R=half[i]/bend[i]; r=[]
        for off in(0,-.0035): r.append(axis[i]+((R-(R+off)*np.cos(f))[:,None]*o+((R+off)*np.sin(f))[:,None]*v)-o*back[i])
        rows.append(np.concatenate([r[0],r[1][::-1]]))
    return np.array(rows)
def plate(top,floor,w):      # the septum: a sheet in the midline between two lines
    a=spline(np.array(top,float),40); c=spline(np.array(floor,float),40); rows=[]
    for p,q in zip(a,c):
        f=np.linspace(0,1,8); m=np.outer(1-f,p)+np.outer(f,q); rows.append(np.concatenate([np.c_[m,0*f-w/2],np.c_[m,0*f+w/2][::-1]]))
    return np.array(rows)
def scroll(path,turns):      # a shelf of bone hung from the side wall and rolled up: path [x, y, z, height, reach]
    P=spline(np.array(path,float),34); rows=[]; e=np.sqrt(np.clip(1-np.abs(np.linspace(-1,1,34))**6,.02,1))
    for k,(x,y,z,h,w) in enumerate(P):
        a=np.linspace(0,turns*2*np.pi,30); r=np.linspace(1,.42,30); mid=np.c_[y+h/2*r*np.cos(a+.6)*e[k],z+w/2*r*np.sin(a+.6)*e[k]]; n=np.gradient(mid,axis=0); n/=np.linalg.norm(n,axis=1)[:,None]+1e-9; n=np.c_[-n[:,1],n[:,0]]*.0011
        r=np.concatenate([mid+n,(mid-n)[::-1]]); rows.append(np.c_[np.full(len(r),x),r])
    return np.array(rows)
EAR=[[1.000,1.712,-.060],[1.000,1.745,-.076],[1.006,1.795,-.088],[1.018,1.850,-.090],[1.032,1.888,-.084]]
def nodes(path,n,size,spread,seed,side=1):      # a group of nodes: beans of unequal size strung along a path
    g=np.random.default_rng(seed); P=spline(np.array(path,float),max(n,2)); T=np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; out=[]
    for p,t in zip(P[:n],T):
        q=p+g.normal(0,spread,3); w=size*g.uniform(.7,1.25); d=(t+g.normal(0,.35,3)); d/=np.linalg.norm(d); d*=w/2
        out.append(tube([[*(q-d),w*.42,w*.36],[*q,w*.66,w*.52],[*(q+d),w*.42,w*.36]],nr=10,nu=9,n0=(.3,.9,.3)))
    return out
def lie(points,off=.002):return [on('s',x,y,0,0,off)[:3] for x,y in points]      # on the muscles
def group(id,*rings,**k):return dict(id=id,layer='lymph',rings=[r for g in rings for r in g],**k)
both=lambda p:[[x,y,-z] for x,y,z in p]
def parts():
    ethm=[tube([[1.160-.0085*i,1.672-.0085*i,-.010-.004*(i%2),.015,.0125],[1.180-.0085*i,1.648-.0085*i,-.014-.004*(i%2),.017,.0135],[1.200-.0080*i,1.624-.0095*i,-.012,.010,.008]],nr=10,nu=12,**U) for i in range(5)]
    mand=[[1.165,1.348,-.010],[1.112,1.374,-.022],[1.066,1.400,-.031]]; cdc=[[.505,1.080,-.012],[.470,1.052,-.018],[.440,1.040,-.012]]; med=[[.375,1.098,-.016],[.330,1.115,-.018],[.285,1.140,-.014]]; col=[[-.24,1.000,-.040],[-.40,1.030,-.068],[-.56,1.055,-.070]]; jej=[[-.42,1.262,-.012],[-.47,1.248,-.030],[-.52,1.236,-.040]]
    return [
     part('nasal_septum',plate([[1.160,1.690],[1.215,1.640],[1.280,1.560],[1.345,1.488],[1.385,1.440],[1.412,1.385]],[[1.150,1.600],[1.180,1.518],[1.240,1.470],[1.300,1.420],[1.352,1.364],[1.392,1.320]],.005)),
     dict(id='dorsal_concha',layer=O,rings=[scroll([[1.215,1.603,-.018,.030,.026],[1.25,1.565,-.018,.042,.028],[1.30,1.510,-.015,.038,.022],[1.345,1.463,-.012,.026,.015],[1.370,1.434,-.010,.012,.008]],1.15)]),
     dict(id='ventral_concha',layer=O,rings=[scroll([[1.205,1.542,-.024,.042,.030],[1.240,1.514,-.026,.056,.036],[1.285,1.476,-.022,.050,.030],[1.330,1.434,-.017,.034,.020],[1.366,1.392,-.013,.014,.010]],1.35)]),
     dict(id='ethmoid_conchae',layer=O,rings=ethm),
     dict(id='conchofrontal_sinus',layer=O,rings=[tube([[1.122,1.727,-.020,.028,.015],[1.158,1.692,-.032,.058,.024],[1.195,1.654,-.028,.048,.026],[1.230,1.612,-.021,.030,.020],[1.262,1.577,-.016,.013,.010]],nr=18,nu=24,**U)]),
     dict(id='caudal_maxillary_sinus',layer=O,rings=[tube([[1.130,1.578,-.066,.028,.028],[1.162,1.558,-.069,.042,.044],[1.192,1.538,-.071,.044,.050],[1.214,1.519,-.066,.030,.038]],nr=16,nu=20,**U)]),
     dict(id='rostral_maxillary_sinus',layer=O,rings=[tube([[1.226,1.507,-.062,.030,.036],[1.250,1.487,-.056,.030,.036],[1.274,1.467,-.049,.017,.020]],nr=16,nu=16,**U)]),
     dict(id='sphenopalatine_sinus',layer=O,rings=[tube([[1.098,1.628,-.012,.017,.018],[1.124,1.611,-.014,.020,.022],[1.150,1.592,-.021,.020,.022],[1.168,1.574,-.028,.012,.014]],nr=14,nu=16,**U)]),
     part('hard_palate',tube([[1.172,1.508,0,.046,.008],[1.220,1.470,0,.046,.008],[1.270,1.430,0,.046,.008],[1.330,1.374,0,.044,.008],[1.385,1.310,0,.040,.008],[1.402,1.284,0,.032,.008]],nr=16,nu=96,ease=2,shape=lambda u,a:1+np.where(np.sin(a)[None]<0,1,0)*.34*np.clip(np.sin(u[:,None]*2*np.pi*18),0,1),**U)),
     part('soft_palate',tube([[1.170,1.509,0,.044,.011],[1.135,1.516,0,.050,.013],[1.098,1.536,0,.050,.013],[1.066,1.564,0,.036,.007]],nr=14,nu=26,**U)),
     part('nasopharynx',tube([[1.163,1.534,0,.034,.028],[1.125,1.546,0,.042,.034],[1.088,1.578,0,.044,.034],[1.058,1.612,0,.042,.024],[1.028,1.618,0,.036,.016]],nr=16,nu=22,**U)),
     part('epiglottis',tube([[1.044,1.570,0,.024,.006],[1.062,1.578,0,.034,.006],[1.078,1.590,0,.024,.005],[1.090,1.602,0,.006,.003]],nr=14,nu=16,**U)),
     dict(id='auricle',layer=O,rings=[ear(EAR,(.42,-.05,-.90),.62)]),
     # lymph nodes
     group('mandibular_nodes',nodes(mand,11,.017,.0025,1)),
     group('parotid_nodes',nodes(lie([(1.040,1.668),(1.034,1.640)],-.006),4,.014,.002,2)),
     group('retropharyngeal_nodes',nodes([[1.022,1.597,-.036],[.990,1.596,-.038]],5,.020,.003,3),nodes([[.985,1.660,-.050],[.972,1.636,-.052]],4,.016,.0025,4)),
     group('cranial_deep_cervical_nodes',nodes([[.950,1.516,-.036],[.915,1.496,-.038],[.885,1.476,-.036]],6,.016,.003,5)),
     group('superficial_cervical_nodes',nodes([[.500,1.170,-.108],[.512,1.215,-.106],[.516,1.265,-.100]],11,.022,.004,6)),
     group('caudal_deep_cervical_nodes',nodes(cdc,7,.019,.004,7),nodes(both(cdc),7,.019,.004,8),mid=1),
     group('axillary_nodes',nodes([[.338,1.090,-.102],[.300,1.116,-.098]],9,.019,.005,9)),
     group('cubital_nodes',nodes([[.336,.975,-.121],[.308,.932,-.127]],8,.015,.004,10)),
     group('cranial_mediastinal_nodes',nodes(med,7,.018,.004,11),nodes(both(med),6,.018,.004,12),mid=1),
     group('tracheobronchial_nodes',nodes([[.170,1.228,.026],[.110,1.222,.030]],4,.021,.003,13),nodes([[.140,1.162,-.006],[.095,1.166,.004]],4,.021,.003,14),nodes([[.150,1.222,-.024],[.100,1.206,-.040]],3,.019,.002,15),mid=1),
     group('lumbar_nodes',nodes([[-.44,1.352,-.028],[-.56,1.354,-.028],[-.67,1.360,-.026]],9,.015,.003,16)),
     group('medial_iliac_nodes',nodes([[-.700,1.345,-.024],[-.765,1.348,-.016]],6,.019,.003,17)),
     group('lateral_iliac_nodes',nodes([[-.700,1.372,-.128],[-.718,1.388,-.148]],5,.016,.003,18)),
     group('subiliac_nodes',nodes(lie([(-.668,1.200),(-.676,1.145),(-.690,1.090)],.004),10,.020,.002,19)),
     group('superficial_inguinal_nodes',nodes([[-.690,1.000,-.040],[-.735,1.045,-.046],[-.775,1.095,-.050]],11,.018,.004,20)),
     group('deep_inguinal_nodes',nodes([[-.838,1.236,-.050],[-.858,1.186,-.056]],8,.019,.004,21)),
     group('popliteal_nodes',nodes([[-.968,.966,-.160],[-.980,.925,-.164]],5,.017,.003,22)),
     group('jejunal_nodes',nodes(jej,9,.018,.006,23),nodes([[-.44,1.262,.010],[-.52,1.245,.022]],6,.018,.005,24),mid=1),
     group('colic_nodes',nodes(col,14,.014,.004,25),nodes(both([[-.12,1.010,-.040],[-.30,1.055,-.075],[-.42,1.110,-.080]]),12,.014,.004,26),mid=1),
    ]
DUCT=[tree('thoracic_duct','lymph',(.006,.007),[[-.40,1.362,.016],[-.20,1.358,.013],[-.06,1.350,.010],[.03,1.326,.000],[.10,1.292,-.020],[.20,1.244,-.028],[.32,1.186,-.030],[.41,1.128,-.030],[.436,1.092,-.026],[.424,1.074,-.016]],(.016,.007,[[-.575,1.340,.014],[-.52,1.346,.016],[-.46,1.356,.017],[-.40,1.362,.016]]),mid=1)]
