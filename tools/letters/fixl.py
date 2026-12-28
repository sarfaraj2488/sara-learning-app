import json,re,subprocess,sys,numpy as np
s=open('words.py').read();exec(s[s.index('src='):s.index('for i in [f')])
def part(f,a,b,out): subprocess.run(['ffmpeg','-y','-v','error','-ss',f'{a:.2f}','-t',f'{b-a:.2f}','-i',f,'-af',f'afade=t=in:d=0.02,afade=t=out:st={b-a-.08:.2f}:d=0.08,apad=pad_dur=0.15','-ar','24000','-ac','1','-b:a','64k',out],check=True)
for i in ('bn-5','bn-6','bn-27','bn-45','bn-46'):
    S=segs(A+i+'.mp3');part(A+i+'.mp3',0,S[2]-.25,f'{A}l-{i}.mp3');cut2(A+i+'.mp3',S[3]-.06,f'{A}w-{i}.mp3')
part(A+'fa-10.mp3',3.1,4.42,A+'w-bn-50.mp3')
sys.path.insert(0,'asr');import asr
for i in ('l-bn-5','l-bn-6','l-bn-27','l-bn-45','l-bn-46','w-bn-5','w-bn-27','w-bn-45','w-bn-50'): print(i,asr.hear(np.concatenate([np.zeros(4800,'f4'),asr.load(A+i+'.mp3')]),'en'))
