import json,re,numpy as np,unicodedata
from scipy.ndimage import gaussian_filter1d,distance_transform_edt
from rt import sk
L=json.load(open('letters.json'));T={}
for l in open('teach/kamal.jsonl'):
    if not l.strip().startswith('{'): continue
    d=json.loads(l)
    if 'data' in d: T[d['id']]=d['data']
def clean(s):
    P=[tuple(map(float,p.split(','))) for p in s.split()];O=[]
    for p in P:
        if p in O[-8:]: continue
        O.append(p)
    return np.array(O)
def res(P,step=5):
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]
    if d[-1]<8: return P[:1]
    n=max(2,int(d[-1]/step)+1);t=np.linspace(0,d[-1],n);k=np.r_[True,np.diff(d)>0];return np.c_[np.interp(t,d[k],P[k,0]),np.interp(t,d[k],P[k,1])]
def turn(P):
    return P
def fit(ch,P):
    a,s=sk(ch);H,W=a.shape;pad=60;S=np.zeros((H+2*pad,W+2*pad),bool);S[pad:-pad,pad:-pad]=s
    A=np.zeros_like(S);A[pad:-pad,pad:-pad]=a;TH=distance_transform_edt(A);D,I=distance_transform_edt(~S,return_indices=True);P=res(P);P=np.c_[gaussian_filter1d(P[:,0],2,mode='nearest'),gaussian_filter1d(P[:,1],2,mode='nearest')]
    for it in range(14):
        xi=np.clip(P[:,0].round().astype(int)+pad,0,W+2*pad-1);yi=np.clip(P[:,1].round().astype(int)+pad,0,H+2*pad-1);d=D[yi,xi];Q=np.c_[I[1][yi,xi]-pad,I[0][yi,xi]-pad]
        w=(.55*np.clip(1-(d-20)/25,0,1)*np.where(TH[np.clip(P[:,1].round().astype(int)+pad,0,H+2*pad-1),np.clip(P[:,0].round().astype(int)+pad,0,W+2*pad-1)]>27,0,np.where(TH[I[0][yi,xi],I[1][yi,xi]]>29,.12,1)))[:,None];M=(Q-P)*w
        M=np.c_[gaussian_filter1d(M[:,0],3,mode='nearest'),gaussian_filter1d(M[:,1],3,mode='nearest')];P=P+M
        if len(P)>8: P=np.c_[gaussian_filter1d(P[:,0],1.2,mode='nearest'),gaussian_filter1d(P[:,1],1.2,mode='nearest')]
    return P
def run():
    R={}
    for i,v in L.items():
        ch=v[0][0] if i[0]=='a' else v[0]
        R[i]=[(clean(s),) for s in T[i]['strokes']];R[i]=[(c[0],fit(ch,c[0]) if len(res(c[0]))>1 else res(c[0])) for c in R[i]]
    return R
if __name__=='__main__':
    R=run();col=['#e53935','#1e6fe0','#fb8c00','#7e3fbf','#00907f','#333']
    for mode in (0,1):
        c=''
        for i,v in L.items():
            s=''
            for n,x in enumerate(R[i]):
                P=x[mode];d='M'+' '.join(f'{a:.1f},{b:.1f}' for a,b in P)
                if len(P)==1: d+=f' l1 0'
                s+=f'<path d="{d}" fill="none" stroke="{col[n%6]}" stroke-width="8" stroke-linecap="round" marker-end="url(#m)"/><circle cx="{P[0][0]}" cy="{P[0][1]}" r="17" fill="{col[n%6]}"/><text x="{P[0][0]}" y="{P[0][1]+8}" text-anchor="middle" font-size="24" fill="#fff">{n+1}</text>'
            c+=f'<div><svg viewBox="-20 -20 {v[1][0]+40} {v[1][1]+40}"><path d="{v[2]}" fill="#d5dce8"/>{s}</svg><b>{i} {len(R[i])}</b></div>'
        open(f'teach/v{mode}.html','w').write('<meta charset=utf-8><svg width=0 height=0 style="position:absolute"><marker id="m" markerUnits="userSpaceOnUse" markerWidth="34" markerHeight="34" refX="18" refY="17" orient="auto"><path d="M4 4L30 17L4 30Z" fill="#111"/></marker></svg><style>body{margin:8px;font:15px sans-serif;display:grid;grid-template-columns:repeat(10,1fr);gap:8px}svg{width:100%;height:170px}div{border:1px solid #ccc}</style>'+c)
    print({i:len(R[i]) for i in R})
