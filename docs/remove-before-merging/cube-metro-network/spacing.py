# How unevenly the bending spaces regions of <rooms> a side: from the middle of each to the middle
# of its neighbour in a straight line, and their areas, over the traces draw-middle.py reads.
import sys
import numpy as np
import tracks
from tracks import A0, PER, STEP, TRACED
L={ax:{l:c*5 for l,c in of.items()} for ax,of in tracks.L.items()}   # metres
for rooms in map(int,sys.argv[1:]):
    h=rooms//2; lines=range(A0//TRACED,(A0+(PER-1)*STEP)//TRACED+1)
    at=lambda x,y: L[0][x//TRACED][(y-A0)//STEP] if x%TRACED==0 else L[1][y//TRACED][(x-A0)//STEP]
    grid=[r for r in range(A0,A0+(PER-1)*STEP+1,rooms)]
    # A region's middle lies on a traced line from 128 rooms up; for 64, the mean of its corners stands in.
    mid=(lambda x,y: at(x+h,y+h)) if h%TRACED==0 else (lambda x,y: np.mean([at(x,y),at(x+rooms,y),at(x,y+rooms),at(x+rooms,y+rooms)],0))
    m=np.array([[mid(x,y) for y in grid[:-1]] for x in grid[:-1]])
    gap=np.concatenate([np.hypot(*np.moveaxis(np.diff(m,axis=a),-1,0)).ravel() for a in (0,1)])
    c=np.array([[at(x,y) for y in grid] for x in grid]); p,q=c[1:,1:]-c[:-1,:-1],c[:-1,1:]-c[1:,:-1]
    area=np.abs(p[...,0]*q[...,1]-p[...,1]*q[...,0]).ravel()/2/(rooms*5)**2
    print(rooms,'rooms:',len(area),'regions; to the next, m: 5/50/95% and extremes',*np.percentile(gap,[5,50,95,0,100]).round(),'; area against an unbent one: 5/50/95%',*np.percentile(area,[5,50,95]).round(2))
