# Smooth tracks along floor 20's bent borders, in rooms. Reads tmp/regions/m-*.bin, traced at 64 rooms,
# so a corner here is a pair of 64-room border numbers.
import glob
import numpy as np
STEP,A0,PER,TRACED=16,256000,769,64
L={0:{},1:{}}
for ax in (0,1):
    for f in glob.glob(f'tmp/regions/m-{ax}-*.bin'):
        l0=int(f.rsplit('-',1)[1][:-4])
        for i,c in enumerate(np.fromfile(f).reshape(-1,PER,2)): L[ax][l0+i]=c
idx=lambda l:(l*TRACED-A0)//STEP
FINE=0.5   # rooms between the points of a track
def bent(path):
    """The border's own points along a path of corners, and at which of them each corner is."""
    out,at=[L[0][path[0][0]][[idx(path[0][1])]]],[0]
    for (a,b),(c,e) in zip(path,path[1:]):
        ax,line,p,q=(1,b,a,c) if b==e else (0,a,b,e)
        run=L[ax][line][idx(min(p,q)):idx(max(p,q))+1]
        out.append((run if p<q else run[::-1])[1:]); at.append(at[-1]+len(out[-1]))
    return np.concatenate(out),at
def unit(path):
    """The same path with every corner told, whatever the gaps between those given."""
    out=[tuple(path[0])]
    for (a,b),(c,e) in zip(path,path[1:]):
        for n in range(1,max(abs(c-a),abs(e-b))+1): out.append((a+int(np.sign(c-a))*n,b+int(np.sign(e-b))*n))
    return out
def ease(p,sigma):
    """A border's points as a track, eased over about `sigma` rooms, and how far along `p` each of its own points was."""
    s=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(p,axis=0).T))])
    t=np.arange(0,s[-1]+FINE,FINE); q=np.stack([np.interp(t,s,p[:,i]) for i in (0,1)],1)
    n=int(4*sigma/FINE); g=np.exp(-.5*(np.arange(-n,n+1)*FINE/sigma)**2); g/=g.sum()
    # Mirrored about its ends, so that a line ends where its corner is.
    pad=np.concatenate([2*q[0]-q[np.minimum(np.arange(n,0,-1),len(q)-1)],q,2*q[-1]-q[np.maximum(len(q)-2-np.arange(n),0)]])
    return np.stack([np.convolve(pad[:,i],g,'valid') for i in (0,1)],1),s
def smooth(path,sigma):
    """A track along `path`, and where on it each corner is passed."""
    p,at=bent(path); eased,s=ease(p,sigma)
    return eased,[min(int(round(s[a]/FINE)),len(eased)-1) for a in at]
def normals(q):
    """The unit step to the track's side at each point."""
    d=np.gradient(q,axis=0); d/=np.hypot(*d.T)[:,None]
    return np.stack([-d[:,1],d[:,0]],1)
def radii(q):
    """The radius of the track's bend at each point, in metres."""
    d=np.gradient(q,FINE,axis=0); dd=np.gradient(d,FINE,axis=0)
    return 5*np.hypot(*d.T)**3/np.maximum(np.abs(d[:,0]*dd[:,1]-d[:,1]*dd[:,0]),1e-9)
