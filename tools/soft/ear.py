"""The eardrum, the three ossicles, the cochlea and the semicircular canals: one set of shapes for the horse and the cow, a little over life size."""
import numpy as np
from organs import tube,shell
A=np.array
def loop(c,axis,r,n=26):      # points round a circle
    a=A(axis,float);a/=np.linalg.norm(a);u=np.cross(a,[1,.1,.2]);u/=np.linalg.norm(u);w=np.cross(a,u);t=np.linspace(0,2*np.pi,n)
    return a,lambda t,R:A(c)+R*(np.cos(t)[:,None]*u+np.sin(t)[:,None]*w)
def cochlea(c):
    t=np.linspace(0,2.4*2*np.pi,60); a,at=loop(c,(.55,-.25,-.8),1); p=A([at(A([q]),.0058*(1-.62*q/t[-1]))[0]+a*.0075*q/t[-1] for q in t]); return tube([[*x,.0032*(1-.45*i/60),.0032*(1-.45*i/60)] for i,x in enumerate(p)],nr=8,nu=64)
def canal(c,axis):
    a,at=loop(c,axis,1); return tube([[*p,.0016,.0016] for p in at(np.linspace(0,1.6*np.pi,22),.0056)],nr=8,nu=26)
def disc(c,axis,r):      # a thin shallow cone: the eardrum
    a,at=loop(c,axis,r); t=np.linspace(0,2*np.pi,28); R=np.linspace(.0002,r,6); g=[A([at(t,q)+a*(.0022*(1-q/r)+d) for q in R]) for d in(0,.0006)]; return shell(g[0],g[1])
def bead(*p,n0=(0,1,0)):return tube([[*q] for q in p],nr=10,nu=10,n0=n0)
def middle(d=(0,0,0)):return [np.asarray(r)+A(d) for r in (disc([1.017,1.686,-.0745],(.1,.25,1),.0065),bead([1.017,1.6865,-.0725,.0014,.0014],[1.017,1.692,-.0705,.002,.002],[1.016,1.697,-.0690,.0038,.0036],[1.0155,1.699,-.0685,.002,.002],n0=(1,0,0)),bead([1.013,1.698,-.0680,.0036,.003],[1.012,1.695,-.0665,.003,.0026],[1.012,1.692,-.0645,.0012,.0012],n0=(1,0,0)),bead([1.012,1.692,-.0640,.0016,.0016],[1.0125,1.6925,-.0615,.0030,.0016],[1.013,1.693,-.0592,.0034,.0024],n0=(1,0,0)))]
def inner(d=(0,0,0)):return [np.asarray(r)+A(d) for r in (cochlea([1.021,1.692,-.0530]),bead([1.017,1.693,-.054,.004,.004],[1.012,1.695,-.055,.0065,.0060],[1.007,1.697,-.055,.004,.004]),canal([1.004,1.7015,-.0555],(.7,0,-.7)),canal([1.002,1.6965,-.0580],(.1,1,.1)),canal([.9995,1.6985,-.0530],(.7,0,.7)))]
