# Cuts 3x2 colouring sheets (sheets/sheet-1.png ...) into vector pictures: colour/pictures/<id>.svg
# With a second folder of coloured sheets it also writes flat-colour samples: colour/pictures/c/<id>.svg
# Needs: potrace, opencv, numpy, scipy. Run: python3 tools/slice_sheets.py <sheets folder> [coloured folder]
import sys,os,re,glob,subprocess,tempfile,json,numpy as np,cv2
from scipy import ndimage as nd
NAMES='''apple ball cat dog elephant fish|grapes hen icecream juice kite lion|mango nest orange parrot queen rabbit|sun tiger umbrella van whale xylophone|yoyo zebra snake eagle camel sunrise|tree ektara yam medicine banana cow|clock frog glasses ship basket cart|coconut dhol deer lock plate inkpot|paddy boat bird flower book bear|jata swan top lily bull car|raincloud myna shrimp moon sad star'''.split('|')
EN='apple ball cat dog elephant fish grapes hen icecream juice kite lion mango nest orange parrot queen rabbit sun tiger umbrella van whale xylophone yoyo zebra'.split()
BN='snake mango fish eagle camel sunrise tree star ektara elephant yam medicine banana rabbit cow clock frog glasses umbrella ship basket cat parrot cart coconut dhol deer lock plate inkpot paddy boat bird flower book bear fish jata swan top lily bull lion elephant car raincloud myna fish shrimp sad moon'.split()
NUM='sun ball apple car star fish flower icecream bird mango'.split(); BNUM='mango boat parrot kite lily banana umbrella fish star orange'.split()
assert len(BN)==51
src=sys.argv[1]; csrc=sys.argv[2] if len(sys.argv)>2 else None; out='colour/pictures'; os.makedirs(out+'/c',exist_ok=True); P={}; C={}
PAL=['#e53935','#fb8c00','#fdd835','#9ccc65','#2e9e44','#00a99d','#4fc3f7','#1e6fe0','#7e3fbf','#f06292','#ffccbc','#8d5a3b','#9e9e9e','#222222']
rgb=lambda h:[int(h[i:i+2],16) for i in(1,3,5)]
lab8=lambda c:cv2.cvtColor(np.uint8([[c]]),cv2.COLOR_RGB2LAB)[0,0].astype(float)
PL=[lab8(rgb(h)) for h in PAL]
def snap(c):
    if min(c)>228: return None
    l=lab8([int(v) for v in c]); w=np.array([.6,1.2,1.2]); return PAL[int(np.argmin([np.sum(((l-q)*w)**2) for q in PL]))]
def cells_of(ink,thr):
    lab,n=nd.label(ink>thr,np.ones((3,3))); H,W=ink.shape; ar=nd.sum(ink>thr,lab,range(1,n+1)); c=[[] for _ in range(6)]
    for i,o in enumerate(nd.find_objects(lab)):
        if ar[i]<25: continue
        c[min(1,int((o[0].start+o[0].stop)/H))*3+min(2,int((o[1].start+o[1].stop)*1.5/W))].append(i+1)
    return lab,c
def colourise(m,crop): # m: line mask of one object, crop: coloured picture of it, same size
    k=np.pad(m,8); L,n=nd.label(k<=110); bg=L[0,0]; q=cv2.copyMakeBorder(crop,8,8,8,8,cv2.BORDER_CONSTANT,value=(255,255,255)); by={}
    for a in range(1,n+1):
        z=L==a
        if a==bg or z.sum()<30: continue
        e=nd.binary_erosion(z,iterations=3); e=e if e.sum()>15 else z; c=snap(np.median(q[e],axis=0)[::-1])
        if c: by.setdefault(c,np.zeros_like(z)); by[c]|=z
    t=''
    for c,z in by.items():
        z=nd.binary_dilation(z,iterations=3)[8:-8,8:-8]; t+=vec((z*255).astype('uint8'))[2].replace('#111',c)
    return t
def vec(m):
    m=cv2.copyMakeBorder(m,8,8,8,8,cv2.BORDER_CONSTANT,value=0)
    m=cv2.resize(m,None,fx=3,fy=3,interpolation=cv2.INTER_CUBIC); m=cv2.GaussianBlur(m,(0,0),1.6)>127
    with tempfile.TemporaryDirectory() as t:
        cv2.imwrite(t+'/a.pbm',np.where(m,0,255).astype('uint8')); subprocess.run(['potrace','-s','-t','40','-O','0.6','-a','1.2',t+'/a.pbm','-o',t+'/a.svg'],check=True); s=open(t+'/a.svg').read()
    h,w=m.shape; tr=re.search(r'<g transform="([^"]+)"',s).group(1); d=' '.join(re.findall(r'<path d="([^"]+)"',s,re.S)).replace('\n',' ')
    return w,h,f'<path transform="{tr}" d="{d}" fill="#111"/>'
for si,names in enumerate(NAMES):
    f=f'{src}/sheet-{si+1}.png'
    if not os.path.exists(f): print('missing',f); continue
    g=cv2.imread(f,0); ink=255-g; lab,n=nd.label(ink>90,np.ones((3,3))); H,W=g.shape
    cc=None; cf=f'{csrc}/sheet-{si+1}.png'
    if csrc and os.path.exists(cf): ci=cv2.imread(cf); cl,cc=cells_of(255-ci.min(axis=2),40)
    obj=nd.find_objects(lab); area=nd.sum(ink>90,lab,range(1,n+1)); cells=[[] for _ in range(6)]
    for i,o in enumerate(obj):
        if area[i]<25: continue
        cy=(o[0].start+o[0].stop)/2; cx=(o[1].start+o[1].stop)/2; cells[min(1,int(cy*2/H))*3+min(2,int(cx*3/W))].append(i+1)
    for nm,ids in zip(names.split(),cells):
        if not ids: print('EMPTY',nm); continue
        m=np.where(np.isin(lab,ids),ink,0).astype('uint8'); 
        near=nd.binary_dilation(np.isin(lab,ids),iterations=2); m=np.where(near,ink,0).astype('uint8')
        ys,xs=np.where(m>90); m=m[ys.min():ys.max()+1,xs.min():xs.max()+1]; P[nm]=vec(m)
        if csrc and cc:
            j=names.split().index(nm); z=np.isin(cl,cc[j])
            if z.any():
                yy,xx=np.where(z); C[nm]=colourise(m,cv2.resize(ci[yy.min():yy.max()+1,xx.min():xx.max()+1],(m.shape[1],m.shape[0]),interpolation=cv2.INTER_AREA))
def wrap(w,h,b): return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w:.0f}" height="{h:.0f}" viewBox="0 0 {w:.0f} {h:.0f}">{b}</svg>'
made=[]
def put(id,s,c=None):
    open(f'{out}/{id}.svg','w').write(s); made.append(id)
    if c: open(f'{out}/c/{id}.svg','w').write(c)
for pre,L in(('az',EN),('bn',BN)):
    for i,nm in enumerate(L):
        if nm in P: put(f'{pre}-{i+1}',wrap(*P[nm]),nm in C and wrap(P[nm][0],P[nm][1],C[nm]+P[nm][2]))
for pre,L in(('num',NUM),('bnum',BNUM)):
    for i,nm in enumerate(L):
        if nm not in P: continue
        n=i+1; w,h,b=P[nm]; c={1:1,2:2,3:3,4:2,5:3,6:3,7:4,8:4,9:3,10:4}[n]; r=-(-n//c); S=700 if n>1 else 1400; k=S/max(w,h); g=70; b2=u=''
        cw,ch=w*k+g,h*k+g
        for j in range(n):
            y=j//c; inrow=min(c,n-y*c); x=(j%c)+(c-inrow)/2; b2+=f'<g transform="translate({x*cw+g/2:.0f} {y*ch+g/2:.0f}) scale({k:.4f})">{b}</g>'; u+=f'<use href="#a" transform="translate({x*cw+g/2:.0f} {y*ch+g/2:.0f}) scale({k:.4f})"/>'
        put(f'{pre}-{n}',wrap(c*cw,r*ch,b2),nm in C and wrap(c*cw,r*ch,f'<defs><g id="a">{C[nm]}{b}</g></defs>{u}'))
s=open('colour/glyphs.js').read(); s=re.sub(r'(// ids that have a picture)[^\n]*\nwindow.PICTURES=.*?;\n',lambda m:'// ids that have a picture file: colour/pictures/<id>.svg\nwindow.PICTURES='+json.dumps(made,separators=(',',':'))+';\n',s,flags=re.S); open('colour/glyphs.js','w').write(s)
print(len(P),'objects',len(made),'pages')
