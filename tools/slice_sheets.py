# Cuts 3x2 colouring sheets (sheets/sheet-1.png ...) into vector pictures: colour/pictures/<id>.svg
# Needs: potrace, opencv, numpy, scipy. Run: python3 tools/slice_sheets.py <sheets folder>
import sys,os,re,glob,subprocess,tempfile,json,numpy as np,cv2
from scipy import ndimage as nd
NAMES='''apple ball cat dog elephant fish|grapes hen icecream juice kite lion|mango nest orange parrot queen rabbit|sun tiger umbrella van whale xylophone|yoyo zebra snake eagle camel sunrise|tree ektara yam medicine banana cow|clock frog glasses ship basket cart|coconut dhol deer lock plate inkpot|paddy boat bird flower book bear|jata swan top lily bull car|raincloud myna shrimp moon sad star'''.split('|')
EN='apple ball cat dog elephant fish grapes hen icecream juice kite lion mango nest orange parrot queen rabbit sun tiger umbrella van whale xylophone yoyo zebra'.split()
BN='snake mango fish eagle camel sunrise tree star ektara elephant yam medicine banana rabbit cow clock frog glasses umbrella ship basket cat parrot cart coconut dhol deer lock plate inkpot paddy boat bird flower book bear fish jata swan top lily bull lion elephant car raincloud myna fish shrimp sad moon'.split()
NUM='sun ball apple car star fish flower icecream bird mango'.split(); BNUM='mango boat parrot kite lily banana umbrella fish star orange'.split()
assert len(BN)==51
src=sys.argv[1]; out='colour/pictures'; os.makedirs(out,exist_ok=True); P={}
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
    obj=nd.find_objects(lab); area=nd.sum(ink>90,lab,range(1,n+1)); cells=[[] for _ in range(6)]
    for i,o in enumerate(obj):
        if area[i]<25: continue
        cy=(o[0].start+o[0].stop)/2; cx=(o[1].start+o[1].stop)/2; cells[min(1,int(cy*2/H))*3+min(2,int(cx*3/W))].append(i+1)
    for nm,ids in zip(names.split(),cells):
        if not ids: print('EMPTY',nm); continue
        m=np.where(np.isin(lab,ids),ink,0).astype('uint8'); # keep soft edges
        near=nd.binary_dilation(np.isin(lab,ids),iterations=2); m=np.where(near,ink,0).astype('uint8')
        ys,xs=np.where(m>90); P[nm]=vec(m[ys.min():ys.max()+1,xs.min():xs.max()+1])
def wrap(w,h,b): return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w:.0f}" height="{h:.0f}" viewBox="0 0 {w:.0f} {h:.0f}">{b}</svg>'
made=[]
def put(id,s): open(f'{out}/{id}.svg','w').write(s); made.append(id)
for pre,L in(('az',EN),('bn',BN)):
    for i,nm in enumerate(L):
        if nm in P: put(f'{pre}-{i+1}',wrap(*P[nm]))
for pre,L in(('num',NUM),('bnum',BNUM)):
    for i,nm in enumerate(L):
        if nm not in P: continue
        n=i+1; w,h,b=P[nm]; c={1:1,2:2,3:3,4:2,5:3,6:3,7:4,8:4,9:3,10:4}[n]; r=-(-n//c); S=700 if n>1 else 1400; k=S/max(w,h); g=70; b2=''
        cw,ch=w*k+g,h*k+g
        for j in range(n):
            y=j//c; inrow=min(c,n-y*c); x=(j%c)+(c-inrow)/2; b2+=f'<g transform="translate({x*cw+g/2:.0f} {y*ch+g/2:.0f}) scale({k:.4f})">{b}</g>'
        put(f'{pre}-{n}',wrap(c*cw,r*ch,b2))
s=open('colour/glyphs.js').read(); s=re.sub(r'(// ids that have a picture)[^\n]*\nwindow.PICTURES=.*?;\n',lambda m:'// ids that have a picture file: colour/pictures/<id>.svg\nwindow.PICTURES='+json.dumps(made,separators=(',',':'))+';\n',s,flags=re.S); open('colour/glyphs.js','w').write(s)
print(len(P),'objects',len(made),'pages')
