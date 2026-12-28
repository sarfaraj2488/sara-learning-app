# Draws the Alphabet and Missing Letter books from scratch: correct font letters, our own pictures, no personal names.
# Needs: playwright+Chrome, scikit-image, pillow, fonttools; fonts from npm: @fontsource/andika @fontsource/noto-sans-bengali
# Run from the project root: python3 tools/build_books.py <node_modules> <out folder>
import sys,json,re,io,base64,os,numpy as np
from PIL import Image,ImageDraw,ImageFont
from fontTools.ttLib import TTFont
from skimage.morphology import skeletonize
from playwright.sync_api import sync_playwright
NM,OUT=sys.argv[1],sys.argv[2]; ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
G=json.loads(re.search(r'window\.GLYPHS=(.*?);\n',open(ROOT+'/colour/glyphs.js').read(),re.S).group(1)); W={g[1]:g for g in G}
EN=[g for g in G if g[0].startswith('az')]; BN=[g for g in G if g[0].startswith('bn-')]; VO,CO=BN[:12],BN[12:]
ENB='আপেল বল বিড়াল কুকুর হাতি মাছ আঙুর মুরগি আইসক্রিম রস ঘুড়ি সিংহ আম পাখির_বাসা কমলা টিয়া_পাখি রানি খরগোশ সূর্য বাঘ ছাতা ভ্যান তিমি জাইলোফোন ইয়ো-ইয়ো জেব্রা'.split()
BNR='ojogor|aam|ilish|igol|ut|usha|ritu|li-kar|ektara|oirabot|ol|oushodh|kola|khorgosh|goru|ghori|byang|choshma|chhata|jahaj|jhuri|minya|tiya|thelagari|dab|dhol|horin|tala|thala|doat|dhan|nouka|pakhi|phul|boi|bhaluk|machh|janta|rajhans|latim|shapla|shar|singho|hati|gari|asharh|moyna|motsyo|chingri|dukkho|chand'.split('|')
BNE='python|mango|hilsa fish|eagle|camel|dawn|season|the letter ঌ|one-string instrument|Airavat, the elephant|elephant foot yam|medicine|banana|rabbit|cow|clock|frog|spectacles|umbrella|ship|basket|Mister Cat|parrot|cart|green coconut|drum|deer|lock|plate|inkpot|paddy|boat|bird|flower|book|bear|fish|hand mill|swan|spinning top|water lily|bull|lion|elephant|car|Asharh, a rainy month|myna|fish|shrimp|sadness|moon'.split('|')
SND='o a i i u u ri li e oi o ou ka kha ga gha nga cha chha ja jha nya ta tha da dha na ta tha da dha na pa pha ba bha ma ja ra la sha sha sa ha ra rha ya t ng h nasal'.split()
assert len(ENB)==26 and len(BNR)==len(BNE)==len(SND)==51
SIGN={'ং','ঃ','ঁ'}
HOW=json.load(open(ROOT+'/assets/guides/letters.json')) # how each letter is written (strokes in order)
FOUR='অআইঈ' # these four come from Baloo Da 2 everywhere
b64=lambda p:base64.b64encode(open(p,'rb').read()).decode()
F=lambda f,s,w:f'{NM}/@fontsource/{f}/files/{f}-{s}-{w}-normal.woff2'
CSS=''.join(f"@font-face{{font-family:{n};font-weight:{w};src:url(data:font/woff2;base64,{b64(F(f,s,w))});{u}}}" for n,f,s,w,u in [('E','andika','latin',400,''),('E','andika','latin',700,''),('B','noto-sans-bengali','bengali',400,''),('B','noto-sans-bengali','bengali',700,'')]+[('B','baloo-da-2','bengali',w,'unicode-range:U+985-988') for w in (400,700)])
CSS+='''*{box-sizing:border-box;margin:0}body{width:1150px;height:1628px;background:#fff;font-family:E,B,sans-serif;color:#1c2b52;position:relative;overflow:hidden}
.hd{position:absolute;left:66px;right:66px;top:64px;height:300px;border:5px solid var(--c);border-radius:30px;background:#f9fcff;display:flex;align-items:center;padding:0 40px;gap:30px}
.big{width:260px;height:200px;display:flex;align-items:center;justify-content:center}.big svg{max-width:100%;height:100%}.hd .t{flex:1}.hd h1{font-size:54px;line-height:1.25}.hd p{font-size:28px;color:#475569;line-height:1.45}.hd img{width:244px;height:244px;object-fit:cover;border-radius:26px}
.row{position:absolute;left:66px;right:66px;display:flex;gap:24px;align-items:center}.lab{width:150px;text-align:center;font-size:22px;line-height:1.3;color:#334155}.lab b{display:block;width:46px;height:46px;border-radius:50%;background:var(--c);color:#fff;font-size:27px;line-height:44px;margin:0 auto 6px}
.cell{flex:1;height:100%;border:3px dashed #b9c4d6;border-radius:22px;display:flex;align-items:center;justify-content:center;background:#fff;position:relative}.cell svg{height:78%;max-width:88%}
.cell.m{border:4px solid var(--c);background:#f7fbff}
.ft{position:absolute;left:66px;right:66px;bottom:36px;border-top:2px solid #e2e8f0;padding-top:10px;display:flex;justify-content:space-between;font-size:19px;color:#64748b}
h2{font-size:58px;text-align:center;color:#1c3a70}h2+h3{font-size:46px;text-align:center;color:#0f7b7b;margin-top:4px}.sub{font-size:26px;text-align:center;color:#475569;line-height:1.5;margin-top:16px}
.page{padding:70px 66px}.grid{display:grid;gap:16px;margin-top:34px}.tile{border:3px solid #d5e0ef;border-radius:20px;background:#fafdff;text-align:center;padding:12px 6px;line-height:1.25}.tile .l{height:66px;display:flex;justify-content:center;align-items:center}.tile .l svg{height:100%;max-width:92%}.tile b{font-size:25px;display:block}.tile span{font-size:20px;color:#64748b;display:block}
.box{flex:1;height:100%;border:4px solid #a9bcd6;border-radius:22px;background:#fafdff;display:flex;align-items:center;justify-content:center}.box svg{height:62%;max-width:80%}.box.q{border:5px dashed #e08a2e;background:#fff}.box.star{background:#fff6dc;border-color:#e2b93b;color:#9a6b00;font-weight:700;font-size:28px;text-align:center;line-height:1.3}
.seq{position:absolute;top:384px;left:0;right:0;display:flex;justify-content:center;gap:26px;align-items:center;font-size:44px;color:#64748b}.seq div{width:190px;height:84px;border:4px solid #a9bcd6;border-radius:20px;display:flex;align-items:center;justify-content:center}.seq div svg{height:66%;max-width:80%}.seq .me{background:var(--c);border-color:var(--c)}.seq .star{background:#fff6dc;border-color:#e2b93b;color:#9a6b00;font-size:23px;font-weight:700;text-align:center;line-height:1.2}
.opt{display:flex;gap:14px}.opt i{font-style:normal;width:92px;height:92px;border:5px solid #6b46a8;border-radius:50%;display:flex;align-items:center;justify-content:center}.opt i svg{height:54%;max-width:62%}
table{border-collapse:collapse;width:100%;margin-top:22px;font-size:21px;text-align:center}td,th{border:2px solid #dbe4f0;padding:5px 4px;line-height:1.25}th{background:#f1f6fd}
'''
_h={}
def shape(ch,fill,extra=''): # upright letter as a vector, so signs never show a dotted circle
    g=W.get(ch) or W.get(ch.upper()+ch.lower())
    vb=g[3]; return f'<svg viewBox="{vb[0]} {vb[1]} {vb[2]} {vb[3]}"><path d="{g[4]}" fill="{fill}"/>{extra}</svg>'
hb=TTFont(F('noto-sans-bengali','bengali',700)); 
def text(ch,color):
    if ch in SIGN: return shape(ch,color)
    vw=len(ch)*78+20; return f'<svg viewBox="0 0 {vw} 100"><text x="50%" y="78" text-anchor="middle" font-size="82" font-weight="700" fill="{color}" font-family="E,B">{ch}</text></svg>'
def ttf(f,s,w):
    p=f'/tmp/{f}-{w}.ttf'
    if not os.path.exists(p): t=TTFont(F(f,s,w)); t.flavor=None; t.save(p)
    return p
def dots(ch,gap): # evenly spaced dots on the centre line of the letter
    if (ch,'sk') not in _h:
        if ch in SIGN:
            g=W[ch]; vb=g[3]; import cairosvg
            k=520/max(vb[2],vb[3]); png=cairosvg.svg2png(bytestring=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb[0]} {vb[1]} {vb[2]} {vb[3]}" width="{vb[2]*k:.0f}" height="{vb[3]*k:.0f}"><rect x="{vb[0]}" y="{vb[1]}" width="{vb[2]}" height="{vb[3]}" fill="#000"/><path d="{g[4]}" fill="#fff"/></svg>'.encode()); a=np.array(Image.open(io.BytesIO(png)).convert('L'))>127; solid=a
        else:
            en=ord(ch[0])<128; ft=ImageFont.truetype(ttf('andika','latin',400) if en else ttf('baloo-da-2','bengali',500) if ch in FOUR else ttf('noto-sans-bengali','bengali',400),620 if ch in FOUR else 520); im=Image.new('L',(1500,1100)); ImageDraw.Draw(im).text((160,120),ch,font=ft,fill=255); a=np.array(im)>127; ys,xs=np.where(a); a=a[ys.min()-14:ys.max()+15,xs.min()-14:xs.max()+15]
        sk=skeletonize(a); H,Wd=sk.shape; P=set(map(tuple,np.argwhere(sk))); N=lambda p:[(p[0]+i,p[1]+j) for i in(-1,0,1) for j in(-1,0,1) if (i or j) and (p[0]+i,p[1]+j) in P]
        ends=[p for p in P if len(N(p))==1]; order=[]; seen=set()
        for st in sorted(ends)+sorted(P):
            if st in seen: continue
            stack=[st]
            while stack:
                p=stack.pop()
                if p in seen: continue
                seen.add(p); order.append(p); stack+= [q for q in N(p) if q not in seen]
        _h[(ch,'sk')]=(a,order)
    a,order=_h[(ch,'sk')]; H,Wd=a.shape; kept=[]
    for y,x in order:
        if all((y-u)**2+(x-v)**2>=gap*gap for u,v in kept): kept.append((y,x))
    # small detached parts (the dot of i, র, ড়, ঁ) always keep a dot
    from scipy import ndimage as nd
    m=np.zeros((H,Wd),bool)
    for y,x in order: m[y,x]=True
    lb,n=nd.label(m,np.ones((3,3))); has={lb[y,x] for y,x in kept}
    for q in range(1,n+1):
        if q not in has: ys,xs=np.where(lb==q); kept.append((int(ys.mean()),int(xs.mean())))
    return H,Wd,kept
def solidpath(ch):
    if (ch,'im') not in _h:
        a,_=_h[(ch,'sk')]; im=Image.fromarray(np.where(a,0,255).astype('uint8')).convert('RGBA'); d=np.array(im); d[...,3]=np.where(a,255,0); d[...,:3]=(214,223,236); b=io.BytesIO(); Image.fromarray(d).save(b,'PNG'); _h[(ch,'im')]=base64.b64encode(b.getvalue()).decode()
    return _h[(ch,'im')]
def trace(ch,mode):
    H,Wd,k=dots(ch,{1:34,2:34,3:46,4:62}[mode]); s=''
    if mode<=2: s=f'<image href="data:image/png;base64,{solidpath(ch)}" width="{Wd}" height="{H}" opacity="{1 if mode==1 else .5}"/>'
    if mode>1 or True: s+=''.join(f'<circle cx="{x}" cy="{y}" r="8.5" fill="#1f2937"/>' for y,x in k)
    return f'<svg viewBox="-10 -10 {Wd+20} {H+20}">{s}</svg>'

def lift(ch): # how far the capital sits below the top of the pair (b, d, f are taller than their capital)
    ft=ImageFont.truetype(ttf('andika','latin',400),520); o=[]
    for s in (ch,ch[0]): im=Image.new('L',(1500,1000)); ImageDraw.Draw(im).text((160,120),s,font=ft,fill=255); a=np.array(im)>127; ys,xs=np.where(a); o.append((ys.min(),xs.min()))
    return int(o[1][0]-o[0][0]),int(o[1][1]-o[0][1])
def model(g,color): # first box of a row: the finished letter, with a numbered dot where each stroke starts
    ch=g[1]; dots(ch,46); a,_=_h[(ch,'sk')]; H,Wd=a.shape; dy,dx=lift(ch) if g in EN else (0,0)
    if ch in SIGN: Wd,H=HOW[g[0]][1]; s=f'<path d="{HOW[g[0]][2]}" fill="{color}"/>'
    else: d=np.zeros((H,Wd,4),'uint8'); d[...,:3]=[int(color[i:i+2],16) for i in (1,3,5)]; d[...,3]=np.where(a,255,0); b=io.BytesIO(); Image.fromarray(d).save(b,'PNG'); s=f'<image href="data:image/png;base64,{base64.b64encode(b.getvalue()).decode()}" width="{Wd}" height="{H}"/>'
    u=[]; q=10.5/min(.78*206/(H+20),.88*323/(Wd+20)) # the numbers stay the same size on the page
    for i,p in enumerate(HOW[g[0]][3]):
        x,y=map(float,re.findall(r'-?\d+\.?\d*',p)[:2]); X=x+2.1*q*sum(abs(x-m)+abs(y-n)<2*q for m,n in u); u.append((x,y)); X+=dx; Y=y+dy
        s+=f'<circle cx="{X}" cy="{Y}" r="{q}" fill="#fff" stroke="#1c2b52" stroke-width="{q*.16}"/><text x="{X}" y="{Y+q*.48}" text-anchor="middle" font-size="{q*1.4}" font-weight="700" fill="#1c2b52" font-family="E,B">{"১২৩৪৫"[i]}</text>'
    return f'<svg viewBox="-10 -10 {Wd+20} {H+20}" data-id="{g[0]}" data-d="{dx},{dy}">{s}</svg>'
def pic(id): # real photo of the word (assets/photos, made with ChatGPT for this app)
    if id not in _h: b=io.BytesIO(); Image.open(f'{ROOT}/assets/photos/{id}.webp').convert('RGB').resize((540,540),Image.LANCZOS).save(b,'JPEG',quality=90); _h[id]=base64.b64encode(b.getvalue()).decode()
    return f'<img src="data:image/jpeg;base64,{_h[id]}">'
def info(g):
    if g in EN: i=EN.index(g); return g[1],'#d97a26',f'{g[1][0]} — {g[2]}',f'{g[2]} মানে {ENB[i].replace("_"," ")}'
    i=BN.index(g); return g[1],'#0f7b83' if i<12 else '#6b46a8',f'{"" if g[1] in SIGN else g[1]+" — "}{g[2]}',f'{BNR[i]} — {BNE[i]} • Sound / শব্দ: {SND[i]}'
def head(g,note):
    ch,c,t,m=info(g); return c,f'<div class="hd"><div class="big">{text(ch,c)}</div><div class="t"><h1 style="color:#1c3a70">{t}</h1><p>{m}</p><p style="font-size:24px">{note}</p></div>{pic(g[0])}</div>'
foot=lambda book,sec,n:f'<div class="ft"><span>{book}</span><span>{sec}</span><span>{n}</span></div>'
def sec(g): return 'English A–Z' if g in EN else 'স্বরবর্ণ • Soro Borno' if g in VO else 'ব্যঞ্জনবর্ণ • Benjon Borno'
A='Alphabet Workbook • বর্ণমালা খাতা'; M='Missing Letter Book • হারানো অক্ষরের বই'
def letterpage(g,n):
    c,h=head(g,'Say it aloud. Look at the first box, then write. / জোরে বলো। প্রথম ঘরটি দেখো, তারপর লেখো।'); r=''
    for k in range(5): r+=f'<div class="row" style="top:{394+k*226}px;height:206px">'+(f'<div class="cell m">{model(g,c)}</div>' if k==0 else '')+''.join(f'<div class="cell">{trace(g[1],k+1) if k<4 else ""}</div>' for _ in range(2 if k==0 else 3))+'</div>'
    return f'<body style="--c:{c}">{h}{r}{foot(A,sec(g),n)}'
Q=None
def cells(row,c):
    o=''
    for x in row: o+='<div class="box q"></div>' if x is Q else f'<div class="box star">★ {x[1:].replace("|","<br>")}</div>' if x[0]=='*' else f'<div class="box">{text(x,c)}</div>'
    return o
def rows(S,i): # six practice rows with their answers
    n=len(S); s=lambda k:S[k] if 0<=k<n else ('*First|প্রথম' if k<0 else '*Last|শেষ')
    if i==n-1: a=[[Q,s(n-2),s(n-1)],[s(n-3),Q,s(n-1)]]; an=[S[n-3],S[n-2]]
    elif i==0: a=[[Q,s(1),s(2)],[s(0),Q,s(2)]]; an=[S[0],S[1]]
    else: a=[[Q,s(i+1),s(i+2)],[s(i-1),Q,s(i+1)]]; an=[S[i],S[i]]
    if i==0: a.append([s(0),s(1),Q]); an.append(S[2])
    else: a.append([s(i-2),s(i-1),Q]); an.append(S[i])
    a.append([Q if i>0 else s(-1),S[i],Q if i<n-1 else s(n)]); an.append(' + '.join(x for x in [S[i-1] if i>0 else '',S[i+1] if i<n-1 else ''] if x))
    j=min(max(i,0),n-3) if i+2>n-1 or i>0 else 1
    a.append([S[j],Q,S[j+2]]); an.append(S[j+1])
    j=min(max(i,1),n-2); a.append([S[j+1],Q,S[j-1]]); an.append(S[j])
    return a,an
RL=['FRONT|আগে','BETWEEN|মাঝখানে','BACK|পরে','FRONT & BACK|আগে ও পরে','What comes between?|মাঝখানে কী আসে?','Backwards! ★|উল্টো দিকে! ★']
def lab(k,t): e,b=t.split('|'); return f'<div class="lab" style="width:170px;font-size:21px"><b>{k}</b><strong>{e}</strong><br>{b}</div>'
def misspage(g,S,L,n):
    c,h=head(g,'Say the missing letter first, then write it. / আগে হারানো অক্ষরটি বলো, তারপর লেখো।'); i=S.index(g); n_=len(S)
    f=lambda k:f'<div>{text(L[k],"#1c2b52")}</div>' if 0<=k<n_ else f'<div class="star">★ {"First<br>প্রথম অক্ষর" if k<0 else "Last<br>শেষ অক্ষর"}</div>'
    r=''.join(f'<div class="row" style="top:{492+k*178}px;height:160px">{lab(k+1,RL[k])}{cells(x,c)}</div>' for k,x in enumerate(rows(L,i)[0]))
    return f'<body style="--c:{c}">{h}<div class="seq">{f(i-1)}→<div class="me">{text(L[i],"#fff")}</div>→{f(i+1)}</div>{r}{foot(M,sec(g),n)}'
def chart(T,B,items,cols,book,secn,n,c,note,extra=''):
    t=''.join(f'<div class="tile" data-id="{g[0]}"><div class="l">{text(g[1],c)}</div><b>{g[2]}</b><span>{x}</span></div>' for g,x in items); return f'<body><div class="page"><h2>{T}</h2><h3>{B}</h3><div class="sub">{note}</div><div class="grid" style="grid-template-columns:repeat({cols},1fr)">{t}</div>{extra}</div>{foot(book,secn,n)}'
BA='<div style="background:#fff6dc;border-radius:20px;padding:20px 28px;margin-top:26px;font-size:25px;line-height:1.5"><b>Before / আগে</b> = the letter that comes first • <b>Between / মাঝখানে</b> = the letter in the middle • <b>After / পরে</b> = the letter that comes next</div>'
P1='Point to each letter and say it aloud. / প্রতিটি অক্ষর দেখিয়ে জোরে বলো।'; ORD='This is the order of the letters. / এটাই অক্ষরের ক্রম।'
eni=list(zip(EN,[x.replace('_',' ') for x in ENB])); voi=list(zip(VO,BNE[:12])); coi=list(zip(CO,SND[12:]))
def cover(t,b,l1,l2,ids,seq):
    return f'<body style="background:linear-gradient(160deg,#fff3dd,#eaf4fb 60%,#dfeefa)"><div class="page" style="padding-top:170px;text-align:center"><h2 style="font-size:92px;color:#0f7b7b;line-height:1.15">{t}</h2><h3 style="color:#7c3f9e;font-size:58px;margin-top:22px">{b}</h3><div style="display:flex;justify-content:center;gap:36px;margin:70px 0">{"".join(pic(x).replace("<img",chr(60)+"img style=width:270px;height:270px;object-fit:cover;border-radius:34px") for x in ids)}</div><div style="display:flex;justify-content:center;gap:30px;height:130px">{"".join(text(x,"#d97a26").replace("<svg","<svg height=130") for x in seq)}</div><p style="font-size:36px;font-weight:700;margin-top:80px;line-height:1.5">{l1}</p><p style="font-size:30px;margin-top:30px;color:#475569;line-height:1.5">{l2}</p></div>'
def parents(items,book): return '<body><div class="page"><h2>For Parents</h2><h3>বাবা-মায়ের জন্য</h3>'+''.join(f'<div style="background:#f4f8fe;border-radius:20px;padding:20px 28px;margin-top:22px;font-size:26px;line-height:1.5;display:flex;gap:22px"><b style="background:#0f7b7b;color:#fff;border-radius:50%;min-width:50px;height:50px;text-align:center;line-height:50px">{i+1}</b><div>{e}<br><span style="color:#475569">{b}</span></div></div>' for i,(e,b) in enumerate(items))+f'</div>{foot(book,"For Parents • বাবা-মায়ের জন্য",2)}'
PA=[('One letter a day is enough: 10–15 minutes.','দিনে একটি অক্ষরই যথেষ্ট: ১০–১৫ মিনিট।'),('Say the letter and the word together, again and again.','অক্ষর ও শব্দটি একসঙ্গে বারবার বলুন।'),('Rows 1 and 2: trace on the grey letter. Rows 3 and 4: join the dots.','১ ও ২ নম্বর সারি: ধূসর অক্ষরের উপর লেখা। ৩ ও ৪: বিন্দু জোড়া।'),('Row 5: the child writes alone in the empty boxes.','৫ নম্বর সারি: খালি ঘরে শিশু নিজে লিখবে।'),('The first box on the page shows the letter. Tap it: the app writes it, stroke by stroke. Then the child writes.','পাতার প্রথম ঘরে অক্ষরটি লেখা আছে। সেখানে চাপ দিলে app দাগে দাগে লিখে দেখাবে। তারপর শিশু লিখবে।'),('Praise the effort, not perfection.','নিখুঁত না হলেও চেষ্টার প্রশংসা করুন।'),('Stop when the child is tired. Learning should feel like play.','শিশু ক্লান্ত হলে থামুন। শেখা যেন খেলার মতো লাগে।')]
PM=[('Say the letters in order from the chart first.','আগে তালিকা দেখে অক্ষরগুলো ক্রম ধরে বলুন।'),('Point to the empty box and ask: “What comes here?”','খালি ঘর দেখিয়ে জিজ্ঞেস করুন: “এখানে কী আসবে?”'),('The child says the letter first, then writes it.','শিশু আগে অক্ষরটি বলবে, তারপর লিখবে।'),('Rows 1–3: front, between, back. Row 4: both sides.','১–৩ সারি: আগে, মাঝখানে, পরে। ৪: দুই পাশে।'),('Rows 5 and 6 are harder. Help the child.','৫ ও ৬ নম্বর সারি একটু কঠিন। শিশুকে সাহায্য করুন।'),('First and last letters have a ★.','প্রথম ও শেষ অক্ষরে ★ আছে।'),('Answers are at the end of the book.','বইয়ের শেষে উত্তর আছে।')]
pages={}
def add(b,n,h): pages[(b,n)]=h
add('alphabet',1,cover('Bengali & English<br>Alphabet Workbook','বাংলা ও ইংরেজি বর্ণমালা লেখার খাতা','One whole page for every letter!<br>প্রতিটি অক্ষরের জন্য পুরো একটি পাতা!','Look, say, trace and write / দেখো, বলো, দাগ দাও, লেখো',['az-1','bn-2','bn-13'],['অ','আ','ক','খ','A','B']))
add('alphabet',2,parents(PA,A)); add('alphabet',3,chart('Bengali Vowels — Soro Borno','বাংলা স্বরবর্ণ',voi,4,A,sec(VO[0]),3,'#1c3a70',P1))
for i,g in enumerate(VO): add('alphabet',4+i,letterpage(g,4+i))
add('alphabet',16,chart('Bengali Consonants — Benjon Borno','বাংলা ব্যঞ্জনবর্ণ',coi,6,A,sec(CO[0]),16,'#1c3a70',P1))
for i,g in enumerate(CO): add('alphabet',17+i,letterpage(g,17+i))
add('alphabet',56,chart('English Alphabet A–Z','ইংরেজি বর্ণমালা A–Z',eni,5,A,'English A–Z',56,'#1c3a70',P1))
for i,g in enumerate(EN): add('alphabet',57+i,letterpage(g,57+i))
def rev(t,b,note,body,book,s,n): return f'<body style="--c:#0f7b7b"><div class="page"><h2>{t}</h2><h3>{b}</h3><div class="sub">{note}</div>{body}</div>{foot(book,s,n)}'
FR='Fun Revision • মজার অনুশীলন'
add('alphabet',83,rev('Find and Circle','খুঁজে গোল দাগ দাও','Find the letter and circle it. / অক্ষরটি খুঁজে গোল দাগ দাও।',''.join(f'<div style="display:flex;align-items:center;height:210px;border-bottom:2px dashed #dbe4f0"><div style="width:190px;font-size:28px"><b>Circle</b><br>গোল দাও</div><div style="width:130px;height:110px;background:#fff6dc;border-radius:20px;display:flex;justify-content:center;align-items:center">{text(a,"#d97a26").replace("<svg","<svg height=90")}</div><div style="flex:1;display:flex;justify-content:space-around;padding-left:30px">{"".join(text(x,"#1c3a70").replace("<svg","<svg height=96") for x in s.split())}</div></div>' for a,s in [('অ','আ অ ই অ খ এ'),('ক','খ ক ম ক প ত'),('ম','ন ম ব ল ম স'),('A','B A C A D E'),('B','A B D B E F')]),A,FR,83))
def match(L,R): return '<div style="margin-top:40px">'+''.join(f'<div style="display:flex;align-items:center;justify-content:space-between;height:172px"><div style="width:150px;height:130px;background:#f4f8fe;border-radius:20px;display:flex;justify-content:center;align-items:center">{text(a,"#6b46a8").replace("<svg","<svg height=100")}</div><span style="width:22px;height:22px;border-radius:50%;background:#0f7b7b"></span><span style="flex:1"></span><span style="width:22px;height:22px;border-radius:50%;background:#0f7b7b"></span><div style="width:380px;font-size:34px;padding-left:26px;display:flex;align-items:center;gap:22px">{b}</div></div>' for a,b in zip(L,R))+'</div>'
wd=lambda ch,t:pic(W[ch][0]).replace('<img','<img style="width:128px;height:128px;object-fit:cover;border-radius:22px"')+f'<b>{t}</b>'
add('alphabet',84,rev('Match','মেলাও','Draw a line from the letter to its word. / অক্ষর থেকে তার শব্দ পর্যন্ত দাগ টানো।',match(['আ','ক','ম','হ','Aa','Cc','Ss'],[wd('হ','হাতি'),wd('আ','আম'),wd('Cc','Cat'),wd('ক','কলা'),wd('Ss','Sun'),wd('ম','মাছ'),wd('Aa','Apple')]).replace('height:172px','height:158px'),A,FR,84).replace('viewBox="0 0 176 100"','viewBox="0 0 176 100"'))
ol=lambda ch:shape(ch,'#fff').replace('fill="#fff"','fill="#fff" stroke="#111" stroke-width="20" stroke-linejoin="round"')
add('alphabet',85,rev('Colour the Big Letters','বড় অক্ষরে রং করো','Use your favourite colours. / তোমার পছন্দের রং ব্যবহার করো।','<div style="display:grid;grid-template-columns:1fr 1fr;gap:36px;margin-top:50px">'+''.join(f'<div style="height:350px;border:4px solid #d5e0ef;border-radius:30px;display:flex;align-items:center;justify-content:center;padding:26px">{ol(x).replace("<svg",chr(60)+"svg style=max-width:100%;height:100%")}</div>' for x in ['অ','আ','ক','খ','Aa','Bb'])+'</div>',A,FR,85))
star=lambda n,sz:'<div style="display:flex;flex-wrap:wrap;justify-content:center;gap:26px;margin:60px auto;max-width:900px">'+('<svg width="%d" viewBox="0 0 100 96"><path d="M50 4 63 36 97 38 71 60 80 93 50 75 20 93 29 60 3 38 37 36Z" fill="#fff" stroke="#e0a800" stroke-width="4" stroke-linejoin="round"/></svg>'%sz)*n+'</div>'
add('alphabet',86,rev('Well done!','সাবাশ!','You looked, you said the sounds, you traced and you wrote.<br>তুমি দেখেছ, শব্দ বলেছ, দাগ দিয়েছ আর লিখেছ।',star(10,140)+'<div class="sub">Colour a star for every day you practise.<br>যেদিন অনুশীলন করবে, সেদিন একটি তারায় রং করো।</div>',A,'Well done • সাবাশ',86))
LE=[g[1][0] for g in EN]; LV=[g[1] for g in VO]; LC=[g[1] for g in CO]; key=[]
add('missing',1,cover('Missing Letter Book','হারানো অক্ষরের বই','Say the missing letter first — then write it!<br>আগে হারানো অক্ষরটি বলো — তারপর লেখো!','Front • Between • Back / আগে • মাঝখানে • পরে',['az-1','bn-2','bn-13'],['A','C','ক','গ']))
add('missing',2,parents(PM,M)); add('missing',3,chart('English Alphabet A–Z','ইংরেজি বর্ণমালা A–Z',eni,5,M,'English A–Z',3,'#1c3a70',ORD,BA))
for S,L,st in ((EN,LE,4),(VO,LV,31),(CO,LC,44)):
    for i,g in enumerate(S): add('missing',st+i,misspage(g,S,L,st+i)); key.append((st+i,L[i],rows(L,i)[1]))
add('missing',30,chart('Bengali Vowels — Soro Borno','বাংলা স্বরবর্ণ',voi,4,M,sec(VO[0]),30,'#0f7b83',ORD,BA)); add('missing',43,chart('Bengali Consonants — Benjon Borno','বাংলা ব্যঞ্জনবর্ণ',coi,6,M,sec(CO[0]),43,'#6b46a8',ORD))
MR='Mixed Revision • মিশ্র অনুশীলন'
def rl(R,h=146): return '<div style="margin-top:26px">'+''.join(f'<div style="display:flex;gap:24px;align-items:center;height:{h}px;margin-bottom:14px"><div class="lab" style="width:180px;font-size:22px"><strong>{t.split("|")[0]}</strong><br>{t.split("|")[1]}</div>{cells(r,"#1c3a70")}{x}</div>' for t,r,x in R)+'</div>'
F_,B_,K_,SK,BW='FRONT|আগে','BETWEEN|মাঝখানে','BACK|পরে','SKIP ONE|একটি বাদ','BACKWARDS ★|উল্টো দিকে ★'
add('missing',83,rev('Mixed Revision 1: Say and Write','মিশ্র অনুশীলন ১: বলো ও লেখো','Say the missing letter, then write it. / হারানো অক্ষরটি বলো, তারপর লেখো।',rl([(B_,['E',Q,'G'],''),(F_,[Q,'J','K'],''),(K_,['P','Q',Q],''),(B_,['আ',Q,'ঈ'],''),(F_,[Q,'গ','ঘ'],''),(B_,['ম',Q,'র'],''),(F_,[Q,'এ','ঐ'],''),(B_,['ত',Q,'দ'],'')],136),M,MR,83))
op=lambda s:'<div class="opt">'+''.join(f'<i>{text(x,"#6b46a8")}</i>' for x in s.split())+'</div>'
add('missing',84,rev('Mixed Revision 2: Circle It','মিশ্র অনুশীলন ২: গোল দাগ দাও','Which letter is missing? Circle it. Only one is correct.<br>কোন অক্ষরটি হারিয়েছে? গোল দাগ দাও। শুধু একটিই ঠিক।','<div style="margin-top:36px">'+''.join(f'<div style="display:flex;gap:20px;align-items:center;height:158px;margin-bottom:24px">{cells(r,"#1c3a70")}{op(o)}</div>' for r,o in [(['A',Q,'C'],'B D E'),([Q,'খ','গ'],'ক ঘ চ'),(['স',Q,'ড়'],'হ শ ষ'),(['M',Q,'O'],'L N P'),(['উ',Q,'ঋ'],'ঊ এ আ'),(['প',Q,'ব'],'ন ফ ম')])+'</div>',M,MR,84))
ba=lambda a,b:f'Before {a}, after {b}'.replace('Before','<span>আগে</span>').replace(', after','</b>, পরে <b>').replace('</span> ','</span> <b>')+'</b>'
add('missing',85,rev('Mixed Revision 3: Match','মিশ্র অনুশীলন ৩: মেলাও','Draw a line to the letters that come before (আগে) and after (পরে).<br>অক্ষরের আগে ও পরে কী আসে? দাগ টেনে মেলাও।',match(['C','খ','ম','ই','S','হ'],[ba('ভ','য'),ba('R','T'),ba('B','D'),ba('স','ড়'),ba('আ','ঈ'),ba('ক','গ')]),M,MR,85))
add('missing',86,rev('Mixed Revision 4: Challenge ★','মিশ্র অনুশীলন ৪: চ্যালেঞ্জ ★','Skip-one and backwards. A parent can help.<br>একটি বাদ দিয়ে ও উল্টো দিকে। বড়রা সাহায্য করতে পারো।',rl([(SK,['D',Q,'F'],''),(BW,['G',Q,'E'],''),(SK,['গ',Q,'ঙ'],''),(BW,['ঐ',Q,'ঌ'],''),(BW,['Z',Q,'X'],''),(BW,['ঃ',Q,'ৎ'],''),(SK,['B',Q,'D'],''),(SK,['ল',Q,'ষ'],'')],128),M,MR,86))
add('missing',87,rev('Mixed Revision 5: Final Game','মিশ্র অনুশীলন ৫: শেষ খেলা','Say it first, then write it. You can do it!<br>আগে বলো, তারপর লেখো। তুমি পারবে!',rl([(F_,[Q,'B','C'],''),(B_,['অ',Q,'ই'],''),(K_,['X','Y',Q],''),(F_,[Q,'ছ','জ'],''),(B_,['ঋ',Q,'এ'],''),(B_,['F',Q,'H'],''),(B_,['শ',Q,'স'],''),(F_,[Q,'ঃ','ঁ'],'')],128),M,MR,87))
add('missing',88,rev('Well done!','সাবাশ!','You said the missing letters and you wrote them!<br>তুমি হারানো অক্ষর বলেছ আর লিখেছ!',star(10,140)+'<div class="sub">Colour a star for every day you practise.<br>যেদিন অনুশীলন করবে, সেদিন একটি তারায় রং করো।</div>',M,'Well done • সাবাশ',88))
z=lambda s:' + '.join((text(x,'#1c2b52').replace('<svg','<svg height=26 style="vertical-align:middle"') if x in SIGN else x) for x in s.split(' + '))
def tab(k): return '<table><tr><th>Page<br>পাতা</th><th>Letter<br>অক্ষর</th>'+''.join(f'<th>{i+1}<br>{t}</th>' for i,t in enumerate(['Front','Between','Back','Front & Back','Skip','Backwards']))+'</tr>'+''.join(f'<tr><td>{p}</td><td><b>{z(l)}</b></td>'+''.join(f'<td>{z(x)}</td>' for x in an)+'</tr>' for p,l,an in k)+'</table>'
AK='Answers • উত্তর'
for n,k,ex in ((89,key[:26],''),(90,key[26:52],''),(91,key[52:],'<div style="font-size:22px;line-height:1.6;margin-top:18px"><b>Mixed Revision / মিশ্র অনুশীলন</b><br>1: F, I, R, ই, খ, য, ঌ, থ &nbsp; 2: B, ক, হ, N, ঊ, ফ &nbsp; 3: C→B/D, খ→ক/গ, ম→ভ/য, ই→আ/ঈ, S→R/T, হ→স/ড়<br>4: E, F, ঘ, এ, Y, অনুস্বার, C, শ &nbsp; 5: A, আ, Z, চ, ঌ, G, ষ, অনুস্বার</div>')):
    add('missing',n,rev('Answers — For Parents','উত্তরমালা — অভিভাবকদের জন্য',f'Page {n-88} of 3. Columns 1–6 are the rows on each letter page.',tab(k)+ex,M,AK,n).replace('td,th{','td,th{'))
only=set(sys.argv[3].split(',')) if len(sys.argv)>3 else None
MODELS={'cells':[],'pages':{},'tiles':{}} # where the model letters are on each alphabet page: [letter, scale, x, [y of each row]]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome'); g=b.new_page(viewport={'width':1150,'height':1628})
    for (bk,n),h in sorted(pages.items()):
        if only and f'{bk}-{n}' not in only: continue
        g.set_content(f'<!DOCTYPE html><meta charset=utf-8><style>{CSS}</style>{h}'); g.evaluate('document.fonts.ready')
        o=g.evaluate('(()=>{const f=document.querySelector(".ft"),b=f?f.getBoundingClientRect().top:1628;return [...document.querySelectorAll("body *")].filter(e=>!e.closest(".ft")&&!e.closest("svg")&&!e.matches(".page")&&(e.getBoundingClientRect().bottom>b+1||e.getBoundingClientRect().right>1151||e.getBoundingClientRect().left<-1)).length})()')
        if o: print('OVERFLOW',bk,n,o)
        m=g.evaluate('''()=>[...document.querySelectorAll('.cell.m')].map(e=>{const r=e.getBoundingClientRect(),s=e.firstChild,c=s.getScreenCTM(),d=s.dataset.d.split(',');return [s.dataset.id,[r.left,r.top,r.width,r.height],[c.a,c.e+d[0]*c.a,c.f+d[1]*c.a]]})''')
        if m: MODELS['cells']=[[round(v) for v in x[1]] for x in m]; MODELS['pages'][n]=[m[0][0],round(m[0][2][0],4),round(m[0][2][1],1),[round(x[2][2],1) for x in m]]
        z=g.evaluate('()=>[...document.querySelectorAll(".tile[data-id]")].map(e=>{const r=e.getBoundingClientRect();return [e.dataset.id,...[r.left,r.top,r.width,r.height].map(Math.round)]})')
        if z: MODELS['tiles'][f'{bk}-{n}']=z # chart pages: which letter is in which box
        im=Image.open(io.BytesIO(g.screenshot())).convert('RGB'); os.makedirs(f'{OUT}/pages/{bk}',exist_ok=True); os.makedirs(f'{OUT}/thumbs/{bk}',exist_ok=True)
        im.save(f'{OUT}/pages/{bk}/{n:03d}.webp',quality=82,method=4); im.resize((240,340),Image.LANCZOS).save(f'{OUT}/thumbs/{bk}/{n:03d}.webp',quality=78)
    b.close()
if len(MODELS['pages'])>1: json.dump(MODELS,open(OUT+'/models.json','w'),separators=(',',':'))
print(len(pages),'pages')
