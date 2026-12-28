import sys,json,numpy as np
from PIL import Image,ImageDraw,ImageFont
from skimage.morphology import skeletonize
from fontTools.ttLib import TTFont
import os
def ttf(f,s,w):
    p=f'/tmp/{f}-{w}.ttf'
    if not os.path.exists(p): t=TTFont(f'/home/claude/work/node_modules/@fontsource/{f}/files/{f}-{s}-{w}-normal.woff2'); t.flavor=None; t.save(p)
    return p
def nodots(a): # the dotted circle that a font shows under a lone sign
    from scipy.ndimage import label
    L,n=label(a); return np.isin(L,[i for i in range(1,n+1) if (L==i).sum()>1100])
def glyph(ch):
    en=ord(ch[0])<128; ft=ImageFont.truetype(ttf('andika','latin',400) if en else ttf('noto-sans-bengali','bengali',400),520); im=Image.new('L',(1500,1000)); ImageDraw.Draw(im).text((160,120),ch,font=ft,fill=255); a=np.array(im)>127; a=nodots(a) if ch in 'ংঃঁ' else a; ys,xs=np.where(a); return a[ys.min()-14:ys.max()+15,xs.min()-14:xs.max()+15]
if __name__=='__main__':
    T=[]
    for ch in sys.argv[1]:
        a=glyph(ch); s=skeletonize(a); H,W=a.shape; im=np.full((H,W,3),255,np.uint8); im[a]=(200,210,225); 
        for y,x in np.argwhere(s): im[max(0,y-2):y+3,max(0,x-2):x+3]=(220,30,30)
        I=Image.fromarray(im); d=ImageDraw.Draw(I)
        for x in range(0,W,50): d.line([(x,0),(x,H)],fill=(150,150,150)); d.text((x+2,2),str(x),fill=(0,0,200))
        for y in range(0,H,50): d.line([(0,y),(W,y)],fill=(150,150,150)); d.text((2,y+2),str(y),fill=(0,0,200))
        T.append(I)
    O=Image.new('RGB',(sum(i.width+20 for i in T),max(i.height for i in T)),'white'); x=0
    for i in T: O.paste(i,(x,0)); x+=i.width+20
    O=O.resize((O.width*3//2,O.height*3//2)); O.save(sys.argv[2])
