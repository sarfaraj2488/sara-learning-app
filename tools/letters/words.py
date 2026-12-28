import json,re,subprocess,sys,numpy as np
sys.path.insert(0,'asr')
src=open('learn/gen.py').read();exec(src[src.index('def segs('):src.index('MEAN={')].replace('import','import'))
A='repo/assets/audio/'
def cut2(f,t,out,e=None): subprocess.run(['ffmpeg','-y','-v','error','-ss',f'{t:.2f}']+(['-t',f'{e-t:.2f}'] if e else [])+['-i',f,'-af','afade=t=in:d=0.03,apad=pad_dur=0.12','-ar','24000','-ac','1','-b:a','64k',out],check=True)
for i in [f'az-{k}' for k in range(1,27)]+[f'bn-{k}' for k in range(1,52)]:
    if i=='bn-50': continue
    S=segs(A+i+'.mp3');cut2(A+i+'.mp3',max(0,S[3 if i in('bn-6','bn-46') else 2]-.06),f'{A}w-{i}.mp3')
import asr
a=asr.load(A+'fa-10.mp3');print([round(x,2) for x in segs(A+'fa-10.mp3')][:12])
for i in ['bn-5','bn-6','bn-10','bn-19','bn-27','bn-31','bn-39','bn-40','bn-45','bn-46','bn-51','az-7','az-9','az-18','az-24']: print(i,asr.hear(np.concatenate([np.zeros(4800,'f4'),asr.load(f'{A}w-{i}.mp3')]),'en'))
S=segs(A+'fa-10.mp3')
for q in range(1,7): print(q,S[q],asr.hear(np.concatenate([np.zeros(4800,'f4'),a[int((S[q]-.05)*16000):int((S[q+1]-.05)*16000)]]),'en'))
