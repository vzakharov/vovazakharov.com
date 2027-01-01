# A window of floor 20 as a blank to draw over: faint walls, and the border between regions a little
# stronger. draw-rooms.py <rooms.ts's JSON> <out> [<pixels a room, 24>]
import json, sys
from PIL import Image, ImageDraw, ImageFont
w=json.load(open(sys.argv[1])); C=int(sys.argv[3]) if len(sys.argv)>3 else 24
WIDE,HIGH,E,S,R=w['wide'],w['high'],w['east'],w['south'],w['region']
F=lambda s,b='Medium': ImageFont.truetype(f'/usr/share/fonts/opentype/inter/Inter-{b}.otf',s)
M=48; FOOT=96
im=Image.new('RGB',(WIDE*C+2*M,HIGH*C+2*M+FOOT),'white'); d=ImageDraw.Draw(im)
WALL,BORDER=(206,209,212),(232,140,120)
TINT=[(255,255,255),(246,249,252)]
at=lambda x,y:(M+(x-1)*C,M+(y-1)*C)
for y in range(1,HIGH+1):
    for x in range(1,WIDE+1):
        i,j=map(int,R[y][x].split('/')); X,Y=at(x,y)
        if (i+j)%2: d.rectangle([X,Y,X+C,Y+C],fill=TINT[1])
def wall(a,b,kind,edge):   # along a grid line from a to b: shut whole, a door with its leaf's width open, a gap not at all
    colour,width=(BORDER,5) if edge else (WALL,2)
    if kind==0: d.line([a,b],fill=colour,width=width)
    elif kind==2:
        p=lambda t:(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t)
        d.line([a,p(.3)],fill=colour,width=width); d.line([p(.7),b],fill=colour,width=width)
ways=[]
for late in (False,True):   # the borders last, over the walls that end at them
    for y in range(HIGH+1):
        for x in range(WIDE+1):
            X,Y=at(x,y)
            if y>0:
                edge=x<WIDE and R[y][x]!=R[y][x+1]
                if edge==late: wall((X+C,Y),(X+C,Y+C),E[y][x],edge)
                if edge and late and E[y][x] and x>0: ways.append((X+C,Y+C/2))
            if x>0:
                edge=y<HIGH and R[y][x]!=R[y+1][x]
                if edge==late: wall((X,Y+C),(X+C,Y+C),S[y][x],edge)
                if edge and late and S[y][x] and y>0: ways.append((X+C/2,Y+C))
for x,y in ways: d.ellipse([x-C*.55,y-C*.55,x+C*.55,y+C*.55],outline=(226,90,60),width=4)
y=M+HIGH*C+62; km=20*C
d.line([(M,y),(M+km,y)],fill=(60,70,76),width=5)
for x in (M,M+km): d.line([(x,y-12),(x,y+12)],fill=(60,70,76),width=5)
d.text((M+km+20,y),'100 m, 20 rooms',font=F(34),fill=(60,70,76),anchor='lm')
x=M+WIDE*C
for name,mark in reversed([('border',lambda x:d.line([(x,y),(x+50,y)],fill=BORDER,width=6)),('a way through it',lambda x:d.ellipse([x+18,y-15,x+48,y+15],outline=(226,90,60),width=4)),('wall',lambda x:d.line([(x,y),(x+50,y)],fill=WALL,width=4)),('door',lambda x:(d.line([(x,y),(x+16,y)],fill=WALL,width=4),d.line([(x+36,y),(x+52,y)],fill=WALL,width=4)))]):
    x-=d.textlength(name,font=F(34)); d.text((x,y),name,font=F(34),fill=(60,70,76),anchor='lm'); x-=66; mark(x); x-=44
im.save(sys.argv[2],optimize=True); print(im.size,len(ways),'ways through the borders in view')
