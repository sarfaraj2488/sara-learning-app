import json,re,sys,numpy as np
sys.path.insert(0,'repo/tools/letters')
from fitk import *
from letter_strokes import smooth
from rt import stroke
gs=lambda P,s:np.c_[gaussian_filter1d(P[:,0],s,mode='nearest'),gaussian_filter1d(P[:,1],s,mode='nearest')]
def path(q,step=13):
    l=np.hypot(*np.diff(q,axis=0).T).sum();n=max(3,round(l/step));return smooth([tuple(x) for x in q[np.linspace(0,len(q)-1,n).round().astype(int)]])
F={}
for l in open('teach/free.jsonl'):
    if l.strip().startswith('{'):
        d=json.loads(l)
        if d.get('data',{}).get('free'): F[d['id']]=[res(clean(s),3) for s in d['data']['strokes']]
A={};B={}
for i,S in F.items(): # 1: his own hand, levelled, enlarged and smoothed
    m=S[0];a=np.arctan2(*(m[-1]-m[0])[::-1]);c,s=np.cos(-a),np.sin(-a);r=lambda P:(P-m[0])@np.array([[c,s],[-s,c]])
    S=[r(P) for P in S];S=[gs(P,3.5) for P in S];S[0][:,1]=0
    body=np.vstack(S[1:]);x0=min(body[:,0])-12;x1=max(body[body[:,1]>4][:,0].max(),S[2][-1,0] if i in('bn-1','bn-2') else 0)
    if i in('bn-1','bn-2'):
        e=S[2];top=e[:,1]<9;up=np.where(top)[0];last=body[body[:,1]>25][:,0].max();x1=last+26 # the last bit to the right follows the top line
        k=[j for j in range(len(e)) if e[j,0]<=x1 or e[j,1]>12];e=e[:max(k)+1];e[:,1]=np.maximum(e[:,1],0);S[2]=e
    else: x1+=12
    S[0]=np.c_[np.linspace(x0,x1,30),np.zeros(30)]
    al=np.vstack(S);mn=al.min(0);sz=np.ptp(al,axis=0);k=330/max(sz);S=[(P-mn)*k+24 for P in S];A[i]=[L[i][0],[round(sz[0]*k+48),round(sz[1]*k+48)],'',[path(P) for P in S]]
R=run()
for i in F: # 2: the printed shape, in his order, without the little stem
    ch=L[i][0];S=[x[1] for x in R[i]]
    if i=='bn-1': S=[S[0],S[1],gs(stroke(ch,[(309,232),(412,304),(413,34),(468,32)])[0],4)]
    if i=='bn-2': S=[S[0],S[1],gs(stroke(ch,[(309,266),(412,338),(413,68),(480,66),(550,100),(550,348),(550,68),(608,66)])[0],4)]; S[0]=np.c_[np.linspace(30,606,40),np.full(40,66)]
    B[i]=[ch,L[i][1],'',[path(P,11) for P in S]]
json.dump([A,B],open('teach/two.json','w'),ensure_ascii=False)
T=[('ক','আপনার হাতের আকৃতি','আপনার লেখাটাই, শুধু সোজা আর মসৃণ করা।'),('খ','বইয়ের মতো আকৃতি, আপনার ক্রম','আ-র দুই দাঁড়ি এক টানে। অ-র দাঁড়ি উঠে মাত্রা ধরে ডানে যায়।')]
t=open('pick.py').read();H=re.search(r"H='''(.*?)'''\+g",t,re.S)[1].replace('ক, খ, না গ?','ক, না খ?');J=re.search(r"ensure_ascii=False\)\+'''(;\nT\.forEach.*?)'''\n",t,re.S)[1].replace('\\\\','\\')
J=J.replace('const [ch,w,h,v]=O[i],[shape,P]=v[n]',"const [ch,[w,h],,P]=O[n][i],shape=P.map(d=>`<path d=\"${d}\" fill=\"none\" stroke=\"#dbe3ee\" stroke-width=\"34\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>`).join('')").replace('in O)','in O[0])').replace("${vb}","-24 -24 ${w+48} ${h+48}")
open('/mnt/user-data/outputs/Sara four letters.html','w').write(H+open('repo/assets/guide.js').read()+'</script><script>const O='+json.dumps([A,B],ensure_ascii=False)+',T='+json.dumps(T,ensure_ascii=False)+J)
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome');g=b.new_page(viewport={'width':1000,'height':750});e=[];g.on('pageerror',lambda x:e.append(str(x)));g.goto('file:///mnt/user-data/outputs/Sara four letters.html');g.wait_for_timeout(300);g.screenshot(path='/tmp/pick.png',full_page=True);g.locator('button').nth(5).click();g.wait_for_timeout(9000);g.locator('button').nth(5).screenshot(path='/tmp/p5.png');print(e)
