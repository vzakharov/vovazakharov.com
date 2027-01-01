# The middle of floor 20, cut down to regions of <rooms> a side (256, 128 or 64):
#   draw-middle.py <rooms> [<view, in rooms> [<pixels>]]
# The view is 8192 rooms, 41 km, unless given. Reads tmp/regions/m-*.bin, traced at 64 rooms,
# of which the borders of 128 and 256 are every second and every fourth.
import glob, colorsys, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
ROOMS=int(sys.argv[1]); W=int(sys.argv[2]) if len(sys.argv)>2 else 8192; S=int(sys.argv[3]) if len(sys.argv)>3 else 2600
TRACED,STEP,A0,PER=64,16,256000,769
X0=2**18-W//2; SS=2; k=S*SS/W; Z=S/2600   # Z: letters and lines grow with the picture
INK=(34,44,50); GREY=(92,104,110)
F=lambda s,w='Regular': ImageFont.truetype(f'/usr/share/fonts/opentype/inter/Inter-{w}.otf',round(s*Z))
U=ROOMS//TRACED; L={0:{},1:{}}
for ax in (0,1):
    for f in glob.glob(f'tmp/regions/m-{ax}-*.bin'):
        l0=int(f.rsplit('-',1)[1][:-4])
        for i,c in enumerate(np.fromfile(f).reshape(-1,PER,2)):
            if (l0+i)%U==0: L[ax][(l0+i)//U]=(c-X0)*k
idx=lambda l:(l*ROOMS-A0)//STEP
im=Image.new('RGB',(S*SS,S*SS),'white'); d=ImageDraw.Draw(im)
HUE={(0,0):40,(1,0):205,(0,1):140,(1,1):285}   # the floor's four quarters
MID=2**18//ROOMS; TEN=2048//ROOMS
def fill(i,j):
    h=HUE[(int(i>=MID),int(j>=MID))]/360
    big=(i//TEN+j//TEN)%2; small=(i+j)%2
    l=0.925-0.055*big-0.022*small
    return tuple(round(255*v) for v in colorsys.hls_to_rgb(h,l,0.42))
xs=sorted(L[0]); ys=sorted(L[1])
for i in xs[:-1]:
    for j in ys[:-1]:
        a,b=idx(j),idx(j+1); c,e=idx(i),idx(i+1)
        if a<0 or c<0 or b>=PER or e>=PER: continue
        ring=np.concatenate([L[1][j][c:e+1],L[0][i+1][a:b+1],L[1][j+1][c:e+1][::-1],L[0][i][a:b+1][::-1]])
        d.polygon([tuple(p) for p in ring],fill=fill(i,j))
# (rooms between such borders, name, colour, width), the longest first
STYLE=[(2**18,'the floor’s first cut, into four',(183,28,28),15),(2048,'10 km',(0,84,92),8),(1024,'5 km',(20,118,122),5),
    (512,'2.6 km',(62,138,140),3.4),(256,'1.3 km',(96,150,152),2.2),(128,'640 m',(128,172,172),1.6),(64,'320 m',(156,190,188),1.1)]
STYLE=[s for s in STYLE if s[0]>=ROOMS]
def style(l):
    for m,_,c,w in STYLE:
        if l*ROOMS%m==0: return c,w
seg=[(style(l),L[ax][l]) for ax in (0,1) for l in L[ax]]
for (c,w),p in sorted(seg,key=lambda t:t[0][1]):
    d.line([tuple(q) for q in p],fill=c,width=max(1,round(w*SS*Z)),joint='curve')
im=im.resize((S,S),Image.LANCZOS)
M,T,B=(round(v*Z) for v in (80,250,170))
out=Image.new('RGB',(S+2*M,S+T+B),'white'); o=ImageDraw.Draw(out); out.paste(im,(M,T))
o.rectangle([M-2,T-2,M+S+1,T+S+1],outline=INK,width=4)
km=W*5/1000; across=dict((s[0],s[1]) for s in STYLE)[ROOMS]
o.text((M,48*Z),'The very middle of floor 20',font=F(84,'Bold'),fill=INK)
o.text((M,158*Z),f'{km:.0f} × {km:.0f} km out of 2,621 × 2,621. Each small region is about {across} across, {ROOMS} × {ROOMS} rooms.',font=F(46),fill=GREY)
bar=5 if km>30 else 1; y=T+S+85*Z; px=bar/km*S
o.line([(M,y),(M+px,y)],fill=INK,width=round(8*Z))
for x in (M,M+px): o.line([(x,y-18*Z),(x,y+18*Z)],fill=INK,width=round(8*Z))
o.text((M+px+26*Z,y),f'{bar} km',font=F(44,'Medium'),fill=INK,anchor='lm')
seen={s[0] for s,p in seg if ((p>=0)&(p<=S*SS)).all(1).any()}   # the key names only what is in view
KEY=[s for s in STYLE if s[2] in seen]
x=M+S; gap,dash=(56,80) if len(KEY)<6 else (36,60)
for _,name,c,w in reversed(KEY):
    x-=o.textlength(name,font=F(40)); o.text((x,y),name,font=F(40),fill=INK,anchor='lm')
    x-=18*Z; o.line([(x-dash*Z,y),(x,y)],fill=c,width=max(3,round(w*Z))); x-=(dash+gap)*Z
name=f'tmp/regions/floor-20-middle-{ROOMS}-rooms-{km:.0f}km.webp'
out.save(name,quality=82,method=6); print(name,out.size)
