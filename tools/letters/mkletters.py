import json,re,sys,base64,numpy as np
sys.path.insert(0,'/home/claude/work/repo/tools/letters')
from fitk import run,L
from letter_strokes import smooth
R=run();DOT={'bn-45':(229,379),'bn-46':(155,379),'bn-47':(138,323)}
for i in L:
    P=[]
    for _,q in R[i]:
        l=np.hypot(*np.diff(q,axis=0).T).sum() if len(q)>1 else 0
        if l<60 or np.ptp(q,axis=0).max()<26: c=q.mean(0);P.append(f'M{c[0]-7:.1f} {c[1]:.1f} L{c[0]+7:.1f} {c[1]:.1f}');continue
        n=max(4,round(l/11));P.append(smooth([tuple(x) for x in q[np.linspace(0,len(q)-1,n).round().astype(int)]]))
    if i in DOT: x,y=DOT[i];P.append(f'M{x-7} {y} L{x+7} {y}')
    L[i][3]=P
A='/home/claude/work/repo/assets/';json.dump(L,open(A+'guides/letters.json','w'),ensure_ascii=False,separators=(',',':'))
__import__('subprocess').run([sys.executable,'/home/claude/work/repo/tools/letters/baloo_four.py','/home/claude/work/node_modules'],check=True); L=json.load(open(A+'guides/letters.json')) # the four letters in their Baloo shape
col=['#e53935','#1e6fe0','#fb8c00','#7e3fbf']
def sv(v):
    n,(w,h),o,P=v;s='';used=[]
    for i,d in enumerate(P):
        x,y=map(float,re.findall(r'-?\d+\.?\d*',d)[:2]);X=x+38*sum(abs(x-a)+abs(y-b)<50 for a,b in used);used.append((x,y))
        s+=f'<path d="{d}" fill="none" stroke="{col[i]}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" marker-end="url(#m{i})"/><circle cx="{X}" cy="{y}" r="19" fill="{col[i]}"/><text x="{X}" y="{y+9}" text-anchor="middle" font-size="26" font-weight="700" fill="#fff">{"১২৩৪"[i]}</text>'
    return f'<svg viewBox="-12 -12 {w+24} {h+24}" aria-hidden="true">{f'<path d="{o}" fill="#dde4ee"/>' if o else ''.join(f'<path d="{d}" fill="none" stroke="#dde4ee" stroke-width="36" stroke-linecap="round" stroke-linejoin="round"/>' for d in P)}{s}</svg>'
f='/mnt/user-data/outputs/Sara letter strokes.html';t=open(f).read()
t=re.sub(r'(<button data-i="([^"]+)"[^>]*>)<svg.*?</svg>',lambda m:m[1]+sv(L[m[2]]),t,flags=re.S)
a=t.index('window.LETTERS=Promise.resolve(')+len('window.LETTERS=Promise.resolve(');b=t.index(');const A=',a);t=t[:a]+json.dumps(L,ensure_ascii=False,separators=(',',':'))+t[b:]
t=re.sub(r'<p>.*?</p>','<p>আপনার নিজের হাতের ক্রম, অক্ষরের মাঝখানে বসানো। ১, ২, ৩ হলো দাগের ক্রম। অক্ষরে চাপলে বড় করে দেখাবে, তারপর লিখে দেখতে পারবেন। কিছু ঠিক না লাগলে "ভুল" চাপুন।</p>',t,count=1,flags=re.S)
open(f,'w').write(t)
from collections import Counter;print(Counter(len(v[3]) for v in L.values()),len(json.dumps(L))/1e3)
