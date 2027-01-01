# The middle 41 km of floor 20, cut down to regions of 1.28 km.
import glob, colorsys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
EVERY,STEP,A0,PER=256,16,256000,769
X0=258048; W=8192; S=2600; SS=2; k=S*SS/W
INK=(34,44,50); GREY=(92,104,110)
F=lambda s,w='Regular': ImageFont.truetype(f'/usr/share/fonts/opentype/inter/Inter-{w}.otf',s)
L={0:{},1:{}}
for ax in (0,1):
    for f in glob.glob(f'tmp/regions/k-{ax}-*.bin'):
        l0=int(f.rsplit('-',1)[1][:-4])
        for i,c in enumerate(np.fromfile(f).reshape(-1,PER,2)): L[ax][l0+i]=(c-X0)*k
idx=lambda l:(l*EVERY-A0)//STEP
im=Image.new('RGB',(S*SS,S*SS),'white'); d=ImageDraw.Draw(im)
HUE={(0,0):40,(1,0):205,(0,1):140,(1,1):285}   # the floor's four quarters
def fill(i,j):
    h=HUE[(int(i>=1024),int(j>=1024))]/360
    big=((i>>3)+(j>>3))%2; small=(i+j)%2
    l=0.925-0.055*big-0.022*small
    return tuple(round(255*v) for v in colorsys.hls_to_rgb(h,l,0.42))
xs=sorted(L[0]); ys=sorted(L[1])
for i in xs[:-1]:
    for j in ys[:-1]:
        a,b=idx(j),idx(j+1); c,e=idx(i),idx(i+1)
        if a<0 or c<0 or b>=PER or e>=PER: continue
        ring=np.concatenate([L[1][j][c:e+1],L[0][i+1][a:b+1],L[1][j+1][c:e+1][::-1],L[0][i][a:b+1][::-1]])
        d.polygon([tuple(p) for p in ring],fill=fill(i,j))
STYLE=[(1024,(183,28,28),15),(8,(0,84,92),8),(4,(20,118,122),5),(2,(62,138,140),3.4),(1,(96,150,152),2.2)]
def style(l):
    for m,c,w in STYLE:
        if l%m==0: return c,w
seg=[(style(l),L[ax][l]) for ax in (0,1) for l in L[ax]]
for (c,w),p in sorted(seg,key=lambda t:t[0][1]):
    d.line([tuple(q) for q in p],fill=c,width=round(w*SS),joint='curve')
im=im.resize((S,S),Image.LANCZOS)
M,T,B=80,250,170
out=Image.new('RGB',(S+2*M,S+T+B),'white'); o=ImageDraw.Draw(out); out.paste(im,(M,T))
o.rectangle([M-2,T-2,M+S+1,T+S+1],outline=INK,width=4)
o.text((M,48),'The very middle of floor 20',font=F(84,'Bold'),fill=INK)
o.text((M,158),'41 × 41 km out of 2,621 × 2,621. Each small region is about 1.3 km across.',font=F(46),fill=GREY)
y=T+S+85; px=5/40.96*S
o.line([(M,y),(M+px,y)],fill=INK,width=8)
for x in (M,M+px): o.line([(x,y-18),(x,y+18)],fill=INK,width=8)
o.text((M+px+26,y),'5 km',font=F(44,'Medium'),fill=INK,anchor='lm')
x=M+S
for name,(m,c,w) in reversed([("the floor’s first cut, into four",STYLE[0]),('10 km',STYLE[1]),('5 km',STYLE[2]),('2.6 km',STYLE[3]),('1.3 km',STYLE[4])]):
    x-=o.textlength(name,font=F(40)); o.text((x,y),name,font=F(40),fill=INK,anchor='lm')
    x-=22; o.line([(x-80,y),(x,y)],fill=c,width=max(3,round(w))); x-=80+56
out.save('tmp/regions/floor-20-middle-1km.png',optimize=True); print(out.size)
