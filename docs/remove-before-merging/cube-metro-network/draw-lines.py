# Railways along floor 20's borders, regions of 128 rooms: every border beside lines.ts's town network,
# and that network again with the bending undone. Reads tmp/regions/m-*.bin and tmp/regions/lines.json
# (`lines.ts 126 130`).
import glob, json, zlib
import numpy as np
from PIL import Image, ImageDraw, ImageFont
ROOMS,TRACED,STEP,A0,PER,TOWN=128,64,16,256000,769,16
W=8192; X0=2**18-W//2; S=1900; SS=2; k=S*SS/W
INK=(34,44,50); GREY=(92,104,110)
F=lambda s,w='Regular': ImageFont.truetype(f'/usr/share/fonts/opentype/inter/Inter-{w}.otf',s)
L={0:{},1:{}}
for ax in (0,1):
    for f in glob.glob(f'tmp/regions/m-{ax}-*.bin'):
        l0=int(f.rsplit('-',1)[1][:-4])
        for i,c in enumerate(np.fromfile(f).reshape(-1,PER,2)):
            if (l0+i)%2==0: L[ax][(l0+i)//2]=(c-X0)*k
COLOURS=[(214,39,40),(0,114,188),(0,148,84),(242,140,0),(128,62,152),(0,166,200),(140,90,50),(226,90,160),(112,160,30),(90,100,115)]
colour=lambda name: COLOURS[zlib.crc32(name.encode())%len(COLOURS)]
idx=lambda l: min(max((l*ROOMS-A0)//STEP,0),PER-1)
def bent(path):
    out=[]
    for (a,b),(c,e) in zip(path,path[1:]):
        if (a,b)==(c,e): continue
        ax,line,p,q=(1,b,a,c) if b==e else (0,a,b,e)
        run=L[ax][line][idx(min(p,q)):idx(max(p,q))+1]
        out.append(run if p<q else run[::-1])
    return np.concatenate(out)
straight=lambda path: (np.array(path,float)*ROOMS-X0)*k
def crossings(path):
    out=[tuple(path[0])]
    for (a,b),(c,e) in zip(path,path[1:]):
        for n in range(1,max(abs(c-a),abs(e-b))+1): out.append((a+np.sign(c-a)*n,b+np.sign(e-b)*n))
    return out
spot=lambda c: L[0][c[0]][idx(c[1])]
plain=lambda c: straight([c])[0]
def panel(lines,where,at,width,under,dots=True):
    im=Image.new('RGB',(S*SS,S*SS),(250,249,245)); d=ImageDraw.Draw(im)
    if under:
        for ax in (0,1):
            for l,p in L[ax].items(): d.line([tuple(q) for q in p],fill=(222,222,216),width=SS*(3 if l%TOWN==0 else 1))
    used={}
    for n,(name,path) in enumerate(lines):
        p=[tuple(q) for q in where(path)]
        d.line(p,fill='white',width=round((width+3)*SS),joint='curve'); d.line(p,fill=colour(name),width=round(width*SS),joint='curve')
        for c in crossings(path): used.setdefault(c,set()).add(name)
    if dots:
        for c,names in used.items():
            x,y=at(c); r=(11 if len(names)>1 else 4.5)*SS
            if len(names)==1 and (c[0]+c[1])%2: continue
            d.ellipse([x-r,y-r,x+r,y+r],fill='white',outline=INK if len(names)>1 else colour(next(iter(names))),width=round((3.5 if len(names)>1 else 2)*SS))
    return im.resize((S,S),Image.LANCZOS)
towns=[(l['name'],[tuple(c) for c in l['path']]) for l in json.load(open('tmp/regions/lines.json'))]
lo,hi=2001,2095
every=[(f'{ax} {l}',[(l,lo),(l,hi)] if ax==0 else [(lo,l),(hi,l)]) for l in range(lo,hi+1) for ax in (0,1)]
def framed(panels,title,name):
    M,T,H,B=70,150,110,130; n=len(panels)
    out=Image.new('RGB',(n*S+(n+1)*M,T+H+S+B),'white'); o=ImageDraw.Draw(out)
    o.text((M,46),title,font=F(70,'Bold'),fill=INK)
    for i,(im,head,sub) in enumerate(panels):
        x=M+i*(S+M); y=T+H; out.paste(im,(x,y)); o.rectangle([x-2,y-2,x+S+1,y+S+1],outline=INK,width=3)
        o.text((x,T+14),head,font=F(46,'SemiBold'),fill=INK); o.text((x+o.textlength(head,font=F(46,'SemiBold'))+22,T+20),sub,font=F(38),fill=GREY)
    px=5/40.96*S; y=T+H+S+62
    o.line([(M,y),(M+px,y)],fill=INK,width=6); o.text((M+px+20,y),'5 km',font=F(36,'Medium'),fill=INK,anchor='lm')
    out.save(f'tmp/regions/{name}.webp',quality=85,method=6); print(name,out.size)
framed([(panel(every,bent,spot,4,False,False),'Every border','a stop at every crossing would make 4,096 here'),
        (panel(towns,bent,spot,8,True),'Some borders','a town every 10 km, its lines rolled')],'Railways along the borders, the middle 41 km of floor 20','floor-20-railways')
framed([(panel(towns,straight,plain,9,False),'The same lines, straightened','as a map on a station wall would show them')],'The metro schema','floor-20-schema')
inside=[b for l in towns for b in zip(crossings(l[1]),crossings(l[1])[1:])]
edges={tuple(sorted(b)) for b in inside}; n=len({(c[0]//TOWN,c[1]//TOWN) for e in edges for c in e[:1]})
print('railed borders a town',len(edges)/n,'of',2*TOWN*TOWN,'; interchanges a town',sum(len({m for m,p in towns if c in set(crossings(p))})>1 for c in {c for e in edges for c in e})/n)
