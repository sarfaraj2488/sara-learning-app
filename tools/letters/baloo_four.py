# অ আ ই ঈ take their shape from Baloo Da 2 (OFL) everywhere in the app; the writing order is Kamal's own.
# Run: python3 tools/letters/baloo_four.py <node_modules>   -> letters.json, colour/glyphs.js, assets/fonts/baloo-four.woff2
import sys,os,json,re,pathops,numpy as np # pip install skia-pathops
from fontTools.ttLib import TTFont
from fontTools.subset import Subsetter,Options
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.boundsPen import BoundsPen
from scipy.ndimage import gaussian_filter1d
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(os.path.dirname(HERE)); NM=sys.argv[1]; sys.path.insert(0,HERE)
from rtb import stroke
from letter_strokes import smooth
font=lambda w:TTFont(f'{NM}/@fontsource/baloo-da-2/files/baloo-da-2-bengali-{w}-normal.woff2')
def outline(ch,w,k,at): # svg path of the glyph; at(x,y) places a font point
    f=font(w); gs=f.getGlyphSet(); g=gs[f.getBestCmap()[ord(ch)]]; raw=DecomposingRecordingPen(gs); g.draw(raw); sh=pathops.Path(); raw.replay(sh.getPen()); sh.simplify(fix_winding=True,keep_starting_points=False); pen=DecomposingRecordingPen(gs); sh.draw(pen); b=BoundsPen(gs); g.draw(b); d=''; z=lambda p:'%g %g'%tuple(round(v,1) for v in at(p,b.bounds,k))
    for o,A in pen.value:
        if o=='moveTo': d+='M'+z(A[0])
        elif o=='lineTo': d+='L'+z(A[0])
        elif o=='curveTo': d+='C'+' '.join(z(p) for p in A)
        elif o=='qCurveTo':
            for i in range(len(A)-1):
                e=A[i+1] if i==len(A)-2 else ((A[i][0]+A[i+1][0])/2,(A[i][1]+A[i+1][1])/2); d+='Q'+z(A[i])+' '+z(e)
        else: d+='Z'
    return d,b.bounds,f['head'].unitsPerEm
L=lambda *p:('L',p)
S={'bn-1':('অ',[[L((34,36),(610,36))],[[(245,191),(226,150),(300,80),(386,180),(366,275),(250,311),(84,135)]],[[(366,275),(480,350)],L((480,352),(520,374),(520,38),(610,36))]]),
'bn-2':('আ',[[L((34,36),(776,36))],[[(245,191),(226,150),(300,80),(386,180),(366,275),(250,311),(84,135)]],[[(366,275),(480,350)],L((480,352),(519,374),(519,38),(630,37)),[(630,37),(665,45),(686,68),(686,380)],L((686,380),(686,75)),[(686,68),(710,42),(776,38)]]]),
'bn-3':('ই',[[L((36,213),(362,213))],[[(118,358),(110,330),(195,257),(290,350),(145,461)],L((145,461),(84,463),(150,498),(312,575))],[[(293,211),(295,150),(110,104),(78,38)]]]),
'bn-4':('ঈ',[[L((34,213),(444,213))],[[(112,366),(92,330),(170,257),(251,340),(251,403),(125,473),(88,458)],[(88,458),(125,473),(230,425),(293,392)],L((293,392),(380,348)),[(380,350),(356,520),(385,588)]],[[(369,211),(371,150),(110,100),(85,38)]]])}
def piece(ch,p):
    if p[0]=='L':
        o=[]
        for a,b in zip(p[1],p[1][1:]): n=max(2,int(np.hypot(b[0]-a[0],b[1]-a[1])/5)); o+=[(a[0]+(b[0]-a[0])*t/n,a[1]+(b[1]-a[1])*t/n) for t in range(n)]
        return np.array(o+[p[1][-1]],float)
    q=stroke(ch,p)[0]; return np.c_[gaussian_filter1d(q[:,0],7,mode='nearest'),gaussian_filter1d(q[:,1],7,mode='nearest')]
def path(ch,ps):
    d=''
    for i,p in enumerate(ps):
        q=piece(ch,p)
        if p[0]=='L': s='M'+' L'.join('%.1f %.1f'%tuple(map(float,a)) for a in p[1]); 
        else: n=max(4,round(len(q)/14)); s=smooth([tuple(x) for x in q[np.linspace(0,len(q)-1,n).round().astype(int)]])
        d+=s if not i else ' L'+s[1:] # joined on: one line without lifting the pen
    return d
A=ROOT+'/assets/guides/letters.json'; J=json.load(open(A))
for i,(ch,st) in S.items():
    d,b,u=outline(ch,500,620,lambda p,b,k:((p[0]-b[0])*k/1000+14,(b[3]-p[1])*k/1000+14)); assert u==1000
    J[i]=[J[i][0],[round((b[2]-b[0])*.62)+28,round((b[3]-b[1])*.62)+28],d,[path(ch,x) for x in st]]
json.dump(J,open(A,'w'),ensure_ascii=False,separators=(',',':'))
G=ROOT+'/colour/glyphs.js'; t=open(G).read(); m=re.search(r'window\.GLYPHS=(.*?);\n',t,re.S); g=json.loads(m[1])
for x in g:
    if x[0] in S: d,b,u=outline(x[1],700,1,lambda p,b,k:(p[0],-p[1])); x[3]=[round(b[0]-40),round(-b[3]-40),round(b[2]-b[0]+80),round(b[3]-b[1]+80)]; x[4]=d
open(G,'w').write(t[:m.start(1)]+json.dumps(g,ensure_ascii=False,separators=(',',':'))+t[m.end(1):])
os.makedirs(ROOT+'/assets/fonts',exist_ok=True)
for w in (400,600): f=font(w); o=Options(); o.flavor='woff2'; s=Subsetter(o); s.populate(unicodes=range(0x985,0x989)); s.subset(f); f.flavor='woff2'; f.save(f'{ROOT}/assets/fonts/baloo-four-{w}.woff2')
