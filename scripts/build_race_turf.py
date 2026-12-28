#!/usr/bin/env python3
"""Race – Rasen von oben (Farbe und Normalen, kachelbar): zeichnet 60000 Halme von dunkel nach hell.

    python3 scripts/build_race_turf.py <Zielordner>     → turf.webp, turf_n.webp (race/assets/)
"""
import math, random, sys
from PIL import Image, ImageDraw
random.seed(5); S=2048
col=Image.new('RGB',(S,S),(26,31,12)); nrm=Image.new('RGB',(S,S),(128,128,255)); dc=ImageDraw.Draw(col); dn=ImageDraw.Draw(nrm)
# Erde und welkes Gras zuunterst, dann Halme von dunkel nach hell
N=60000
for k in range(N):
    t=k/N; x=random.random()*S; y=random.random()*S; a=random.random()*6.283; L=random.uniform(26,75)*(1.1-.25*t); w=random.uniform(2.2,5)
    dry=random.random()<(.30 if t<.35 else .10); b=(.28+.72*t)*random.uniform(.8,1.15)
    c=(150,132,70) if dry else random.choice([(92,118,38),(78,108,34),(108,128,46),(66,96,34),(120,132,58)])
    bend=random.uniform(-.5,.5); pts=[]; X,Y,A=x,y,a
    for s in range(5): pts.append((X,Y,w*(1-s/4.6))); X+=math.cos(A)*L/4; Y+=math.sin(A)*L/4; A+=bend/4
    for s in range(4):
        (x0,y0,w0),(x1,y1,w1)=pts[s],pts[s+1]; g=b*(.62+.13*s); cc=tuple(int(min(255,v*g)) for v in c)
        nx,ny=-(y1-y0),(x1-x0); l=math.hypot(nx,ny) or 1; nx/=l; ny/=l; q=random.uniform(-.15,.15)
        P=[(x0+nx*w0/2,y0+ny*w0/2),(x1+nx*w1/2,y1+ny*w1/2),(x1-nx*w1/2,y1-ny*w1/2),(x0-nx*w0/2,y0-ny*w0/2)]
        ex=-math.cos(a)*.35+nx*(.45 if k%2 else -.45); ey=-math.sin(a)*.35+ny*(.45 if k%2 else -.45); nc=(int(128+ex*127),int(128-ey*127),225)
        for ox in (-S,0,S):
            if not -120<x0+ox<S+120: continue
            for oy in (-S,0,S):
                if not -120<y0+oy<S+120: continue
                Q=[(px+ox,py+oy) for px,py in P]; dc.polygon(Q,fill=cc); dn.polygon(Q,fill=nc)
for im,n,q in((col,'turf',80),(nrm,'turf_n',76)): im.resize((1024,1024),Image.LANCZOS).save(sys.argv[1]+'/'+n+'.webp',quality=q,method=6)
