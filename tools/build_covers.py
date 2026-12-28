# Covers of the two reading books: python3 tools/build_covers.py   (needs playwright + Chrome)
import base64,io,os
from PIL import Image
from playwright.sync_api import sync_playwright
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/assets/';b=lambda p:base64.b64encode(open(R+p,'rb').read()).decode()
F=f"@font-face{{font-family:A;src:url(data:font/woff2;base64,{b('fonts/andika-700.woff2')})}}@font-face{{font-family:B;src:url(data:font/woff2;base64,{b('fonts/baloo-four-600.woff2')})}}"
C=['#c4351f','#0b7a43','#0a5fb8','#8a3ab0']
with sync_playwright() as p:
    g=p.chromium.launch(executable_path='/usr/bin/google-chrome').new_page(viewport={'width':480,'height':680})
    for k,ids,L in(('bn',[1,2,3,4],'অআইঈ'),('az',[1,2,3,4],'ABCD')):
        t=''.join(f'<div><img src="data:image/webp;base64,{b(f"photos/{k}-{i}.webp")}"><b style="background:{c}">{l}</b></div>' for i,l,c in zip(ids,L,C))
        g.set_content(f'<style>{F}*{{margin:0;box-sizing:border-box}}body{{display:grid;grid-template:1fr 1fr/1fr 1fr;height:680px;font-family:A,B}}div{{position:relative;overflow:hidden}}img{{width:100%;height:100%;object-fit:cover}}b{{position:absolute;left:50%;bottom:16px;translate:-50% 0;color:#fff;min-width:124px;height:124px;border-radius:32px;font-size:84px;line-height:124px;text-align:center;padding:0 10px}}div:nth-child(n+3) b{{bottom:auto;top:16px}}</style>{t}')
        g.evaluate('document.fonts.ready');g.wait_for_timeout(300);Image.open(io.BytesIO(g.screenshot())).convert('RGB').save(f'{R}photos/cover-{k}.webp',quality=84)
