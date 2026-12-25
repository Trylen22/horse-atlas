"""The small muscles: ear, eye, lips and nose, tongue and larynx, poll, ribs, loins, and the last few of the limbs. Attachments from Sisson 1910
(muscles; the eye; the ear and figure 563; the larynx), placed on this skeleton: modelled, not scanned."""
import numpy as np
from parts import sheet,cord,f,h,SUP,DEEP
from vessels import tree
from organs import tube
from joints import FACET,RIB
A=np.array; unit=lambda v:v/np.linalg.norm(v)
def fan(id,layer,*b,flat=.35,face=(0,0,-1),**k):return tree(id,layer,(.012,.012),*[(p,q,[x if isinstance(x[0],str) else [*x[:3],*(x[3:] if len(x)>3 else face)] for x in c]) for p,q,c in b],flat=flat,**k)
def line(id,layer,face,*p,flesh=(.06,.94),**k):return cord(id,layer,*[[*q,*face] for q in p],flesh=flesh,**k)
# ── the eye: everything is measured from the middle of the eyeball and the line to the back of the orbit
def orbit(C,APEX,R):      # the muscles of one eye, from its middle, the back of the orbit and its radius
    d=unit(C-APEX);up=unit(A([0,1,0])-d*d[1]);out=unit(np.cross(d,up));out=out if out[0]<0 else -out      # `out`: to the outer (caudal) corner
    def rectus(id,u):return line(id,DEEP,u,[*(APEX+u*.004),.006,.004],[*(C-d*R*1.25+u*R*.78),.013,.005],[*(C-d*R*.35+u*R*1.10),.015,.004],[*(C+d*R*.25+u*R*1.10),.013,.002],flesh=(.05,.80))
    return (d,up,out),[rectus('dorsal_rectus',up),rectus('ventral_rectus',-up),rectus('medial_rectus',-out),rectus('lateral_rectus',out),
 line('retractor_bulbi',DEEP,up,[*(APEX+d*.004),.008,.008],[*(C-d*R*1.9),.018,.018],[*(C-d*R*1.02),.030,.030],flesh=(.02,.98)),
 cord('dorsal_oblique',DEEP,*[[*p,w,t,*n] for p,w,t,n in((APEX-out*.007+up*.004,.006,.004,-out),(C-d*R*.9-out*R*1.05+up*R*.75,.010,.004,-out),(C+d*R*.25-out*R*1.28+up*R*.95,.006,.003,up),(C-d*R*.05-out*R*.45+up*R*1.17,.009,.002,up),(C-d*R*.30+out*R*.45+up*R*1.10,.011,.002,up))],flesh=(.05,.52)),
 cord('ventral_oblique',DEEP,*[[*p,w,t,*n] for p,w,t,n in((C+d*R*.35-out*R*1.45-up*R*.35,.007,.004,-up),(C+d*R*.15-out*R*.65-up*R*1.12,.011,.004,-up),(C+d*R*.05+out*R*.35-up*R*1.20,.012,.004,-up),(C-d*R*.05+out*R*1.18-up*R*.30,.010,.002,out))],flesh=(.05,.90)),
 line('levator_palpebrae',DEEP,up,[*(APEX+up*.008),.005,.003],[*(C-d*R*.9+up*R*1.30),.013,.003],[*(C+d*R*.35+up*R*1.34),.022,.003],[*(C+d*R*.95+up*R*1.02),.030,.002],flesh=(.05,.72))]
C=A([1.187,1.617,-.087]);APEX=A([1.112,1.612,-.044]);R=.0225;(d,up,out),EYE=orbit(C,APEX,R)
def patch(C,R,frame,a0,a1,b0,b1,r0,r1,n=16,m=9):      # a patch on the eyeball: between two angles across it (0 = outer corner, 90 = up) and two distances from its front
    d,up,out=frame; rows=[]
    for f in np.linspace(a0,a1,n):
        e=np.sqrt(max(.02,1-abs(2*(f-a0)/(a1-a0)-1)**4)); q=[]
        for r,seq in((r1,np.linspace(b0,b1,m)),(r0,np.linspace(b1,b0,m))):
            for g in seq:
                mid=(b0+b1)/2;g=mid+(g-mid)*e; th=1-(2*(g-b0)/(b1-b0)-1)**2; rr=r0+(r-r0)*(.15+.85*th)*e if r==r1 else r0
                q.append(C+R*rr*(d*np.cos(np.radians(g))+np.sin(np.radians(g))*(out*np.cos(np.radians(f))+up*np.sin(np.radians(f)))))
        rows.append(q)
    return A(rows)
N=(-.43,.90,0)      # up from the back of the larynx
def spine():
    import build
    B=build.B; V=['c2_axis','c3','c4','c5','c6','c7']; tip=lambda b,hi:(lambda v:v[(v[:,2]<np.quantile(v[:,2],.06))].mean(0) if not hi else (lambda q:q[q[:,2]<np.quantile(q[:,2],.15)].mean(0))(v[v[:,1]>v[:,1].mean()]))(B[b].vertices)
    neck=[]
    for a,b in zip(V,V[1:]):
        p,q,r=tip(a,0),tip(b,0),tip(b,1); neck+=[(.016,.014,[p,(p+q)/2+[0,0,-.006],q]),(.014,.012,[p+[0,.008,0],(p+r)/2+[0,.004,-.006],r])]
    lift=[]
    for i in range(1,17):
        u,w=B[f'rib_l_{i:02d}'].vertices,B[f'rib_l_{i+1:02d}'].vertices; s=u[(u[:,1]>u[:,1].max()-.016)]; s=s[s[:,2]<np.median(s[:,2])].mean(0) if len(s)>3 else s.mean(0); e=w[abs(w[:,1]-(w[:,1].max()-.062))<.02]; e=e[e[:,2]<np.median(e[:,2])].mean(0) if len(e)>3 else e.mean(0)
        lift.append((.010,.026,[s+[0,.004,-.004],(s+e)/2+[0,.004,-.010],e+[0,0,-.005]]))
    return neck,lift
NECK,LIFT=spine()
def inner():      # slips fanning from the sternum to the cartilages, on the chest side
    o=[]
    for i in range(1,8):
        (x,y),r=FACET[i],RIB[i]; e=A([r[0]*.75+x*.25,r[1]*.75+y*.25+.008,r[2]*.80+.006]); s=A([x-.012,y+.016,-.010]); o.append((.028,.040,[s,(s+e)/2+[0,.003,0],e]))
    return o
S=(0,0,-1)
PARTS=EYE+[
 # ears
 fan('scutularis',SUP,(.030,.018,[('k',1.128,1.704,.004),('k',1.090,1.742,.004),('k',1.056,1.766,.005)]),(.034,.016,[[1.078,1.776,-.004],[1.064,1.775,-.030],[1.050,1.765,-.052]]),flat=.13,face=(.3,.8,-.6)),
 line('zygomaticoauricularis',SUP,S,[1.092,1.702,-.108,.014,.004],[1.052,1.706,-.112,.017,.005],[1.018,1.716,-.104,.013,.004],flesh=(.12,.9)),
 fan('scutuloauriculares',SUP,(.014,.012,[[1.046,1.772,-.062],[1.030,1.776,-.078],[1.018,1.782,-.090]]),(.018,.014,[[1.046,1.758,-.062],[1.026,1.748,-.080],[1.012,1.738,-.094]]),flat=.30),
 fan('cervicoauriculares',SUP,(.034,.016,[[.998,1.797,-.005],[.994,1.784,-.036],[.998,1.768,-.066]]),(.036,.018,[[.945,1.780,-.010],[.954,1.768,-.045],[.980,1.742,-.080]]),(.022,.014,[[.930,1.782,-.012],[.944,1.758,-.055],[.978,1.722,-.084]]),flat=.16,face=(-.2,.8,-.6)),
 line('parotidoauricularis',SUP,S,[.978,1.548,-.088,.034,.003],[.984,1.610,-.096,.026,.004],[.996,1.672,-.102,.020,.005],[1.006,1.716,-.102,.014,.004],flesh=(.10,.95)),
 # lids, lips and nose
 cord('malaris',SUP,('k',1.248,1.560,.022,.003,.001),('k',1.222,1.572,.020,.003,.002),('k',1.200,1.578,.016,.003,.003),flesh=(.15,.9)),
 line('levator_anguli_oculi',SUP,(.6,.8,-.3),[1.158,1.708,-.040,.012,.003],[1.172,1.696,-.066,.018,.004],[1.186,1.676,-.092,.022,.003],flesh=(.10,.95)),
 fan('orbicularis_oris',SUP,(.018,.020,[[1.322,1.334,-.050],[1.375,1.318,-.047],[1.420,1.292,-.030],[1.434,1.282,-.002]]),(.018,.018,[[1.322,1.330,-.050],[1.345,1.285,-.044],[1.372,1.242,-.026],[1.380,1.230,-.002]]),flat=.42),
 fan('incisivi',DEEP,(.012,.014,[[1.345,1.338,-.034],[1.385,1.306,-.034],[1.418,1.284,-.022]]),(.012,.014,[[1.305,1.284,-.026],[1.335,1.258,-.030],[1.364,1.234,-.022]]),flat=.5),
 line('mentalis',DEEP,(0,-1,0),[1.378,1.234,-.012,.020,.008],[1.354,1.240,-.013,.024,.016],[1.322,1.258,-.011,.016,.008]),
 cord('dilatator_naris_apicalis',SUP,[1.402,1.378,-.030,.022,.005,.8,.6,0],[1.411,1.382,0,.034,.007,.8,.6,0],[1.402,1.378,.030,.022,.005,.8,.6,0],flesh=(.02,.98),mid=1),
 cord('lateralis_nasi',SUP,('k',1.318,1.478,.012,.004,.002),('k',1.352,1.446,.020,.005,.003),('k',1.388,1.408,.016,.004,.004),flesh=(.08,.92)),
 # jaw, tongue and larynx
 line('pterygoideus_lateralis',DEEP,S,[1.140,1.620,-.036,.026,.010],[1.122,1.660,-.054,.030,.015],[1.108,1.696,-.072,.018,.010]),
 line('styloglossus',DEEP,S,[1.080,1.560,-.034,.008,.004],[1.120,1.500,-.036,.014,.006],[1.200,1.425,-.034,.017,.006],[1.300,1.345,-.026,.012,.004],flesh=(.10,.96)),
 line('hyoglossus',DEEP,S,[1.074,1.500,-.022,.018,.004],[1.110,1.482,-.030,.034,.006],[1.160,1.462,-.031,.040,.005]),
 fan('genioglossus',DEEP,(.012,.030,[[1.336,1.262,-.006],[1.300,1.300,-.007],[1.285,1.345,-.008]]),(.012,.034,[[1.334,1.260,-.006],[1.270,1.312,-.007],[1.225,1.390,-.008]]),(.012,.030,[[1.332,1.258,-.006],[1.230,1.338,-.007],[1.130,1.450,-.008]]),flat=.28),
 line('ceratohyoideus',DEEP,S,[1.084,1.524,-.024,.018,.003],[1.060,1.528,-.028,.016,.004],[1.030,1.532,-.030,.008,.003]),
 line('thyrohyoideus',DEEP,S,[.992,1.562,-.034,.026,.004],[1.025,1.541,-.034,.022,.005],[1.058,1.512,-.027,.012,.003]),
 line('cricothyroideus',DEEP,S,[.972,1.530,-.027,.016,.004],[.984,1.546,-.032,.022,.005],[.996,1.560,-.033,.018,.004]),
 line('cricoarytenoideus_dorsalis',DEEP,(*N[:2],-.25),[.964,1.569,-.010,.024,.004],[.984,1.583,-.012,.022,.008],[1.005,1.598,-.016,.008,.005]),
 line('cricoarytenoideus_lateralis',DEEP,S,[.976,1.552,-.024,.014,.004],[.990,1.574,-.025,.012,.005],[1.002,1.594,-.018,.006,.003]),
 line('thyroarytenoideus',DEEP,S,[1.012,1.542,-.012,.022,.003],[1.010,1.566,-.021,.018,.005],[1.005,1.592,-.017,.009,.004]),
 cord('arytenoideus_transversus',DEEP,[1.006,1.603,-.015,.010,.004,*N],[1.008,1.607,0,.014,.005,*N],[1.006,1.603,.015,.010,.004,*N],flesh=(.02,.98),mid=1),
 # poll and neck
 line('rectus_capitis_dorsalis_major',DEEP,(0,.5,-1),[.855,1.708,-.012,.022,.012],[.925,1.754,-.022,.034,.020],[.990,1.768,-.028,.030,.010]),
 line('rectus_capitis_dorsalis_minor',DEEP,(0,.8,-.6),[.918,1.744,-.012,.020,.006],[.958,1.754,-.016,.026,.010],[.994,1.755,-.020,.022,.006]),
 line('rectus_capitis_ventralis',DEEP,(0,-1,0),[.925,1.664,-.014,.018,.006],[.968,1.658,-.014,.020,.012],[1.010,1.655,-.011,.014,.006]),
 line('rectus_capitis_lateralis',DEEP,(0,-.5,-1),[.938,1.682,-.044,.016,.008],[.970,1.672,-.052,.018,.013],[.996,1.660,-.055,.012,.008]),
 fan('intertransversarii',DEEP,*NECK,flat=.8),
 line('spinalis',DEEP,(0,.3,-1),[-.200,1.540,-.018,.016,.008],[-.02,1.512,-.026,.034,.016],[.150,1.452,-.030,.042,.020],[.330,1.396,-.028,.040,.018],[.480,1.440,-.022,.030,.014],[.610,1.535,-.018,.018,.008],flesh=(.05,.95),n=(54,12)),
 # chest and loins
 sheet('internal_intercostals',DEEP,.005,[(.33,1.27),(.10,1.355),(-.12,1.375),(-.33,1.375),(-.47,1.37)],[(.335,1.13),(.12,1.14),(-.11,1.14),(-.33,1.16),(-.555,1.18)],[(.31,1.00),(.13,.95),(-.10,.89),(-.33,.905),(-.575,1.045)],ends=(.02,.02),depth=.037,relief=.002,on='ribs',square=8,n=(20,41)),
 fan('levatores_costarum',DEEP,*LIFT,flat=.35),
 fan('retractor_costae',DEEP,(.030,.070,[[-.640,1.394,-.052],[-.585,1.372,-.070],[-.530,1.335,-.082]]),flat=.12,face=(0,.5,-1)),
 sheet('rectus_thoracis',DEEP,.007,[(.385,1.125),(.368,1.085)],[(.320,1.065),(.306,1.020)],[(.250,1.015),(.238,.975)],ends=(.08,.30),on='ribs'),
 fan('transversus_thoracis',DEEP,*inner(),flat=.14,face=(0,.8,.6)),
 line('quadratus_lumborum',DEEP,(0,-1,0),[-.440,1.366,-.056,.030,.006],[-.580,1.380,-.056,.044,.010],[-.740,1.392,-.056,.040,.010],[-.860,1.412,-.056,.026,.005],flesh=(.06,.85)),
 # limbs
 line('articularis_humeri',DEEP,(-1,0,-.2),[.356,1.166,-.150,.012,.004],[.348,1.125,-.164,.015,.006],[.356,1.075,-.170,.010,.004]),
 cord('abductor_pollicis_longus',SUP,f(.70,66,.018,.007,.002),f(.62,42,.024,.010,.004),f(.555,16,.018,.007,.009),f(.505,-12,.010,.005,.009),f(.460,-42,.010,.004,.003),f(.425,-66,.012,.003),flesh=(.05,.52)),
 line('articularis_coxae',DEEP,(1,0,-.4),[-.936,1.352,-.128,.010,.004],[-.926,1.292,-.148,.015,.009],[-.930,1.225,-.158,.010,.004]),
 cord('extensor_digitorum_brevis',DEEP,h(.500,24,.010,.004,.003),h(.450,18,.018,.007,.003),h(.375,10,.008,.003,.002),flesh=(.10,.82)),
]
def pieces():return [dict(id='scutiform_cartilage',layer='organ',rings=[tube([[1.064,1.746,-.056,.010,.003],[1.052,1.760,-.062,.022,.004],[1.036,1.770,-.066,.012,.003]],nr=12,nu=14,n0=(.3,.5,-1))])]
