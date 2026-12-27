# Turns the clips downloaded from the "Sara Audio Maker" Gemini canvas (voice Sulafat) into assets/audio/<id>.mp3
# Run: python3 tools/make_audio.py <sara-audio.txt>     Needs: ffmpeg, numpy.
import base64,sys,re,os,subprocess,numpy as np
f=sys.argv[1]; OUT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/assets/audio'; os.makedirs(OUT,exist_ok=True); R=[]; GAP=.6 if '--page' in sys.argv else .9
for l in open(f,encoding='utf-8'):
    if l.count('\t')<3: continue
    i,m,t,d=l.rstrip('\n').split('\t'); sr=int(re.search(r'rate=(\d+)',m)[1]); a=np.frombuffer(base64.b64decode(d),'<i2').astype(float)/32768
    n=int(sr*.02); e=np.sqrt((a[:len(a)//n*n].reshape(-1,n)**2).mean(1)); on=np.where(e>max(.008,e.max()*.03))[0]
    s,z=max(0,(on[0]-5)*n),min(len(a),(on[-1]+13)*n); b=a[s:z]
    keep=np.ones(len(b),bool); o=on-on[0]+5 if on[0]>=5 else on # long pauses are shortened: 0.9 s, or 0.6 s with --page
    for p,q in zip(o[:-1],o[1:]):
        if (q-p)*.02>GAP: h=int(GAP*25); keep[int((p+h)*n):int((q-h)*n)]=False
    b=b[keep]
    gaps=np.diff(on); seg=1+int((gaps>7).sum()); lg=gaps.max()*.02 if len(gaps) else 0
    (b*32767).astype('<i2').tofile('t.raw')
    subprocess.run(['ffmpeg','-y','-loglevel','error','-f','s16le','-ar',str(sr),'-ac','1','-i','t.raw','-af','loudnorm=I=-17:TP=-1.5:LRA=11,afade=t=in:d=0.02','-ar','24000','-ac','1','-b:a','64k',f'{OUT}/{i}.mp3'],check=True)
    R.append((i,t,round(len(a)/sr,1),round(len(b)/sr,1),seg,round(lg,1)))
print(len(R)); 
for r in sorted(R,key=lambda r:-r[3]): print(*r)
