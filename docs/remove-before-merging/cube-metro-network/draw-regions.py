# Draws the traced borders: the whole floor, and a close-up of its middle.
import glob, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
D='tmp/regions/'; SIDE=2**19; KM=5/1000
INK=(38,50,56); PAPER=(252,248,232)
# The biggest cut first: red, then orange, then teal, paler and thinner with each halving.
COLOURS=[(183,28,28),(200,104,32),(0,105,112),(38,138,140),(77,160,158),(118,182,176),(150,199,192),(176,212,205),(200,224,217),(214,231,225)]
font=lambda s,b=False: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf'%('-Bold' if b else ''),s)
def level(line, lines):  # 0 for the cut that halves the floor
    z=0
    while line%2==0: line//=2; z+=1
    return int(np.log2(lines))-1-z
def load(prefix, per):
    found=[]
    for ax in (0,1):
        for f in glob.glob(f'{D}{prefix}-{ax}-*.bin'):
            l0=int(f.rsplit('-',1)[1][:-4]); p=np.fromfile(f).reshape(-1,per,2)
            found+=[(l0+i,ax,c) for i,c in enumerate(p)]
    return found
def paint(lines, count, view, size, widths, ss=2):
    x0,y0,w=view; k=size*ss/w
    im=Image.new('RGB',(size*ss,size*ss),PAPER); d=ImageDraw.Draw(im)
    for l,ax,c in sorted(lines,key=lambda t:-level(t[0],count)):
        v=level(l,count); pts=((c-[x0,y0])*k); wd=max(1,round(widths[v]*ss))
        d.line([tuple(q) for q in pts],fill=COLOURS[v],width=wd,joint='curve')
    return im.resize((size,size),Image.LANCZOS)
def framed(im, title, sub, bar_km, view_km, key, box=None):
    M=90; T=250; B=190; s=im.size[0]
    out=Image.new('RGB',(s+2*M,s+T+B),'white'); d=ImageDraw.Draw(out); out.paste(im,(M,T))
    d.rectangle([M-2,T-2,M+s+1,T+s+1],outline=INK,width=4)
    d.text((M,50),title,font=font(76,True),fill=INK); d.text((M,152),sub,font=font(44),fill=(84,98,104))
    px=bar_km/view_km*s; y=T+s+70
    d.line([(M,y),(M+px,y)],fill=INK,width=8)
    for x in (M,M+px): d.line([(x,y-18),(x,y+18)],fill=INK,width=8)
    d.text((M+px+28,y-28),f'{bar_km:,} km',font=font(44),fill=INK)
    x=M+s
    for name,c,wd in reversed(key):
        x-=d.textlength(name,font=font(40)); d.text((x,y-26),name,font=font(40),fill=INK)
        x-=24; d.line([(x-80,y),(x,y)],fill=c,width=wd); x-=130
    if box:
        bx,by,bw=[v/SIDE*s for v in box]; d.rectangle([M+bx,T+by,M+bx+bw,T+by+bw],outline=INK,width=9)
    return out
VIEW=(120*2048,120*2048,16*2048)
if 'whole' in sys.argv:
    o=load('o',2049); print('lines',len(o))
    im=paint(o,256,(0,0,SIDE),4096,[13,9,6.5,4.6,3.2,2.2,1.5,1.0],2)
    framed(im,'Floor 20, the metro platform','65,536 regions, each about 10 km across. The square in the middle is the close-up',500,SIDE*KM,
      [('into 4',COLOURS[0],13),('into 16',COLOURS[1],9),('into 64',COLOURS[2],7),('and on down to 10 km',COLOURS[6],4)],VIEW).save(D+'floor-20-whole.png',optimize=True)
if 'close' in sys.argv:
    c=load('c',1153); print('lines',len(c))
    im=paint(c,1024,VIEW,2400,[16,12,10,9,8,6.5,5.5,4.5,1.6,1.0],2)
    framed(im,'The middle of floor 20','About 16 × 16 regions of 10 km. The faint lines go on cutting each, down to 2.5 km',20,VIEW[2]*KM,
      [('into 4',COLOURS[0],16),('10 km',COLOURS[7],6),('2.5 km',COLOURS[9],2)]).save(D+'floor-20-middle.png',optimize=True)
