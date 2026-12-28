# ChatGPT sheets (3 x 2 photos) -> repo/assets/photos/<id>.webp
import os
from PIL import Image,ImageDraw
U='/mnt/user-data/uploads/Downloads/';r=lambda k,a,b:[f'{k}-{i}' for i in range(a,b+1)]
S=[('Six vivid moments of nature',r('bn',1,6)),('Joyful six-scene nature learning grid',r('az',1,6)),('Joyful six-scene learning photo grid',r('bn',7,12)),('Playful six-panel preschool picture grid',r('bn',13,18)),('Six cheerful object and animal portraits',r('bn',19,24)),('Cheerful six-panel learning collection',r('bn',25,30)),('Six cheerful preschool nature and storybook scenes',r('bn',31,36)),('Six-panel nature and everyday treasures',r('bn',37,42)),('Preschool wildlife and nature photo collage',r('bn',43,48)),('Six-scene preschool learning photo grid',r('bn',49,51)+r('az',7,9)),('Six joyful preschool nature treasures',r('az',10,15)),('Joyful six-panel storybook nature collage',r('az',16,21)),('Six cheerful preschool photo panels',r('az',22,26)+['cover'])]
O='repo/assets/photos';os.makedirs(O,exist_ok=True);n=0;T=Image.new('RGB',(13*150,6*170),'white');d=ImageDraw.Draw(T)
for f,ids in S:
    im=Image.open(U+f+'.png').convert('RGB');W,H=im.size;w,h=W/3,H/2;assert abs(W/H-1.5)<.01,(f,W,H)
    for k,i in enumerate(ids):
        c,q=k%3,k//3;t=im.crop((round(c*w)+5,round(q*h)+5,round((c+1)*w)-5,round((q+1)*h)-5)).resize((720,720),Image.LANCZOS);t.save(f'{O}/{i}.webp',quality=82,method=6)
        T.paste(t.resize((148,148)),(n%13*150,n//13*170));d.text((n%13*150+4,n//13*170+152),i,fill='black');n+=1
T.save('photos.png');print(n)
