# Smooth tracks laid through a window's real rooms: which rooms they take, which they leave with no way out.
#   draw-track-rooms.py <rooms.ts's JSON> <out> <close-up's out> touch|cross [<turn, 16> [<a service passage's out>]]
# Either way a track follows its border, eased over 8 rooms, and each opening the borders had becomes a service
# passage across it. `touch`: at a corner each of two lines turns away from the other, the turn eased over `turn`
# rooms, with a hall between them. `cross`: every line goes straight on, and where two meet is one station.
# The window is the blank's, rooms (264450, 261278), 160 x 112; the borders are read from tmp/regions/w2-<axis>.bin,
# which findings.md tells how to trace.
import json, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from tracks import FINE, ease, radii
w=json.load(open(sys.argv[1])); CROSS=sys.argv[4]=='cross'; SIGMA=8; TURN=float(sys.argv[5]) if len(sys.argv)>5 else 16
WIDE,HIGH,E,S,R=w['wide'],w['high'],w['east'],w['south'],w['region']; C=48
# Corners by 128-room borders. At both corners each line turns the way that bends it least.
WEST,EAST=(2066,2038),(2067,2038)
TUNNEL,DEEP,LONG,HALL=.9,1.9,7,.7   # rooms: half a tunnel for two tracks, that and a platform, half a platform's length, half a hall's width
tracks=[]; zero=np.array([w['x0']-1,w['y0']-1])   # in the window's own rooms, 1 the first
V0,H0,AT_Y,AT_X=2064,2035,260224,264064   # the first line of each kind, and the first place along them
upright,level=[np.fromfile(f'tmp/regions/w2-{a}.bin').reshape(-1,n,2)-zero for a,n in ((0,1153),(1,897))]
def leg(a,b):   # the border from one corner to another, its last point left to the next leg
    (i,j),(k,l)=a,b
    return upright[i-V0][j*128-AT_Y:l*128-AT_Y] if i==k else level[j-H0][i*128-AT_X:k*128-AT_X]
NORTH,SOUTH,EDGE_W,EDGE_E=2034,2042,2063,2069
GREEN,BLUE,RED=(0,148,84),(0,114,188),(214,39,40)
if CROSS: PATHS=[(GREEN,[(2066,NORTH),WEST,(2066,SOUTH)]),(BLUE,[(2067,NORTH),EAST,(2067,SOUTH)]),(RED,[(EDGE_W,2038),WEST,EAST,(EDGE_E,2038)])]
else: PATHS=[(BLUE,[(2067,NORTH),EAST,(EDGE_E,2038)]),(RED,[(2066,NORTH),WEST,EAST,(2067,SOUTH)]),(GREEN,[(EDGE_W,2038),WEST,(2066,SOUTH)])]
for colour,path in PATHS:
    legs=[leg(a,b) for a,b in zip(path,path[1:])]; p=np.concatenate(legs); q,along=ease(p,SIGMA); corners={}
    wide=ease(p,TURN)[0]; t=np.arange(len(q))*FINE; much=np.zeros(len(q)); n=0
    for c,l in zip(path[1:-1],legs):
        n+=len(l); corners[c]=int(round(along[n]/FINE)); much=np.maximum(much,np.exp(-((t-along[n])/(2*TURN))**2))
    if not CROSS: q=q+(wide-q)*much[:,None]
    tracks.append((colour,q,corners))
taken=np.zeros((HIGH+2,WIDE+2),bool)
def take(points,r):   # every room a disc about any of the points touches
    for px,py in points:
        for y in range(max(0,int(py-r)),min(HIGH+1,int(py+r))+1):
            for x in range(max(0,int(px-r)),min(WIDE+1,int(px+r))+1):
                if max(x-px,0,px-x-1)**2+max(y-py,0,py-y-1)**2<r*r: taken[y,x]=True
def beside(q,a,b,off):
    d=np.gradient(q,axis=0); d/=np.hypot(*d.T)[:,None]
    return (q+off*np.stack([-d[:,1],d[:,0]],1))[a:b]
stations=[]
for c in (WEST,EAST):
    two=[(q,at[c]) for _,q,at in tracks if c in at]
    (p,i),(q,j)=two; near=np.hypot(*(p[max(0,i-60):i+60,None]-q[None,max(0,j-60):j+60]).transpose(2,0,1))
    a,b=np.unravel_index(near.argmin(),near.shape); a+=max(0,i-60); b+=max(0,j-60)
    hall=p[a]+(q[b]-p[a])*np.linspace(0,1,80)[:,None]
    stations.append((hall,[(p,a),(q,b)]))
    for t,m in ((p,a),(q,b)): take(t[m-2*LONG:m+2*LONG+1],DEEP)
    take(hall,HALL)
for _,q,_ in tracks: take(q,TUNNEL)
def reached(blocked):   # from the window's rim, through whatever is open
    seen=np.zeros_like(blocked); stack=[(x,y) for y in range(1,HIGH+1) for x in range(1,WIDE+1) if (x in (1,WIDE) or y in (1,HIGH)) and not blocked[y,x]]
    for x,y in stack: seen[y,x]=True
    while stack:
        x,y=stack.pop()
        for nx,ny,way in ((x+1,y,E[y][x]),(x-1,y,E[y][x-1]),(x,y+1,S[y][x]),(x,y-1,S[y-1][x])):
            if way and 1<=nx<=WIDE and 1<=ny<=HIGH and not blocked[ny,nx] and not seen[ny,nx]: seen[ny,nx]=True; stack.append((nx,ny))
    return seen
lost=reached(np.zeros_like(taken))&~reached(taken)&~taken
im=Image.new('RGB',(WIDE*C,HIGH*C),'white'); d=ImageDraw.Draw(im); px=lambda q:[((x-1)*C,(y-1)*C) for x,y in q]
WALL,BORDER,ROCK,LOST,PLATFORM,DARK,SERVICE=(196,200,204),(232,160,142),(205,201,194),(255,214,150),(255,243,205),(58,66,74),(150,90,175)
def rooms(d,taken,lost):   # the maze with those rooms out of it; how many ways through a border went with them
    for y in range(1,HIGH+1):
        for x in range(1,WIDE+1):
            i,j=map(int,R[y][x].split('/')); X,Y=(x-1)*C,(y-1)*C
            d.rectangle([X,Y,X+C,Y+C],fill=ROCK if taken[y,x] else LOST if lost[y,x] else (246,249,252) if (i+j)%2 else (255,255,255))
    gone=0
    for y in range(1,HIGH+1):
        for x in range(1,WIDE+1):
            for way,nx,ny,a,b in ((E[y][x],x+1,y,(x*C,(y-1)*C),(x*C,y*C)),(S[y][x],x,y+1,((x-1)*C,y*C),(x*C,y*C))):
                if nx>WIDE or ny>HIGH: continue
                edge=R[y][x]!=R[ny][nx]; n=taken[y,x]+0+taken[ny,nx]
                gone+=bool(edge and way and n)
                if n==2: continue
                kind=0 if n==1 else way   # what opened onto a room now gone is walled up
                colour,width=((150,146,138),5) if n==1 else (BORDER,7) if edge else (WALL,3)
                at=lambda t:(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t)
                if kind==0: d.line([a,b],fill=colour,width=width)
                elif kind==2: d.line([a,at(.3)],fill=colour,width=width); d.line([at(.7),b],fill=colour,width=width)
    return gone
gone=rooms(d,taken,lost)
def strip(q,half,fill): d.line(px(q),fill=fill,width=round(2*half*C),joint='curve')
def body(region):   # the region's largest piece in view, rather than a sliver a track has cut off it
    left={(x,y) for y in range(1,HIGH+1) for x in range(1,WIDE+1) if R[y][x]==region and not taken[y,x] and not lost[y,x]}; pieces=[]
    while left:
        stack=[left.pop()]; piece=set(stack)
        while stack:
            x,y=stack.pop()
            for n in ((x+1,y),(x-1,y),(x,y+1),(x,y-1)):
                if n in left: left.remove(n); piece.add(n); stack.append(n)
        pieces.append(piece)
    pieces.sort(key=len); print('region',region,'in view, rooms by piece:',[len(p) for p in pieces[::-1]]); return pieces[-1]
bodies={r:body(r) for r in sorted({r for row in R for r in row}) if any(R[y][x]==r for y in range(1,HIGH+1) for x in range(1,WIDE+1))}
doors=[]; passages=[]; openings=[]
rails=np.concatenate([q for _,q,_ in tracks])
for y in range(1,HIGH):
    for x in range(1,WIDE):
        for way,nx,ny in ((E[y][x],x+1,y),(S[y][x],x,y+1)):
            if not way or R[y][x]==R[ny][nx]: continue
            at=np.array([(x+nx+1)/2,(y+ny+1)/2]); m=rails[np.hypot(*(rails-at).T).argmin()]; ends=[]
            for r in (R[y][x],R[ny][nx]): ends.append(min(((a+.5-m[0])**2+(b+.5-m[1])**2,a+.5,b+.5) for a,b in bodies[r])[1:])
            strip(np.array([ends[0],m,ends[1]]),.28,SERVICE); passages+=ends; openings.append((at,m,ends))
            print('service passage at',at,'of',[round(float(np.hypot(*(m-e)))*5) for e in ends],'m to the track;','opening',round(float(np.hypot(*(m-at)))*5),'m from it')
for hall,sides in stations:
    floors=[hall[8:-8]]
    for q,m in sides:
        for off in (-1.4,1.4): floors.append(beside(q,m-2*LONG,m+2*LONG+1,off)); strip(floors[-1],.5,PLATFORM)
    strip(hall,HALL,PLATFORM); ground=np.concatenate(floors); cx,cy=hall[len(hall)//2]
    near={R[y][x] for y in range(max(1,int(cy)-9),min(HIGH,int(cy)+9)) for x in range(max(1,int(cx)-9),min(WIDE,int(cx)+9))}
    # One door into each of the four regions about the corner: its nearest room still of the maze.
    for region in sorted(near):
        gap,x,y,n=min((float((g:=np.hypot(*(ground-[x+.5,y+.5]).T)).min()),x,y,int(g.argmin())) for x,y in bodies[region])
        strip(np.array([ground[n],(x+.5,y+.5)]),.28,PLATFORM); doors.append((x+.5,y+.5)); print('door into',region,round(gap*5),'m from a platform or the hall')
for colour,q,_ in tracks:
    strip(q,TUNNEL,DARK)
    for off in (-.62,-.22,.22,.62): d.line(px(beside(q,0,len(q),off)),fill=(190,196,202),width=4,joint='curve')
    strip(q,.07,colour)
for dots,fill in ((doors,(0,148,84)),(passages,SERVICE)):
    for x,y in dots: r=.34*C; X,Y=px([(x,y)])[0]; d.ellipse([X-r,Y-r,X+r,Y+r],fill=fill,outline='white',width=4)
F=lambda s: ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Medium.otf',s)
def framed(view,out,room):   # a picture of the window, or a part of it, with its key
    M,FOOT=48,100; o=Image.new('RGB',(view.width+2*M,view.height+2*M+FOOT),'white'); o.paste(view,(M,M)); k=ImageDraw.Draw(o)
    y=M+view.height+62; secs=60 if room<30 else 30; bar=round(secs*.28*room)   # by walking time, as the game's own map
    k.line([(M,y),(M+bar,y)],fill=DARK,width=5); k.text((M+bar+18,y),'a minute’s walk' if secs==60 else 'half a minute’s walk',font=F(32),fill=DARK,anchor='lm')
    x=M+view.width
    for name,c in reversed([('platform, hall',PLATFORM),('way in',(0,148,84)),('service passage',SERVICE),('rooms the track takes',ROCK),('rooms left with no way out',LOST)]):
        x-=k.textlength(name,font=F(32)); k.text((x,y),name,font=F(32),fill=DARK,anchor='lm'); x-=46; k.rectangle([x,y-16,x+32,y+16],fill=c,outline=(150,150,150),width=2); x-=34
    o.save(out,quality=88,method=6); print(out,o.size)
framed(im.resize((WIDE*C//2,HIGH*C//2),Image.LANCZOS),sys.argv[2],C/2)
cx,cy=stations[1][0][len(stations[1][0])//2]; a,b=int(np.clip(cx-30,0,WIDE-60)),int(np.clip(cy-21,0,HIGH-42))
framed(im.crop((a*C,b*C,(a+60)*C,(b+42)*C)),sys.argv[3],C)
inside=taken[1:HIGH+1,1:WIDE+1]
print('rooms taken',inside.sum(),'of',WIDE*HIGH,'; left with no way out',lost.sum(),'; ways through a border taken',gone,
    '; halls, m',[round(float(np.hypot(*(h[-1]-h[0])))*5) for h,_ in stations],'; tightest bend in view, m',
    [round(float(radii(q)[(q>1).all(1)&(q[:,0]<WIDE)&(q[:,1]<HIGH)].min())) for _,q,_ in tracks])

if len(sys.argv)>6:   # the first service passage: the border's opening as it is, and with the track laid over it
    none=np.zeros_like(taken); was=Image.new('RGB',im.size,'white'); rooms(ImageDraw.Draw(was),none,none)
    at,m,ends=openings[0]; N,K=13,90; a,b=int(at[0]-N/2),int(at[1]-N/2)
    a,b=int(np.clip(a,1,WIDE-N+1)),int(np.clip(b,1,HIGH-N+1)); M,T=60,120
    spot=lambda q:((q[0]-a)*K,(q[1]-b)*K)
    def panel(of):
        v=of.crop(((a-1)*C,(b-1)*C,(a-1+N)*C,(b-1+N)*C)).resize((N*K,N*K),Image.LANCZOS); return v,ImageDraw.Draw(v)
    (one,k1),(two,k2)=panel(was),panel(im)
    X,Y=spot(at); r=.62*K; k1.ellipse([X-r,Y-r,X+r,Y+r],outline=SERVICE,width=9)
    for u,v in zip((ends[0],m),(m,ends[1])):   # the way across, in dashes over the rails
        u,v=np.array(u),np.array(v); far=float(np.hypot(*(v-u))); steps=np.arange(0,far,.3)
        for t in steps: k2.line([spot(u+(v-u)*t/far),spot(u+(v-u)*min(t+.17,far)/far)],fill=(205,150,230),width=13)
    for e in ends: X,Y=spot(e); r=.2*K; k2.ellipse([X-r,Y-r,X+r,Y+r],fill=SERVICE,outline='white',width=5)
    o=Image.new('RGB',(2*N*K+3*M,N*K+T+110),'white'); k=ImageDraw.Draw(o)
    for n,(v,name) in enumerate(((one,'Today: a way through the border'),(two,'With the track: a service passage'))):
        x=M+n*(N*K+M); o.paste(v,(x,T)); k.rectangle([x-2,T-2,x+N*K+1,T+N*K+1],outline=DARK,width=3); k.text((x,T-52),name,font=F(44),fill=DARK,anchor='lm')
    y=T+N*K+56; bar=round(10*.28*K); k.line([(M,y),(M+bar,y)],fill=DARK,width=6); k.text((M+bar+20,y),'10 seconds’ walk',font=F(36),fill=DARK,anchor='lm')
    o.save(sys.argv[6],quality=88,method=6)
    for at,m,ends in openings: print('passage: door to door, rooms',round(sum(float(np.hypot(*(np.array(e)-m))) for e in ends),1),'; its two doors open from',ends)
