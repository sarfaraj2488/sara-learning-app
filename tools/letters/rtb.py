# strokes by rough waypoints: each point snaps to the letter's centre line, the way between them follows the line
import numpy as np,heapq
from PIL import Image as _I,ImageDraw as _D,ImageFont as _F
from fontTools.ttLib import TTFont as _T
def _ttf(w):
    p=f'/tmp/baloo-{w}.ttf'; f=_T(f'/home/claude/work/node_modules/@fontsource/baloo-da-2/files/baloo-da-2-bengali-{w}-normal.woff2'); f.flavor=None; f.save(p); return p
def glyph(ch,w=500):
    im=_I.new('L',(1500,1100)); _D.Draw(im).text((160,120),ch,font=_F.truetype(_ttf(w),620),fill=255); a=np.array(im)>127; ys,xs=np.where(a); return a[ys.min()-14:ys.max()+15,xs.min()-14:xs.max()+15]
from skimage.morphology import skeletonize
from scipy.ndimage import gaussian_filter1d
C={}
def sk(ch):
    if ch not in C: a=glyph(ch); C[ch]=(a,skeletonize(a))
    return C[ch]
def route(s,p,q):
    H,W=s.shape; D={p:0};B={};h=[(0,p)]
    while h:
        d,u=heapq.heappop(h)
        if u==q: break
        if d>D[u]: continue
        for dy in(-1,0,1):
            for dx in(-1,0,1):
                v=(u[0]+dy,u[1]+dx)
                if (dy or dx) and 0<=v[0]<H and 0<=v[1]<W and s[v]:
                    n=d+(1.414 if dy and dx else 1)
                    if n<D.get(v,1e9): D[v]=n;B[v]=u;heapq.heappush(h,(n,v))
    if q not in D: raise Exception(f'no way {p}->{q}')
    o=[q]
    while o[-1]!=p:o.append(B[o[-1]])
    return o[::-1]
def stroke(ch,W):
    a,s=sk(ch); P=np.argwhere(s); sn=[tuple(int(v) for v in P[((P-(y,x))**2).sum(1).argmin()]) for x,y in W]
    o=[sn[0]]
    for i,(p,q) in enumerate(zip(sn,sn[1:])): o+=route(s,p,q)[1:]
    return np.array([(x,y) for y,x in o],float),max(((np.array(z)-(w[1],w[0]))**2).sum()**.5 for z,w in zip(sn,W))
if __name__=='__main__':
    import sys
    from PIL import Image,ImageDraw,ImageFont
    f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',15); T=[]
    for ch in sys.argv[2].split():
        a,s=sk(ch);H,W=a.shape;im=np.full((H,W,3),255,np.uint8);im[a]=(205,218,235)
        for y,x in np.argwhere(s): im[max(0,y-1):y+2,max(0,x-1):x+2]=(220,30,30)
        I=Image.fromarray(im);d=ImageDraw.Draw(I)
        for x in range(0,W,50): d.line([(x,0),(x,H)],fill=(170,170,170) if x%100 else (90,90,90)); d.text((x+2,0),str(x) if x%100==0 else '',fill=(0,0,200),font=f)
        for y in range(0,H,50): d.line([(0,y),(W,y)],fill=(170,170,170) if y%100 else (90,90,90)); d.text((1,y),str(y) if y%100==0 else '',fill=(0,0,200),font=f)
        T.append(I)
    n=int(sys.argv[3]);R=[T[i:i+n] for i in range(0,len(T),n)];O=Image.new('RGB',(max(sum(i.width+24 for i in r) for r in R),sum(max(i.height for i in r)+24 for r in R)),'white');y=0
    for r in R:
        x=0
        for i in r:O.paste(i,(x,y));x+=i.width+24
        y+=max(i.height for i in r)+24
    O.save(sys.argv[1]);print(O.size)
