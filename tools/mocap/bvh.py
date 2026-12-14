"""Minimal BVH reader with forward kinematics (numpy). Positions in the file's units, Y up."""
import numpy as np
from scipy.spatial.transform import Rotation as R

class Joint:
    def __init__(s,name,parent): s.name,s.parent,s.offset,s.channels,s.children,s.end=name,parent,np.zeros(3),[],[],None

def load(path):
    tok=open(path).read().split(); i=0; joints=[]; stack=[]
    def nxt():
        nonlocal i; i+=1; return tok[i-1]
    while True:
        t=nxt()
        if t in('ROOT','JOINT'):
            j=Joint(nxt(),stack[-1] if stack else None); joints.append(j)
            if j.parent: j.parent.children.append(j)
            stack.append(j)
        elif t=='End':
            nxt(); assert nxt()=='{'; assert nxt()=='OFFSET'; stack[-1].end=np.array([float(nxt()) for _ in range(3)]); assert nxt()=='}'
        elif t=='OFFSET': stack[-1].offset=np.array([float(nxt()) for _ in range(3)])
        elif t=='CHANNELS': n=int(nxt()); stack[-1].channels=[nxt() for _ in range(n)]
        elif t=='}': stack.pop()
        elif t=='MOTION': break
    nxt(); frames=int(nxt()); nxt(); nxt(); dt=float(nxt())
    data=np.array(tok[i:i+frames*sum(len(j.channels) for j in joints)],float).reshape(frames,-1)
    return joints,data,dt

def fk(joints,data):
    """World positions (F,J,3) and world rotations (list of Rotation per joint, vectorized over frames)."""
    F=len(data); pos={}; rot={}; c=0
    for j in joints:
        ch=j.channels; vals=data[:,c:c+len(ch)]; c+=len(ch)
        local_t=j.offset+np.zeros((F,3)); order=''; angles=[]
        for k,name in enumerate(ch):
            if name.endswith('position'): local_t[:,'XYZ'.index(name[0])]=vals[:,k] if j.parent is None else local_t[:,'XYZ'.index(name[0])]
            else: order+=name[0]; angles.append(vals[:,k])
        if j.parent is None: local_t=j.offset+np.stack([vals[:,ch.index(a+'position')] for a in 'XYZ'],1) if 'Xposition' in ch else local_t
        lr=R.from_euler(order,np.stack(angles,1),degrees=True) if order else R.identity(F)
        if j.parent is None: rot[j.name]=lr; pos[j.name]=local_t
        else:
            pr=rot[j.parent.name]; rot[j.name]=pr*lr; pos[j.name]=pos[j.parent.name]+pr.apply(j.offset)
    return pos,rot
