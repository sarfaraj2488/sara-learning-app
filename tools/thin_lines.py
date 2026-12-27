# Makes the picture outlines as thin as the letter outlines. Solid black parts (eyes, noses, stripes) and every closed area stay.
# Run once after slice_sheets.py: python3 tools/thin_lines.py      Needs: rsvg-convert, potrace, opencv, scipy, scikit-image.
import re,glob,os,subprocess,tempfile,io,numpy as np,cv2
from scipy import ndimage as nd
from skimage.morphology import skeletonize
LINE=14 # artwork units on a page 1000 units high, same as the letters in colour.js
D='colour/pictures'
def raster(svg,w,h):
    p=subprocess.run(['rsvg-convert','-w',str(w),'-h',str(h),'-b','white'],input=svg.encode(),capture_output=True,check=True).stdout
    return cv2.imdecode(np.frombuffer(p,np.uint8),1)
def trace(m,fill,w,h):
    with tempfile.TemporaryDirectory() as t:
        cv2.imwrite(t+'/a.pbm',np.where(m,0,255).astype('uint8')); subprocess.run(['potrace','-s','-t','60','-O','0.6','-a','1.2',t+'/a.pbm','-o',t+'/a.svg'],check=True); s=open(t+'/a.svg').read()
    d=' '.join(re.findall(r'<path d="([^"]+)"',s,re.S)).replace('\n',' ')
    if not d: return ''
    H,W=m.shape; return f'<path transform="scale({w/W:.5f} {h/H:.5f}) {re.search(chr(60)+"g transform=.([^\"]+)",s)[1]}" d="{d}" fill="{fill}"/>'
for f in sorted(glob.glob(D+'/*.svg')):
    s=open(f).read(); w,h=map(int,re.search(r'width="(\d+)" height="(\d+)"',s).groups()); k=2400/h if h>=w else 2400/w; W,H=round(w*k),round(h*k)
    ink=raster(s,W,H).min(axis=2)<128; ink=np.pad(ink,4); dt=cv2.distanceTransform(ink.astype('uint8'),cv2.DIST_L2,5); sk=skeletonize(ink); r=dt[sk]; med=np.median(r); unit=1000/H
    if 2*med*unit<LINE*1.2: print(os.path.basename(f),'already thin',round(2*med*unit,1)); continue
    t=LINE/2/unit; ys,xs=np.where(sk); out=np.zeros(ink.shape,np.uint8)
    for y,x,q in zip(ys,xs,r): cv2.circle(out,(int(x),int(y)),int(round(min(q,t))),255,-1)
    out=cv2.GaussianBlur(out,(0,0),3)>127; out|=sk
    keep=np.zeros_like(ink)
    cl,cn=nd.label(ink,np.ones((3,3))) # separate small solid shapes are eyes: keep them, with their white highlight
    for i,o in enumerate(nd.find_objects(cl)):
        z=cl[o]==i+1; full=nd.binary_fill_holes(z); bh,bw=z.shape
        if max(bh,bw)*unit<110 and full.sum()>.6*bh*bw and z.sum()>.6*full.sum(): out[o]|=z; keep[o]|=full
    out|=cv2.GaussianBlur(((dt>med-t)*255).astype('uint8'),(0,0),2)>127 # stripes, noses and other solid parts keep their shape
    lab,n=nd.label(~out); ar=nd.sum(~out,lab,range(1,n+1)); small=[i+1 for i,a in enumerate(ar) if a*unit*unit<60 and not (~ink[lab==i+1]).mean()>.8]; out|=np.isin(lab,small)
    hl,hn=nd.label(~ink); ha=nd.sum(~ink,hl,range(1,hn+1)); tiny=[i+1 for i,q in enumerate(ha) if q*unit*unit<60 and not keep[hl==i+1].any()] # gaps too small to colour
    for i in tiny: L=lab[hl==i]; L=L[L>0]; out|=lab==(np.bincount(L).argmax() if L.size else -1)
    n0=nd.label(~ink)[1]; new=trace(out[4:-4,4:-4],'#111',w,h); head=re.match(r'<svg[^>]*>',s)[0]
    print(os.path.basename(f),'areas',n0,'->',nd.label(~out)[1])
    cf=f'{D}/c/{os.path.basename(f)}'; c=open(cf).read(); body=re.sub(r'<path[^>]*fill="#111"/>','',c); img=np.pad(raster(body.replace('<svg ','<svg shape-rendering="crispEdges" ',1),W,H),((4,4),(4,4),(0,0)),constant_values=255)
    i=nd.distance_transform_edt(ink,return_distances=False,return_indices=True); img=img[i[0],i[1]]; t2=''
    for col in dict.fromkeys(re.findall(r'fill="(#\w{6})"',body)):
        v=[int(col[j:j+2],16) for j in (5,3,1)]; m=(np.abs(img.astype(int)-v).sum(2)<12)&~out
        m=cv2.morphologyEx(m.astype('uint8'),cv2.MORPH_OPEN,np.ones((3,3),np.uint8)); m=cv2.dilate(m,np.ones((7,7),np.uint8))>0; t2+=trace(m[4:-4,4:-4],col,w,h)
    open(cf,'w').write(re.match(r'<svg[^>]*>',c)[0]+t2+new+'</svg>'); open(f,'w').write(head+new+'</svg>')
