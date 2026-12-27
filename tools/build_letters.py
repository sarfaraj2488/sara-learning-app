# Needs: npm i @fontsource/baloo-da-2 ; pip install fonttools brotli skia-pathops cairosvg. Run from the project root.
import os,unicodedata,json
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
import pathops,cairosvg
D='node_modules/@fontsource/baloo-da-2/files/baloo-da-2-%s-700-normal.woff2'
F={k:TTFont(D%k) for k in('bengali','latin')}
BN=[*'অআইঈউঊঋঌএঐওঔকখগঘঙচছজঝঞটঠডঢণতথদধনপফবভমযরলশষসহ','\u09dc','\u09dd','\u09df',*'ৎংঃঁ']
assert len(BN)==51
items=[(f'az-{i+1}',chr(65+i)+chr(97+i)) for i in range(26)]+[(f'bn-{i+1}',c) for i,c in enumerate(BN)]
items+=[(f'num-{i}',str(i)) for i in range(1,11)]+[(f'bnum-{i}',''.join(chr(0x9e6+int(d)) for d in str(i))) for i in range(1,11)]
os.makedirs('assets/letters',exist_ok=True); miss=[]; out={}
for name,txt in items:
    p=pathops.Path(); x=0
    for ch in txt:
        f=next((f for f in(F['bengali'] if ord(ch)>255 else F['latin'],) if ord(ch) in f.getBestCmap()),None)
        if not f: miss.append((name,ch)); continue
        g=f.getBestCmap()[ord(ch)]; gs=f.getGlyphSet()
        gs[g].draw(TransformPen(p.getPen(glyphSet=gs),(1,0,0,-1,x,0))); x+=max(gs[g].width,60)+(40 if len(txt)>1 else 0)
    q=pathops.Path(); pathops.union([p],q.getPen()) if False else p.simplify(fix_winding=True); q=p
    l,t,r,b=q.bounds; pen=SVGPathPen(None); q.draw(pen); m=30
    vb=(l-m,t-m,r-l+2*m,b-t+2*m); d=pen.getCommands(); out[name]=dict(ch=txt,vb=vb,d=d)
    open(f'assets/letters/{name}.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{" ".join("%.0f"%v for v in vb)}"><path d="{d}" fill="#fff" stroke="#111" stroke-width="22" stroke-linejoin="round"/></svg>')
print('missing',miss,len(out))
json.dump(out,open('tools/glyphs.json','w'),ensure_ascii=False)
C=13;S=110;s='';import math
for i,(n,_) in enumerate(items):
    o=out[n];v=o['vb'];x=i%C*S;y=i//C*S
    s+=f'<svg x="{x+8}" y="{y+8}" width="{S-16}" height="{S-16}" viewBox="{v[0]} {v[1]} {v[2]} {v[3]}"><path d="{o["d"]}" fill="#fff" stroke="#111" stroke-width="20" stroke-linejoin="round"/></svg>'
R=math.ceil(len(items)/C)
cairosvg.svg2png(bytestring=f'<svg xmlns="http://www.w3.org/2000/svg" width="{C*S}" height="{R*S}"><rect width="100%" height="100%" fill="#fff"/>{s}</svg>'.encode(),write_to='letters-check.png')
