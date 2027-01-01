# touching.ts's network on the floor as smooth tracks, and as the map on a station wall.
#   draw-touching.py <touching.ts's JSON> <out> [<sigma, in rooms>]
# The outermost towns given are left out of the view, being there to fill its edges.
import json, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from tracks import FINE, L, TRACED, radii, smooth, unit
LINES=[(l['name'],unit([tuple(c) for c in l['path']])) for l in json.load(open(sys.argv[1]))]
TOWN=16; lo=min(c[0] for _,p in LINES for c in p); hi=max(c[0] for _,p in LINES for c in p)
lo+=TOWN; hi-=TOWN; W=(hi-lo)*TRACED; X0=lo*TRACED; S=2000; SS=2; k=S*SS/W; SIGMA=float(sys.argv[3]) if len(sys.argv)>3 else 13
INK=(34,44,50); GREY=(92,104,110); PAPER=(250,249,245)
F=lambda s,w='Regular': ImageFont.truetype(f'/usr/share/fonts/opentype/inter/Inter-{w}.otf',s)
PALETTE=[(214,39,40),(0,114,188),(0,148,84),(242,140,0),(128,62,152),(0,166,200),(140,90,50),(226,90,160),(112,160,30),(90,100,115),(20,60,120),(200,170,0)]
# Lines that meet at a town's side are one line going on, and are eased as one.
def joined(pieces):
    pieces=list(pieces)
    while True:
        ends={}
        for i,(_,p) in enumerate(pieces):
            for c in (p[0],p[-1]):
                if c[0]%TOWN==0 or c[1]%TOWN==0: ends.setdefault(c,[]).append(i)
        both=next(((c,w) for c,w in ends.items() if len(w)==2 and w[0]!=w[1]),None)
        if not both: return pieces
        c,(i,j)=both; (name,p),(_,q)=pieces[i],pieces[j]
        p=p if p[-1]==c else p[::-1]; q=q if q[0]==c else q[::-1]
        pieces=[l for n,l in enumerate(pieces) if n not in (i,j)]+[(name,p+q[1:])]
PIECES=len(LINES); LINES=joined(LINES)
at={}   # by corner, each passing of a line: which line, and which of its corners
for i,(_,p) in enumerate(LINES):
    for n,c in enumerate(p): at.setdefault(c,[]).append((i,n))
near={}
for who in at.values():
    for a,_ in who:
        for b,_ in who:
            if a!=b: near.setdefault(a,set()).add(b)
colour={}; used=[0]*len(PALETTE)
for h in sorted(range(len(LINES)),key=lambda h:-len(near.get(h,()))):
    free=[c for c in range(len(PALETTE)) if c not in {colour.get(n) for n in near.get(h,())}]
    colour[h]=min(free,key=lambda c:used[c]); used[colour[h]]+=1
def stops(i,p):
    """Ordinary stations: between the places where the line meets another, no nearer than two borders to a stop."""
    meets=[n for n,c in enumerate(p) if len(at[c])>1 and not (c[0]%TOWN==0 or c[1]%TOWN==0)]
    out=[]; last=-9
    for n in range(len(p)):
        if n in meets: last=n; continue
        if n-last>=2 and all(abs(m-n)>=2 for m in meets): out.append(n); last=n
    return out
def rounded(p,r=.5,fine=8):
    """Corners cut to arcs, on the unbent grid; and where each corner is then passed."""
    q=np.array(p,float); out,where=[q[0]],[0]
    for a,b,c in zip(q,q[1:],q[2:]):
        u,v=(a-b)*r,(c-b)*r
        if np.allclose(u,-v): out.append(b); where.append(len(out)-1); continue
        # A quarter of a circle between the two arms.
        o=b+u+v
        for t in np.linspace(0,np.pi/2,fine): out.append(o-v*np.cos(t)-u*np.sin(t))
        where.append(len(out)-1-fine//2)
    return np.concatenate([out,[q[-1]]]),where+[len(out)]
def panel(track,under,width):
    im=Image.new('RGB',(S*SS,S*SS),PAPER); d=ImageDraw.Draw(im)
    if under:
        for ax in (0,1):
            for l,p in L[ax].items(): d.line([tuple(q) for q in (p-X0)*k],fill=(228,228,222),width=SS*(3 if l%TOWN==0 else 1))
    laid=[track(p) for _,p in LINES]
    for i,(q,_) in enumerate(laid): d.line([tuple(x) for x in q],fill=PALETTE[colour[i]],width=round(width*SS),joint='curve')
    for i,(_,p) in enumerate(LINES):
        for n in stops(i,p):
            x,y=laid[i][0][laid[i][1][n]]; r=4.2*SS
            d.ellipse([x-r,y-r,x+r,y+r],fill='white',outline=PALETTE[colour[i]],width=round(1.8*SS))
    for c,who in at.items():
        if len(who)<2 or c[0]%TOWN==0 or c[1]%TOWN==0: continue
        pts=[laid[i][0][laid[i][1][n]] for i,n in who]
        for r,ink in ((7.5,INK),(4.7,(255,255,255))):   # one station, as long as the gap between the two tracks
            for a in pts: d.ellipse([a[0]-r*SS,a[1]-r*SS,a[0]+r*SS,a[1]+r*SS],fill=ink)
            for a,b in zip(pts,pts[1:]): d.line([tuple(a),tuple(b)],fill=ink,width=round(2*r*SS))
    return im.resize((S,S),Image.LANCZOS)
SHORT=int(7/FINE)   # a line that ends at another stops 7 rooms, 35 m, before the corner
def eased(p):
    q,w=smooth(p,SIGMA); isat=lambda c:len(at[c])>1 and c[0]%TOWN and c[1]%TOWN
    a,b=(SHORT if isat(p[0]) else 0),(len(q)-SHORT if isat(p[-1]) else len(q))
    return q[a:b],[min(max(i-a,0),b-a-1) for i in w]
def onfloor(p): q,w=eased(p); return (q-X0)*k,w
def onwall(p): q,w=rounded(p); return (q*TRACED-X0)*k,w
M,T,H,B=70,150,110,130
out=Image.new('RGB',(2*S+3*M,T+H+S+B),'white'); o=ImageDraw.Draw(out); WALK=.28*3600   # rooms an hour: a schema tells distance by walking time, as the game's map does
o.text((M,46),'Lines that touch and never cross',font=F(70,'Bold'),fill=INK)
for n,(im,title,sub) in enumerate([(panel(onfloor,True,6),'On the floor',f'the middle, {W/WALK:.0f} hours’ walk from side to side'),(panel(onwall,False,7),'On a station’s wall','the same lines with the bending undone')]):
    x=M+n*(S+M); y=T+H; out.paste(im,(x,y)); o.rectangle([x-2,y-2,x+S+1,y+S+1],outline=INK,width=3)
    o.text((x,T+14),title,font=F(46,'SemiBold'),fill=INK); o.text((x+o.textlength(title,font=F(46,'SemiBold'))+22,T+20),sub,font=F(38),fill=GREY)
px=WALK/2/W*S; y=T+H+S+62
o.line([(M,y),(M+px,y)],fill=INK,width=6); o.text((M+px+20,y),'half an hour’s walk',font=F(36,'Medium'),fill=INK,anchor='lm')
x=M+S+M
o.ellipse([x,y-9,x+18,y+9],fill='white',outline=GREY,width=4); o.text((x+32,y),'station',font=F(36),fill=INK,anchor='lm'); x+=210
for r,ink in ((15,INK),(9,'white')): o.line([(x+15,y),(x+45,y)],fill=ink,width=2*r); [o.ellipse([c-r,y-r,c+r,y+r],fill=ink) for c in (x+15,x+45)]
o.text((x+76,y),'station where you change between two lines',font=F(36),fill=INK,anchor='lm')
out.save(sys.argv[2],quality=86,method=6); print(out.size,PIECES,'pieces,',len(LINES),'lines')
# The eased tracks themselves: how many places two of them cross at.
def crossings(p,q):
    a,b,c,d=p[:-1,None],p[1:,None],q[None,:-1],q[None,1:]
    side=lambda o,u,v:(u[...,0]-o[...,0])*(v[...,1]-o[...,1])-(u[...,1]-o[...,1])*(v[...,0]-o[...,0])
    return int(((side(a,b,c)*side(a,b,d)<0)&(side(c,d,a)*side(c,d,b)<0)).sum())
tracks=[eased(p)[0] for _,p in LINES]; cross=0
# Piece by piece, 60 rooms at a time, so that only pieces near one another are compared.
bits=[(i,t[n:n+121]) for i,t in enumerate(tracks) for n in range(0,len(t)-1,120)]
who=np.array([i for i,_ in bits]); low=np.array([b.min(0) for _,b in bits]); high=np.array([b.max(0) for _,b in bits])
for n,(i,b) in enumerate(bits):
    for m in np.flatnonzero((who<i)&(low<=high[n]).all(1)&(high>=low[n]).all(1)):
        if got:=crossings(b,bits[m][1]):
            cross+=got; at_=b.mean(0); print('  crossing',LINES[i][0],LINES[who[m]][0],'in view' if (at_>X0).all() and (at_<X0+W).all() else 'out of view','at',((at_-X0)/W).round(3))
print('places where two eased tracks cross:',cross,'; track, km:',round(sum(map(len,tracks))*.5*5/1000))
r=np.concatenate([radii(t) for t in tracks]); print('bends: share of track tighter than 50/100/150 m:',*[(r<m).mean().round(3) for m in (50,100,150)])
meet=[len(w) for c,w in at.items() if c[0]%TOWN and c[1]%TOWN]; print('corners with one line',meet.count(1),'two',meet.count(2),'more',sum(m>2 for m in meet))
