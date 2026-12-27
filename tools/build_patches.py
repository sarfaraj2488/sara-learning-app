# Small corrections drawn over photo pages. Only the corrected boxes are stored (patches/), never the photos.
# Run: python3 tools/build_patches.py <node_modules> <original pages folder>
import sys,os,io,json,base64,glob,hashlib,numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
NM,SRC=sys.argv[1:3]; ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT=ROOT+'/patches'
b64=lambda p:base64.b64encode(open(p,'rb').read()).decode()
CSS=''.join(f"@font-face{{font-family:{n};font-weight:{w};src:url(data:font/woff2;base64,{b64(f'{NM}/@fontsource/{f}/files/{f}-{s}-{w}-normal.woff2')})}}" for n,f,s in [('N','noto-sans','latin'),('B','noto-sans-bengali','bengali')] for w in (400,700))+'*{box-sizing:border-box;margin:0}body{background:transparent;font-family:N,B;color:#1f2937}'
pic=lambda n,sz:f'<img style="width:{sz}px;height:{sz}px;object-fit:contain" src="data:image/svg+xml;base64,{b64(ROOT+"/colour/pictures/c/"+n+".svg")}">'
APPLE,MANGO,BALL,STAR,BIRD='az-1','az-13','az-2','bn-8','bn-33'
P={}
def add(b,p,x,y,w,h,html='',style=''): P.setdefault((b,p),[]).append((x,y,w,h,html,style))
C='display:flex;align-items:center;justify-content:center;text-align:center;'
def two(e,b,s=26,c='#1f2937'): return f'<div style="font-size:{s}px;line-height:1.5;color:{c}">{e}<br>{b}</div>'
# names and ages
for a in [('animals',1,310,1167,540,44),('body',1,380,1142,400,124),('body',18,400,1066,350,84),('colours',1,380,1182,400,120),('days-months',1,290,1167,580,40),('family',1,310,1224,540,44),('food',1,280,1176,600,48),('nature',1,310,1169,540,44),('numbers-11-20',1,290,1330,590,62),('numbers',1,380,1282,400,106),('shan',1,50,1164,1070,56)]: add(*a)
for n in range(1,19): add('body',n,68,1552,520,42,'<div style="font-size:18px;color:#94a3b8;line-height:38px;padding-left:9px">My Body Workbook / আমার শরীরের খাতা</div>')
for n in range(1,20): add('numbers',n,68,1552,420,42,'<div style="font-size:18px;color:#94a3b8;line-height:38px;padding-left:9px">Numbers 1-10 / ১-১০ সংখ্যা</div>')
add('animals',2,86,786,960,90,two('<b>4. Little ones can join too.</b> They can look, point, and clap.','<b>৪. ছোটরাও যোগ দিতে পারে।</b> তারা দেখতে, আঙুল দেখাতে ও তালি দিতে পারে।',25))
add('body',2,142,696,370,90,'<div style="font-size:24px;line-height:1.5">Little ones can look, listen and point along.</div>')
add('body',2,656,696,390,90,'<div style="font-size:24px;line-height:1.5">ছোটরা দেখতে, শুনতে ও আঙুল দিয়ে দেখাতে পারে।</div>')
add('colours',2,100,1036,950,188,two('<b>For little ones:</b> only look, listen and point at the big colours and shapes. No crayon work yet.','<b>ছোটদের জন্য:</b> শুধু দেখা, শোনা আর বড় রং ও আকারের দিকে আঙুল দেখানো। এখনো রং করার কাজ নয়।',26))
add('numbers',2,100,944,950,136,two('<b>For little ones:</b> only look, listen and point. No writing yet.','<b>ছোটদের জন্য:</b> শুধু দেখবে, শুনবে আর আঙুল দিয়ে দেখাবে। এখন লেখা নয়।',26))
add('days-months',21,60,760,1010,50,'<b style="font-size:25px">Happy Birthday! শুভ জন্মদিন!</b>',C)
add('family',2,84,546,980,82,two('<b>Praise every try.</b> Hug, clap, and smile. Little ones can look, listen, and point too.','প্রতিটি চেষ্টায় প্রশংসা করুন। ছোটরাও দেখতে, শুনতে ও আঙুল দেখাতে পারে।',24))
add('family',7,612,1144,440,84,two('I am Sara. I can smile!','আমি সারা। আমি হাসতে পারি!',24))
add('family',8,60,66,1000,72,'<b style="font-size:50px;color:#17223b">Sister and Brother <span style="color:#e11d48">/ বোন ও ভাই</span></b>')
add('family',8,92,866,960,104,two('This is the <b>big sister</b>. This is her <b>little brother</b>.','এ <b>বড় বোন</b>। এ তার <b>ছোট ভাই</b>।',27))
add('family',8,92,1022,960,104,two('She shares her toys. He smiles at her.','বোন খেলনা ভাগ করে। ভাই তার দিকে হাসে।',27))
add('family',8,60,1328,1030,44,'<div style="font-size:26px;color:#475569">Give a gentle hug. আস্তে জড়িয়ে ধরো।</div>',C)
add('family',23,60,142,1040,50,'<div style="font-size:27px;color:#475569">Draw everyone in your family. তোমার পরিবারের সবাইকে আঁকো।</div>')
add('rhymes',1,424,80,300,34,'<b style="font-size:20px;color:#5b4300">For Sara • সারার জন্য</b>',C)
add('rhymes',2,140,1126,920,96,two('Little ones can listen, look and point too.','ছোটরাও শুনতে, দেখতে আর আঙুল দেখাতে পারে।',25))
add('rhymes',32,325,1435,530,24,'<div style="font-size:16px;color:#94a3b8">Traditional rhymes and fables in simple words.</div>',C+'/*flat*/')
add('shan',2,164,1150,890,146,'<div style="font-size:23px;line-height:1.48"><b>Play peekaboo</b> with a card — hide it, then show it: “Peekaboo... cat!” Older children can join in.<br><span style="color:#475569"><b>কার্ড দিয়ে লুকোচুরি খেলো</b> — লুকিয়ে তারপর দেখাও: “টুকি... বিড়াল!” বড়রাও যোগ দিতে পারে।</span></div>','/*flat*/')
add('vehicles',1,90,1108,960,92,two('<b>English + Bengali</b>','ইংরেজি + বাংলা',27),C)
add('vehicles',2,126,528,900,40,'<div style="font-size:24px">Little ones can look and point too. / ছোটরাও দেখতে ও দেখাতে পারে।</div>','/*flat*/')
# wrong words and broken layouts
def colours(x,y,en,bn,opts):
    o=''.join(f'<div style="display:flex;align-items:center;justify-content:center;gap:14px;width:330px;height:94px;border:4px solid #94a3b8;border-radius:50px;margin:0 auto 24px;font-size:27px;font-weight:700"><span style="width:32px;height:32px;border-radius:50%;background:{c}"></span>{e} {b}</div>' for e,b,c in opts)
    add('animals',22,x,y,470,472,f'<div style="text-align:center;font-size:26px;font-weight:700;line-height:1.45;margin-bottom:20px">What colour is the {en}?<br>{bn} রং কী?</div>{o}')
R,Y,B,U,V,O=('Red','লাল','#ef4444'),('Yellow','হলুদ','#facc15'),('Blue','নীল','#3b82f6'),('Green','সবুজ','#22c55e'),('Purple','বেগুনি','#7c3aed'),('Orange','কমলা','#fb923c')
colours(78,370,'apple','আপেলের',[R,Y,B]); colours(600,370,'mango','আমের',[B,Y,R]); colours(78,1048,'grape','আঙুরের',[V,U,O]); colours(600,1048,'banana','কলার',[R,B,Y])
D=[('Sunday','রবিবার','#f59e0b'),('Monday','সোমবার','#3b82f6'),('Tuesday','মঙ্গলবার','#ec4899'),('Wednesday','বুধবার','#22a55e'),('Thursday','বৃহস্পতিবার','#ea6a12'),('Friday','শুক্রবার','#8b5cf6'),('Saturday','শনিবার','#0ea5b7')]
add('days-months',7,44,884,1106,184,'<div style="display:flex;gap:9px;width:1062px">'+''.join(f'<div style="flex:1;background:#fff;border-radius:16px;box-shadow:0 3px 10px #0000001a;height:160px;margin-top:8px;text-align:center;padding-top:12px"><div style="font-size:40px;color:{c};line-height:1.2">{i+1}</div><b style="font-size:22px;line-height:1.45;display:block">{e}</b><b style="font-size:21px">{b}</b></div>' for i,(e,b,c) in enumerate(D))+'</div>')
add('food',24,334,852,196,50,'<b style="font-size:29px;background:#fff;padding:0 8px">Leaf পাতা</b>',C+'background:#fff;border-radius:12px;'); add('food',24,640,852,176,50,'<b style="font-size:29px;background:#fff;padding:0 8px">Fish মাছ</b>',C+'background:#fff;border-radius:12px;')
T=lambda e,b:f'<b style="font-size:43px;color:#17223b">{e} <span style="color:#14a05a">{b}</span></b>'
add('nature',8,64,62,1000,66,T('Leaf and river!','পাতা ও নদী!')); add('nature',9,64,62,1000,66,T('Pond and mountain!','পুকুর ও পাহাড়!'))
def grp(n,i,s,per=10): return ''.join('<div style="display:flex;gap:7px">'+pic(i,s)*min(per,n-k)+'</div>' for k in range(0,n,per))
add('numbers-11-20',18,240,192,910,894,''.join(f'<div style="position:absolute;left:150px;top:{y-192}px;width:690px;height:134px;background:#fff;border-radius:22px;box-shadow:0 3px 10px #0000001a;display:flex;flex-direction:column;justify-content:center;gap:6px;padding-left:26px">{grp(n,i,54)}</div><span style="position:absolute;left:14px;top:{y-192+56}px;width:20px;height:20px;border-radius:50%;background:#0f8f7f"></span><span style="position:absolute;left:112px;top:{y-192+56}px;width:20px;height:20px;border-radius:50%;background:#0f8f7f"></span>' for y,n,i in [(206,15,APPLE),(366,11,BALL),(574,20,STAR),(780,12,BIRD),(942,18,MANGO)]))
add('numbers-11-20',18,64,1100,1010,72,'<div style="font-size:19px;color:#64748b;line-height:1.5">Parent: groups are 15 apples, 11 balls, 20 stars, 12 birds, 18 mangoes. দলগুলো: ১৫ আপেল, ১১ বল, ২০ তারা, ১২ পাখি, ১৮ আম।</div>')
def stars(n,w): return f'<div style="display:flex;width:{w}px;justify-content:center;align-items:center;height:100%">'+pic(STAR,46)*10+('<span style="width:26px"></span>' if n>10 else '')+pic(STAR,46)*(n-10)+'</div>'
for y,n in ((272,14),(590,17),(906,12),(1224,19)): add('numbers-11-20',21,70,y,1080,74,stars(n,1004))
add('numbers-11-20',23,70,464,1080,76,stars(17,1004))
import shutil; shutil.rmtree(OUT,ignore_errors=True); os.makedirs(OUT); man={}
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path='/usr/bin/google-chrome'); g=br.new_page(viewport={'width':1150,'height':1650})
    for (b,n),items in sorted(P.items()):
        f=glob.glob(f'{SRC}/{b}/{n:03d}.*')[0]; im=np.array(Image.open(f).convert('RGB')).astype(float); L=[]
        for k,(x,y,w,h,html,st) in enumerate(items):
            w=min(w,im.shape[1]-x); a=im[max(y-3,0):y,x:x+w].mean(0); z=im[y+h:y+h+3,x:x+w].mean(0); t=np.linspace(0,1,h)[:,None,None]; bg=a[None]*(1-t)+z[None]*t
            if 'flat' in st: bg=np.ones((h,w,3))*np.median(im[y:y+h,x:x+w].reshape(-1,3),axis=0)
            if html:
                g.set_content(f'<!DOCTYPE html><meta charset=utf-8><style>{CSS}</style><div id=q style="position:absolute;left:0;top:0;width:{w}px;height:{h}px;overflow:hidden;{st}">{html}</div>'); g.evaluate('document.fonts.ready'); g.wait_for_timeout(30)
                if g.evaluate('(()=>{const q=document.querySelector("#q");return q.scrollHeight>q.clientHeight+3||q.scrollWidth>q.clientWidth+3})()'): print('TOO BIG',b,n,k,g.evaluate('[q.scrollWidth,q.scrollHeight]'),w,h)
                o=np.array(Image.open(io.BytesIO(g.screenshot(omit_background=True,clip=dict(x=0,y=0,width=w,height=h)))).convert('RGBA')).astype(float); al=o[...,3:]/255; bg=bg*(1-al)+o[...,:3]*al
            nm=f'{b}-{n:03d}-{k}.webp'; Image.fromarray(bg.clip(0,255).astype('uint8')).save(f'{OUT}/{nm}',quality=92,method=5); L.append([nm,x,y])
        man[f'{b}/{n:03d}']=L
    br.close()
json.dump(man,open(OUT+'/patches.json','w'),indent=0); print(len(man),'pages',sum(map(len,man.values())),'boxes')
