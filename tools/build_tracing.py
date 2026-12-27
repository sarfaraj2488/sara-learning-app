# Draws the "First Lines" book (before letters): pictures/c, open fonts, no photos. Also writes the paths for assets/guide.js.
# Run: python3 tools/build_tracing.py <node_modules> <out folder>
import sys,os,io,json,math,base64
from PIL import Image
from playwright.sync_api import sync_playwright
NM,OUT=sys.argv[1:3]; ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
b64=lambda p:base64.b64encode(open(p,'rb').read()).decode()
CSS=''.join(f"@font-face{{font-family:{n};font-weight:{w};src:url(data:font/woff2;base64,{b64(f'{NM}/@fontsource/{f}/files/{f}-{s}-{w}-normal.woff2')})}}" for n,f,s,w in [('L','baloo-da-2','latin',600),('L','baloo-da-2','latin',700),('G','baloo-da-2','bengali',600),('G','baloo-da-2','bengali',700)])+'''
*{box-sizing:border-box;margin:0}body{width:1150px;height:1628px;font-family:L,G;color:#1c2b52;position:relative;overflow:hidden;background:#fff}
h1{position:absolute;left:0;right:0;top:44px;text-align:center;font-size:74px;line-height:1.2}h2{position:absolute;left:0;right:0;top:138px;text-align:center;font-size:36px;font-weight:600;color:#56627d}
svg.p{position:absolute;inset:0}.f{position:absolute;left:66px;right:66px;bottom:26px;display:flex;justify-content:space-between;font-size:20px;color:#64748b}'''
def pic(id,x,y,s,flip=False): return f'<img src="data:image/svg+xml;base64,{b64(f"{ROOT}/colour/pictures/c/{id}.svg")}" style="position:absolute;left:{x-s/2}px;top:{y-s/2}px;width:{s}px;height:{s}px;object-fit:contain{";transform:scaleX(-1)" if flip else ""}">'
def start(d): x,y=d[1:].replace(',',' ').split()[:2]; return float(x),float(y)
def lines(P,w=54,band='#e4e9f2'):
    t=''.join(f'<path d="{d}" fill="none" stroke="{band}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/><path d="{d}" fill="none" stroke="#7384a3" stroke-width="7" stroke-linecap="round" stroke-dasharray="1 24"/>' for d in P)
    for i,d in enumerate(P):
        x,y=start(d); t+=f'<circle cx="{x}" cy="{y}" r="27" fill="#22a447"/><text x="{x}" y="{y+13}" text-anchor="middle" font-family="G" font-weight="700" font-size="36" fill="#fff">{"১২৩৪৫৬৭৮৯"[i]}</text>'
    return f'<svg class="p" viewBox="0 0 1150 1628">{t}</svg>'
def wave(x0,x1,y,a,n):
    s=(x1-x0)/n; d=f'M{x0} {y}'
    for i in range(n): d+=f' C{x0+s*(i+.36):.0f} {y-a*(1 if i%2==0 else -1)*1.33:.0f} {x0+s*(i+.64):.0f} {y-a*(1 if i%2==0 else -1)*1.33:.0f} {x0+s*(i+1):.0f} {y}'
    return d

PAGES=[]
def page(bn,en,say,paths,body='',bg='#fff',band='#e4e9f2',w=54,foot='সবুজ বিন্দু থেকে শুরু • Start at the green dot'):
    n=len(PAGES)+2; PAGES.append((f'<body style="background:{bg}"><h1>{bn}</h1><h2>{en}</h2>{body}{lines(paths,w,band)}<div class="f"><span>আগে দাগ টানা • First Lines</span><span>{foot}</span><span>{n}</span></div>',paths,say))
def draw(t): return f'<svg class="p" viewBox="0 0 1150 1628">{t}</svg>'
def rows(ys,h=250,c='#dbeefb'): return draw(''.join(f'<rect x="50" y="{y-h/2}" width="1050" height="{h}" rx="34" fill="{c}"/>' for y in ys))
def both(ys,a,b,sa=165,sb=165,fa=False,fb=False): return ''.join(pic(a if isinstance(a,str) else a[i],150,y,sa,fa)+pic(b if isinstance(b,str) else b[i],990,y,sb,fb) for i,y in enumerate(ys))
def road(d,w=150): return draw(f'<path d="{d}" fill="none" stroke="#c9a77c" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/><path d="{d}" fill="none" stroke="#fbeed6" stroke-width="{w-20}" stroke-linecap="round" stroke-linejoin="round"/>')
def circle(x,y,rx,ry=None): ry=ry or rx; return f'M{x} {y-ry} A{rx} {ry} 0 1 0 {x} {y+ry} A{rx} {ry} 0 1 0 {x} {y-ry}'
def poly(P): return 'M'+' L'.join(f'{x:.0f} {y:.0f}' for x,y in P)
def spiral(cx,cy,r0,r1,turns,a0=-math.pi/2,sx=1):
    n=int(turns*64); return poly([(cx+sx*(r0+(r1-r0)*i/n)*math.cos(a0+2*math.pi*turns*i/n),cy+(r0+(r1-r0)*i/n)*math.sin(a0+2*math.pi*turns*i/n)) for i in range(n+1)])
GRASS=draw('<path d="M0 1490 q290 -50 575 -14 t575 -10 V1628 H0Z" fill="#d9f0c9"/>'); Y4=[400,700,1000,1300]; X=[175,375,575,775,975]
# --- straight lines
page('বৃষ্টি পড়ে, উপর থেকে নিচে','Rain falls: top to bottom','বৃষ্টি পড়ে, টুপ টুপ! উপর থেকে নিচে দাগ টানো।',[f'M{x} 640 L{x} 1290' for x in X],
  draw('<path d="M150 580 a95 95 0 0 1 60 -176 a150 150 0 0 1 280 -46 a130 130 0 0 1 240 6 a120 120 0 0 1 208 60 a84 84 0 0 1 44 156 Z" fill="#cfe6fb" stroke="#1c2b52" stroke-width="9" stroke-linejoin="round"/><circle cx="500" cy="470" r="13" fill="#1c2b52"/><circle cx="640" cy="470" r="13" fill="#1c2b52"/><path d="M540 506 q30 28 60 0" fill="none" stroke="#1c2b52" stroke-width="9" stroke-linecap="round"/>')+GRASS+''.join(pic('bn-34',x,1412,165) for x in X))
page('খাবারের কাছে যাও','Go to the food: left to right','কে কী খাবে? বাঁ দিক থেকে ডান দিকে দাগ টানো।',[f'M290 {y} L860 {y}' for y in Y4],rows(Y4,c='#fdeed8')+both(Y4,['bn-10','bn-36','bn-15','az-16'],['bn-13','az-6','bn-31','az-13'],185,150),band='#fff')
page('ঘুড়ি ওড়ে, নিচ থেকে উপরে','Kites fly up: bottom to top','ঘুড়ি উড়ছে আকাশে! নিচ থেকে উপরে দাগ টানো।',[f'M{x} {b} L{x} {t}' for x,b,t in ((200,1330,560),(450,1330,470),(700,1330,560),(950,1330,470))],GRASS+''.join(pic('az-11',x+20,t-120,190) for x,t in ((200,560),(450,470),(700,560),(950,470))),bg='#e3f2fd',band='#fff')
page('তারা খসে পড়ে','Falling stars: a slanting line','তারা খসে পড়ছে! বাঁকা করে নিচে দাগ টানো।',[f'M{x} {y} L{x-330} {y+380}' for x,y in ((520,390),(960,390),(520,990),(960,990))],''.join(pic('bn-8',x+62,y-72,150) for x,y in ((520,390),(960,390),(520,990),(960,990))),bg='#e8e6fa',band='#fff')
B4=((190,390),(640,390),(190,1000),(640,1000))
page('বল গড়িয়ে নামে','The ball rolls down','বল গড়িয়ে নামছে! উপর থেকে বাঁকা দাগ টানো।',[f'M{x} {y} L{x+320} {y+370}' for x,y in B4],draw(''.join(f'<path d="M{x-10} {y+45} L{x+320} {y+427} H{x-10}Z" fill="#cdeab8"/>' for x,y in B4))+''.join(pic('az-2',x-20,y-92,130) for x,y in B4),bg='#f6fbf0')
Z=lambda y,n,a:poly([(270+600*i/n,y+(a if i%2==0 else -a)) for i in range(n+1)])
page('পাহাড়ে ওঠো, পাহাড় থেকে নামো','Up and down the mountains','উটের সঙ্গে চলো! উপরে ওঠো, নিচে নামো।',[Z(400,8,50),Z(700,6,64),Z(1000,4,80),Z(1300,2,88)],rows(Y4,c='#fbeed6')+both(Y4,'bn-5','bn-7',175,165,True),band='#fff')
# --- curves
page('নৌকা চলে ঢেউয়ের উপর','The boat rides the waves','নৌকা চলছে ঢেউয়ের উপর! ঢেউয়ের মতো দাগ টানো।',[wave(270,870,y,a,n) for y,a,n in ((400,34,6),(700,56,5),(1000,78,4),(1300,88,3))],rows(Y4)+both(Y4,'bn-32','bn-3',170,165,False,True),band='#fff')
arc=lambda y,n,h,up:f'M270 {y}'+''.join(f' C{270+600/n*(i+.08):.0f} {y-h*up:.0f} {270+600/n*(i+.92):.0f} {y-h*up:.0f} {270+600/n*(i+1):.0f} {y}' for i in range(n))
page('খরগোশ লাফায়','The rabbit hops','খরগোশ লাফায়! লাফিয়ে লাফিয়ে দাগ টানো।',[arc(y+70,n,h,1) for y,n,h in ((400,5,130),(700,4,165),(1000,3,205),(1300,2,215))],rows(Y4,c='#e2f3d3')+both(Y4,'az-18','bn-34',185,165),band='#fff')
page('মাছ ডুব দেয়','The fish dives','মাছ ডুব দিচ্ছে! নিচে নেমে আবার উপরে ওঠো।',[arc(y-70,n,h,-1) for y,n,h in ((400,5,130),(700,4,165),(1000,3,205),(1300,2,215))],rows(Y4)+both(Y4,'bn-3','bn-41',170,165),band='#fff')
RB=[(470,'#f9b3b0'),(385,'#fcdf9b'),(300,'#bfe5b2'),(215,'#b5d6f7')]
page('রংধনু','Rainbow','রংধনু আঁকি! এক পাশ থেকে গোল করে অন্য পাশে যাও।',[f'M{575-r} 1130 A{r} {r} 0 0 1 {575+r} 1130' for r,_ in RB],draw(''.join(f'<path d="M{575-r} 1130 A{r} {r} 0 0 1 {575+r} 1130" fill="none" stroke="{c}" stroke-width="80"/>' for r,c in RB)+''.join(f'<path d="M{x-190} 1330 a70 70 0 0 1 20 -138 a95 95 0 0 1 180 -30 a85 85 0 0 1 160 40 a64 64 0 0 1 20 128Z" fill="#fff" stroke="#1c2b52" stroke-width="8" stroke-linejoin="round"/>' for x in (235,875)))+pic('az-19',575,400,240),bg='#eaf6fe',band='#ffffff',w=42)
def loops(y,n,r):
    s=500/n; P=[]
    for i in range(n*40+1): t=i/40; P.append((330+s*t-r*1.0*math.sin(2*math.pi*t),y+r*math.cos(2*math.pi*t)))
    return poly(P)
page('পাখি ঘুরে ঘুরে ওড়ে','The bird flies in loops','পাখি উড়ছে ঘুরে ঘুরে! তুমিও ঘুরে ঘুরে দাগ টানো।',[loops(y,n,r) for y,n,r in ((440,4,78),(810,3,104),(1200,2,130))],rows([440,810,1200],330,'#e3f2fd')+both([440,810,1200],'bn-33','az-14',170,170,True),band='#fff',w=44)
C=lambda x,y,r,k:f'M{x+k*r*.72:.0f} {y-r*.8:.0f} C{x-k*r*.95:.0f} {y-r*1.05:.0f} {x-k*r*.95:.0f} {y+r*1.05:.0f} {x+k*r*.72:.0f} {y+r*.8:.0f}'
page('চাঁদের মতো বাঁকা','Curved like the moon','চাঁদের মতো বাঁকা দাগ! উপর থেকে ঘুরে নিচে নামো।',[C(x,y,175,k) for y,k in ((700,1),(1180,-1)) for x in (230,575,920)],pic('bn-51',575,340,230),bg='#eceafb',band='#fff')
# --- round
Q=[(320,520),(830,520),(320,1080),(830,1080)]
page('গোল গোল','Round and round','গোল গোল! ঘুরে এসে শুরুর জায়গায় থামো।',[circle(x,y,190) for x,y in Q],''.join(pic(k,x,y,210) for k,(x,y) in zip(('az-2','az-15','bn-29','bn-16'),Q)))
def bus(y,c): return f'<rect x="150" y="{y-330}" width="850" height="330" rx="60" fill="{c}" stroke="#1c2b52" stroke-width="9"/>'+''.join(f'<rect x="{x}" y="{y-280}" width="150" height="120" rx="20" fill="#e3f2fd" stroke="#1c2b52" stroke-width="8"/>' for x in (205,400,595,790))+''.join(f'<circle cx="{x}" cy="{y}" r="122" fill="#fff" stroke="#1c2b52" stroke-width="0"/>' for x in (350,800))
page('গাড়ির চাকা','Wheels of the bus','গাড়ির চাকা ঘোরে! গোল করে চাকা আঁকো।',[circle(x,y,92) for y in (680,1240) for x in (350,800)],draw(bus(680,'#ffd75e')+bus(1240,'#ff9d8a')))
E=[(220,760),(575,760),(930,760),(400,1180),(755,1180)]
page('মুরগির ডিম','Eggs','মুরগি ডিম পেড়েছে! লম্বা গোল দাগ টানো।',[circle(x,y,118,158) for x,y in E],pic('az-8',575,400,300),bg='#fff8e6',band='#fff')
page('শামুকের ঘর','The snail’s house','শামুক চলে আস্তে আস্তে! মাঝখান থেকে ঘুরে ঘুরে বাইরে এসো।',[spiral(520,800,20,345,3.25)],draw('<path d="M150 1260 C160 1180 260 1150 420 1160 H800 C900 1150 900 1000 890 850 C880 700 1040 700 1040 840 C1040 1060 1010 1260 860 1270 H190 C160 1275 148 1270 150 1260Z" fill="#fbd3a4" stroke="#1c2b52" stroke-width="9" stroke-linejoin="round"/><path d="M925 740 L905 620 M1005 735 L1035 620" stroke="#1c2b52" stroke-width="9" stroke-linecap="round"/><circle cx="905" cy="606" r="19" fill="#1c2b52"/><circle cx="1035" cy="606" r="19" fill="#1c2b52"/><circle cx="985" cy="830" r="13" fill="#1c2b52"/><path d="M965 900 q34 26 60 -6" fill="none" stroke="#1c2b52" stroke-width="8" stroke-linecap="round"/><circle cx="520" cy="800" r="395" fill="#ffe9c7" stroke="#1c2b52" stroke-width="9"/>')+GRASS,band='#fff',w=60)
page('জিলিপি','Jalebi','গরম গরম জিলিপি! ঘুরে ঘুরে প্যাঁচ দাও।',[spiral(x,y,16,205,2.5) for x,y in Q],draw(''.join(f'<path d="{spiral(x,y,16,205,2.5)}" fill="none" stroke="#f0962e" stroke-width="66" stroke-linecap="round" stroke-linejoin="round"/>' for x,y in Q)),bg='#fff6e3',band='#ffe0ad',w=46)
# --- paths
PF='পথের বাইরে যেও না • Stay on the path'
R1='M250 520 C250 760 900 420 900 700 C900 960 240 700 240 980 C240 1240 900 980 900 1290'
page('বিড়ালকে মাছের কাছে নিয়ে যাও','Take the cat to the fish','বিড়ালের খিদে পেয়েছে! ওকে মাছের কাছে নিয়ে যাও।',[R1],road(R1)+pic('az-3',250,370,235)+pic('az-6',900,1430,235)+pic('bn-7',1020,450,190)+pic('bn-34',130,770,140)+pic('bn-7',540,1330,220)+pic('bn-34',1030,1000,140),'#eef8e6','#fbeed6',10,PF)
R2='M240 460 L900 460 L900 740 L250 740 L250 1020 L900 1020 L900 1260'
HOUSE='<path d="M760 1400 L900 1290 L1040 1400Z" fill="#ff8a75" stroke="#1c2b52" stroke-width="9" stroke-linejoin="round"/><rect x="790" y="1400" width="220" height="150" fill="#fff3d6" stroke="#1c2b52" stroke-width="9"/><rect x="868" y="1450" width="64" height="100" fill="#8d5a3b" stroke="#1c2b52" stroke-width="7"/>'
page('গাড়ি বাড়ি যায়','The car goes home','গাড়ি বাড়ি যাবে! রাস্তা ধরে চলো, মোড়ে ঘোরো।',[R2],road(R2)+draw(HOUSE)+pic('bn-45',200,330,230)+pic('bn-7',575,600,150)+pic('bn-7',575,880,150)+pic('bn-34',330,1290,170)+pic('bn-7',560,1300,210),'#eef8e6','#fbeed6',10,PF)
R3='M230 520 L420 1130 L575 560 L735 1130 L920 520'
page('হাতি কলা খাবে','The elephant wants bananas','হাতি কলা খাবে! নিচে নামো, উপরে ওঠো।',[R3],road(R3,130)+pic('bn-10',220,370,250)+pic('bn-13',940,370,220)+pic('bn-7',575,1370,230)+pic('bn-34',200,1330,150)+pic('bn-34',950,1330,150),'#eef8e6','#fbeed6',10,PF)
R4=spiral(575,900,470,60,2.4,math.pi)
page('পাখি বাসায় ফেরে','The bird goes to its nest','পাখি বাসায় ফিরবে! ঘুরে ঘুরে মাঝখানে যাও।',[R4],road(R4,116)+pic('bn-33',135,1070,200,True)+pic('az-14',575,900,150),'#eef8e6','#fbeed6',10,PF)
# --- parts of letters
page('মাত্রা আর দাঁড়ি','Top line and upright line','বাংলা অক্ষরের মাত্রা আর দাঁড়ি! আগে পাশে, তারপর নিচে।',sum([[f'M{x-170} {y} L{x+170} {y}',f'M{x+70} {y} L{x+70} {y+370}'] for y in (430,1000) for x in (310,840)],[]),draw(''.join(f'<rect x="{x-235}" y="{y-80}" width="470" height="510" rx="34" fill="#f4f7fc"/>' for y in (430,1000) for x in (310,840))),foot='এগুলো দিয়েই অক্ষর হয় • Letters are made of these')
T=lambda x,y:f'M{x+130} {y-190} L{x-150} {y} L{x+130} {y+190}'
page('ব-এর কোণ','The corner of ব','ব লিখতে এই কোণ লাগে! বাঁ দিকে যাও, তারপর ডান দিকে ফেরো।',[T(x,y) for y in (600,1130) for x in (310,840)],draw(''.join(f'<rect x="{x-235}" y="{y-245}" width="470" height="490" rx="34" fill="#f4f7fc"/>' for y in (600,1130) for x in (310,840)))+'<div style="position:absolute;left:0;right:0;top:196px;text-align:center;font-size:120px;font-weight:700;line-height:1.2;color:#1e6fe0">ব</div>',foot='এগুলো দিয়েই অক্ষর হয় • Letters are made of these')
page('l c o v: ছোট ছোট অক্ষর','First English letters','এবার ইংরেজি! এল, সি, ও, ভি। তুমি পেরে গেছ!',['M310 380 L310 800',C(850,600,190,1),circle(310,1150,185),'M690 970 L840 1340 L990 970'],draw(''.join(f'<rect x="{x-235}" y="{y-265}" width="470" height="530" rx="34" fill="#f4f7fc"/>' for x,y in ((310,600),(840,600),(310,1150),(840,1150)))),foot='এরপর বর্ণমালার বই • Next: the Alphabet book')
COVER=f'<body style="background:#e3f2fd"><h1 style="top:120px;font-size:120px;color:#17407f">আগে দাগ টানা</h1><h2 style="top:280px;font-size:56px">First Lines</h2>{draw(f"""<rect x="70" y="420" width="1010" height="860" rx="60" fill="#fff"/>"""+"".join(f"""<path d="{d}" fill="none" stroke="{c}" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/>""" for d,c in ((poly([(330+80*i,(560 if i%2 else 640)) for i in range(7)]),"#fb8c00"),(wave(330,810,860,60,4),"#1e6fe0"),(spiral(575,1110,10,120,2.2),"#e53935"))))}{pic("az-3",200,600,190)}{pic("az-6",950,600,180)}{pic("bn-32",200,870,200)}{pic("bn-31",950,860,190)}{pic("az-18",210,1130,210)}{pic("bn-34",940,1130,180)}<div style="position:absolute;left:0;right:0;top:1340px;text-align:center;font-size:48px;line-height:1.5;font-weight:600">অক্ষর লেখার আগে হাত তৈরি<br><span style="font-size:36px;color:#56627d">Little hands get ready to write • 3+</span></div>'
D=f'{OUT}/pages/lines'; Tn=f'{OUT}/thumbs/lines'; os.makedirs(D,exist_ok=True); os.makedirs(Tn,exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome'); g=b.new_page(viewport={'width':1150,'height':1628})
    for n,h in enumerate([COVER]+[p[0] for p in PAGES],1):
        g.set_content(f'<!DOCTYPE html><meta charset="utf-8"><style>{CSS}</style>{h}'); g.evaluate('document.fonts.ready'); g.wait_for_timeout(80)
        im=Image.open(io.BytesIO(g.screenshot())).convert('RGB'); im.save(f'{D}/{n:03d}.webp',quality=86,method=6); im.resize((240,340),Image.LANCZOS).save(f'{Tn}/{n:03d}.webp',quality=82)
    b.close()
json.dump({'title':'First Lines','bn':'আগে দাগ টানা','color':'#1e6fe0','sort':5},open(D+'/book.json','w'),ensure_ascii=False)
os.makedirs(OUT+'/guides',exist_ok=True); json.dump({str(i):p[1] for i,p in enumerate(PAGES,2)},open(OUT+'/guides/lines.json','w'),separators=(',',':'))
json.dump([[f'line-{i}',p[2]] for i,p in enumerate(PAGES,2)],open(OUT+'/say-lines.json','w'),ensure_ascii=False,indent=0)
print(len(PAGES)+1,'pages')
