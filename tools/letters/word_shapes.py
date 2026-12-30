# Bengali words as outlines from Baloo Da 2, so that each letter keeps its own colour and signs show without a dotted circle -> repo/assets/word-shapes.json
import uharfbuzz as hb,json,io,re
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
import sys;F,OUT=sys.argv[1:3] # node_modules/@fontsource/baloo-da-2/files/baloo-da-2-bengali-600-normal.woff2  assets/word-shapes.json
t=TTFont(F);t.flavor=None;b=io.BytesIO();t.save(b);font=hb.Font(hb.Face(b.getvalue()));gs=t.getGlyphSet();order=t.getGlyphOrder();dot=t.getBestCmap().get(0x25cc)
W='জল ফল ঘর বল বক নখ রথ কলম মা চা হাত কলা মাছ ছাতা তালা থালা পাখি হাতি টিয়া ঘড়ি গাড়ি নদী চিনি ফুল চুল দুধ মুখ গরু পুতুল নূপুর'.split();import unicodedata;W=[unicodedata.normalize('NFC',w) for w in W]
def shape(s):
    u=hb.Buffer();u.add_str(s);u.guess_segment_properties();u.cluster_level=hb.BufferClusterLevel.CHARACTERS;hb.shape(font,u,{'pres':False,'psts':False} if s.startswith('টি') else {});x=0;o=[]
    for i,p in zip(u.glyph_infos,u.glyph_positions):
        o.append((order[i.codepoint],i.cluster,x+p.x_offset,p.y_offset));x+=p.x_advance
    return o
def out(items,idx): # [part number, path] with y down
    B=[1e9,1e9,-1e9,-1e9];R=[]
    for n,c,x,y in items:
        p=SVGPathPen(gs,ntos=lambda v:str(round(v)));gs[n].draw(TransformPen(p,(1,0,0,-1,x,-y)));q=BoundsPen(gs);gs[n].draw(TransformPen(q,(1,0,0,-1,x,-y)))
        if q.bounds: a=q.bounds;B=[min(B[0],a[0]),min(B[1],a[1]),max(B[2],a[2]),max(B[3],a[3])];R.append([idx(c),p.getCommands()])
    return [[round(v) for v in B],R]
def parts(w): return re.findall('.\u09bc?',w)
P={};D={}
for w in W:
    ps=parts(w);pos=[];k=0
    for i,p in enumerate(ps): pos+=[i]*len(p)
    D[w]=[ps]+out(shape(w),lambda c:pos[c])
    got={r[0] for r in D[w][2]}
    if len(got)<len(ps): print(w,'one shape for parts',set(range(len(ps)))-got,[g[0] for g in shape(w)])
    for p in ps:
        if p not in P: P[p]=out([g for g in shape(p) if g[0]!=dot],lambda c:0)
json.dump({'parts':P,'words':D},open(OUT,'w'),ensure_ascii=False,separators=(',',':'))
import os;print(len(P),len(D),os.path.getsize(OUT),''.join(P))
