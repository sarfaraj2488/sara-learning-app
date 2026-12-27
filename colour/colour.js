'use strict';
/* Colouring studio. Drawings are lists of small operations in artwork units,
   so they survive rotation and different screen sizes. No login is needed. */
const $=s=>document.querySelector(s), el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e;};
const G=window.GLYPHS.map(([id,ch,word,vb,d])=>({id,ch,word,vb,d}));
const GROUPS=[['A–Z',0,26],['স্বরবর্ণ',26,38],['ব্যঞ্জনবর্ণ',38,77],['1–10',77,87],['১–১০',87,97]];
const COLORS=[['লাল red','#e53935'],['কমলা orange','#fb8c00'],['হলুদ yellow','#fdd835'],['হালকা সবুজ lime','#9ccc65'],['সবুজ green','#2e9e44'],['ফিরোজা teal','#00a99d'],['আকাশি sky','#4fc3f7'],['নীল blue','#1e6fe0'],['বেগুনি purple','#7e3fbf'],['গোলাপি pink','#f06292'],['হালকা গোলাপি peach','#ffccbc'],['বাদামি brown','#8d5a3b'],['ধূসর grey','#9e9e9e'],['কালো black','#222222']];
const LEVELS=[['basic','সহজ'],['medium','মাঝারি'],['advanced','জলরং']];
const SIZES={medium:[14,30,56],advanced:[40,80,140]};
const view=$('#view'),ctx=view.getContext('2d');
const mk=()=>{const c=document.createElement('canvas');return [c,c.getContext('2d',{willReadFrequently:false})];};
const [paint,px]=mk(),[lines,lx]=mk(),[live,vx]=mk(),[mask,mx]=mk();
let idx=0,level='basic',color=COLORS[0][1],tool='paint',size=1,inside=true,ops=[],redo=[],cur=null,W=0,H=0,T={s:1,x:0,y:0},labels=null,boxes=[],shape='wide',penSeen=0,loadId=0,raf=0;

/* ---- storage (IndexedDB, falls back to memory) ---- */
const mem={}; const dbp=new Promise(r=>{try{const q=indexedDB.open('sara-colour',1);q.onupgradeneeded=()=>q.result.createObjectStore('d');q.onsuccess=()=>r(q.result);q.onerror=()=>r(null);}catch(e){r(null);}});
const io=async(m,f)=>{const d=await dbp;if(!d)return;return new Promise(r=>{const q=f(d.transaction('d',m).objectStore('d'));q.onsuccess=()=>r(q.result);q.onerror=()=>r();});};
const key=()=>`${G[idx].id}:${level}:${shape}`;
const save=()=>{const k=key(),v=ops.slice();mem[k]=v;io('readwrite',s=>v.length?s.put(v,k):s.delete(k));};
const load=async k=>mem[k]||await io('readonly',s=>s.get(k))||[];

/* ---- layout: the artwork is as large as the stage allows, never cropped ---- */
const pics={}; const picture=id=>window.PICTURES.includes(id)?(pics[id]||(pics[id]=new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=`pictures/${id}.svg?v=2`;}))):null;
function parts(pic){ // boxes in artwork units
  const g=G[idx],gw=g.vb[2],gh=g.vb[3];
  if(!pic){const k=1000/Math.max(gw,gh);return {w:gw*k,h:gh*k,g:[0,0,k]};}
  const pw=pic.naturalWidth,ph=pic.naturalHeight;
  if(shape==='wide'){const h=1000,k=Math.min(h/gh,900/gw),pk=h/ph;return {w:gw*k+60+pw*pk,h,g:[0,(h-gh*k)/2,k],p:[gw*k+60,0,pw*pk,h]};}
  const w=1000,k=Math.min(w/gw,620/gh),pk=Math.min(w/pw,1000/ph);return {w,h:gh*k+50+ph*pk,g:[(w-gw*k)/2,0,k],p:[(w-pw*pk)/2,gh*k+50,pw*pk,ph*pk]};
}
async function open(i){
  idx=(i+G.length)%G.length; const my=++loadId; cur=null; ops=[]; redo=[];
  $('#gallery').hidden=true; $('#studio').hidden=false;
  const g=G[idx]; $('#word').textContent=`${g.ch} · ${g.word}`;
  $('#sample').classList.remove('big');$('#tools').prepend($('#sample'));tools(); // the panel first: its size decides the size of the stage
  const b=$('#stage').getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2,Math.sqrt(3.6e6/(b.width*b.height)));
  shape=b.width>b.height?'wide':'tall'; W=Math.round(b.width*dpr);H=Math.round(b.height*dpr);
  for(const c of [view,paint,lines,live,mask]){c.width=W;c.height=H;}
  const pic=await picture(g.id); const saved=await load(key()); if(my!==loadId)return;
  const a=parts(pic);sample(g,a,pic);const m=(b.width<560||b.height<420?14:26)*dpr; T.s=Math.min((W-2*m)/a.w,(H-2*m)/a.h);T.x=(W-a.w*T.s)/2;T.y=(H-a.h*T.s)/2;
  if(pic){lx.setTransform(T.s,0,0,T.s,T.x,T.y);lx.drawImage(pic,...a.p);lx.setTransform(1,0,0,1,0,0);}
  lx.setTransform(T.s*a.g[2],0,0,T.s*a.g[2],T.x+a.g[0]*T.s-g.vb[0]*a.g[2]*T.s,T.y+a.g[1]*T.s-g.vb[1]*a.g[2]*T.s);
  lx.lineWidth=Math.max(4*dpr,14*T.s)/(T.s*a.g[2]);lx.lineJoin='round';lx.strokeStyle='#111';lx.stroke(new Path2D(g.d));lx.setTransform(1,0,0,1,0,0);
  regions(); ops=saved.slice(); replay(); tools();
}
/* Coloured example in the same arrangement as the page. Tap it to see it big. */
function sample(g,a,pic){
  const k=a.g[2],img=pic?`<image href="pictures/c/${g.id}.svg?v=2" x="${a.p[0]}" y="${a.p[1]}" width="${a.p[2]}" height="${a.p[3]}"/>`:'';
  $('#sample').innerHTML=`<svg viewBox="-12 -12 ${a.w+24} ${a.h+24}" aria-hidden="true"><path transform="translate(${a.g[0]-g.vb[0]*k} ${a.g[1]-g.vb[1]*k}) scale(${k})" d="${g.d}" fill="${COLORS[idx%10][1]}" stroke="#111" stroke-width="${14/k}" stroke-linejoin="round"/>${img}</svg>`;
}
/* Label every closed area once; ink pixels then join their nearest area, so a
   fill runs under the line (no white gap) and a tap on the line still works. */
function regions(){
  const a=lx.getImageData(0,0,W,H).data,n=W*H,L=new Int32Array(n),q=new Int32Array(n);boxes=[null];
  for(let i=0;i<n;i++)if(a[i*4+3]>110)L[i]=-1;
  let c=0;
  for(let s=0;s<n;s++){if(L[s])continue;c++;let h=0,t=0,x0=W,x1=0,y0=H,y1=0;q[t++]=s;L[s]=c;
    while(h<t){const p=q[h++],x=p%W,y=(p/W)|0;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
      if(x&&!L[p-1]){L[p-1]=c;q[t++]=p-1;}if(x<W-1&&!L[p+1]){L[p+1]=c;q[t++]=p+1;}if(y&&!L[p-W]){L[p-W]=c;q[t++]=p-W;}if(y<H-1&&!L[p+W]){L[p+W]=c;q[t++]=p+W;}}
    boxes[c]=[x0,y0,x1,y1];}
  let h=0,t=0;for(let i=0;i<n;i++)if(L[i]>0){const x=i%W;if((x&&L[i-1]<0)||(x<W-1&&L[i+1]<0)||(i>=W&&L[i-W]<0)||(i<n-W&&L[i+W]<0))q[t++]=i;}
  while(h<t){const p=q[h++],x=p%W,c=L[p],y=(p/W)|0,b=boxes[c];if(x<b[0])b[0]=x;if(x>b[2])b[2]=x;if(y<b[1])b[1]=y;if(y>b[3])b[3]=y;
    if(x&&L[p-1]<0){L[p-1]=c;q[t++]=p-1;}if(x<W-1&&L[p+1]<0){L[p+1]=c;q[t++]=p+1;}if(y&&L[p-W]<0){L[p-W]=c;q[t++]=p-W;}if(y<H-1&&L[p+W]<0){L[p+W]=c;q[t++]=p+W;}}
  labels=L;
}
const areaAt=(x,y)=>{const X=Math.max(0,Math.min(W-1,Math.round(x*T.s+T.x))),Y=Math.max(0,Math.min(H-1,Math.round(y*T.s+T.y)));return labels[Y*W+X];};
function stencil(area,hex,target){ // paint one area in a flat colour
  const b=boxes[area];if(!b)return;const w=b[2]-b[0]+1,h=b[3]-b[1]+1,im=target.createImageData(w,h),u=new Uint32Array(im.data.buffer);
  const v=parseInt(hex.slice(1),16),c=(255<<24)|((v&255)<<16)|(v&0xff00)|(v>>16);
  for(let y=0;y<h;y++){let p=(y+b[1])*W+b[0],o=y*w;for(let x=0;x<w;x++,p++,o++)if(labels[p]===area)u[o]=c;}
  const [t,tx]=mk();t.width=w;t.height=h;tx.putImageData(im,0,0);return [t,b[0],b[1]];
}
/* ---- operations ---- */
const rnd=s=>()=>(s=(s*16807)%2147483647)/2147483647;
function trace(c,p){c.beginPath();c.moveTo(p[0],p[1]);if(p.length===2)c.lineTo(p[0]+.1,p[1]);for(let i=2;i<p.length-2;i+=2)c.quadraticCurveTo(p[i],p[i+1],(p[i]+p[i+2])/2,(p[i+1]+p[i+3])/2);if(p.length>2)c.lineTo(p[p.length-2],p[p.length-1]);}
function drawLive(o){ // o.k: b brush, w watercolour, e eraser, r water
  vx.setTransform(1,0,0,1,0,0);vx.globalCompositeOperation='source-over';vx.globalAlpha=1;vx.clearRect(0,0,W,H);
  vx.setTransform(T.s,0,0,T.s,T.x,T.y);vx.lineCap=vx.lineJoin='round';vx.strokeStyle=vx.fillStyle=o.c||'#000';vx.lineWidth=o.s;trace(vx,o.p);vx.stroke();
  if(o.k==='w'||o.k==='r'){
    const R=rnd(o.n),step=Math.max(2,Math.ceil(o.p.length/2/160)*2); // uneven wet edge
    for(let i=0;i<o.p.length;i+=step){const r=o.s*(.13+.1*R()),t=R()*6.283,d=o.s*.41;vx.beginPath();vx.arc(o.p[i]+Math.cos(t)*d,o.p[i+1]+Math.sin(t)*d,r,0,7);vx.fill();}
    vx.globalCompositeOperation='destination-out'; // pigment gathers at the rim
    for(const [f,a] of [[.98,.14],[.8,.16],[.55,.14]]){vx.globalAlpha=a;vx.lineWidth=o.s*f;trace(vx,o.p);vx.stroke();}
    for(let i=0;i<o.p.length;i+=step*3){const r=o.s*(.12+.25*R()),x=o.p[i]+(R()-.5)*o.s*.7,y=o.p[i+1]+(R()-.5)*o.s*.7,g=vx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'#000');g.addColorStop(1,'#0000');vx.fillStyle=g;vx.globalAlpha=.22;vx.beginPath();vx.arc(x,y,r,0,7);vx.fill();}
  }
  if(o.a){vx.setTransform(1,0,0,1,0,0);vx.globalAlpha=1;vx.globalCompositeOperation='destination-in';vx.drawImage(mask,0,0);}
}
function setMask(o){if(!o.a)return;mx.clearRect(0,0,W,H);const s=stencil(areaAt(o.p[0],o.p[1]),'#000000',mx);if(s)mx.drawImage(...s);}
function lay(c,o){c.save();if(o.k==='e')c.globalCompositeOperation='destination-out';else if(o.k==='r'){c.globalCompositeOperation='destination-out';c.globalAlpha=.3;}else if(o.k==='w'){c.globalCompositeOperation='multiply';c.globalAlpha=.62;}c.drawImage(live,0,0);c.restore();}
function apply(o){
  if(o.k==='f'){const s=stencil(areaAt(...o.p),o.c||'#000000',px);if(!s)return;px.save();if(!o.c)px.globalCompositeOperation='destination-out';px.drawImage(...s);px.restore();return;}
  setMask(o);drawLive(o);lay(px,o);
}
function replay(){px.clearRect(0,0,W,H);ops.forEach(apply);show();buttons();}
function show(){raf=0;
  if(cur&&(cur.k==='e'||cur.k==='r')){ctx.globalCompositeOperation='source-over';ctx.clearRect(0,0,W,H);ctx.drawImage(paint,0,0);drawLive(cur);lay(ctx,cur);ctx.globalCompositeOperation='destination-over';ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);ctx.globalCompositeOperation='source-over';}
  else{ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);ctx.drawImage(paint,0,0);if(cur){drawLive(cur);lay(ctx,cur);}}
  ctx.drawImage(lines,0,0);
}
const queue=()=>{if(!raf)raf=requestAnimationFrame(show);};
/* ---- input: finger, mouse and pencil all work; a resting palm is ignored once a pencil is used ---- */
const at=e=>{const r=view.getBoundingClientRect();return [Math.round(((e.clientX-r.left)/r.width*W-T.x)/T.s*10)/10,Math.round(((e.clientY-r.top)/r.height*H-T.y)/T.s*10)/10];};
view.addEventListener('pointerdown',e=>{
  if(e.button>0||!labels)return;e.preventDefault();
  if(e.pointerType==='pen'){penSeen=Date.now();if(cur&&cur.id!==e.pointerId)cur=null;}
  else if(e.pointerType==='touch'&&Date.now()-penSeen<20000)return;
  if(cur)return;const p=at(e);
  if(level==='basic'){commit({k:'f',p,c:tool==='erase'?'':color});return;}
  cur={k:tool==='erase'?'e':tool==='water'?'r':level==='advanced'?'w':'b',c:color,s:SIZES[level][size],p,n:1+Math.floor(Math.random()*1e6),a:inside?1:0,id:e.pointerId};
  try{view.setPointerCapture(e.pointerId);}catch(x){}setMask(cur);queue();
});
view.addEventListener('pointermove',e=>{if(!cur||e.pointerId!==cur.id)return;e.preventDefault();if(e.pointerType==='pen')penSeen=Date.now();
  let ev=e.getCoalescedEvents?e.getCoalescedEvents():[];if(!ev.length)ev=[e];
  for(const v of ev){const p=at(v),n=cur.p.length;if(Math.hypot(p[0]-cur.p[n-2],p[1]-cur.p[n-1])>3)cur.p.push(...p);}queue();});
const end=e=>{if(!cur||e.pointerId!==cur.id)return;const o=cur;cur=null;delete o.id;commit(o);};
view.addEventListener('pointerup',end);view.addEventListener('pointercancel',end);
view.addEventListener('contextmenu',e=>e.preventDefault());
function commit(o){ops.push(o);redo=[];apply(o);show();save();buttons();}
/* ---- controls ---- */
const ICONS={undo:'M8 5L4 9l4 4M4 9h10a6 6 0 0 1 0 12h-3',redo:'M16 5l4 4-4 4M20 9H10a6 6 0 0 0 0 12h3',clear:'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',share:'M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2',
  erase:'M9 19l-5-5a2 2 0 0 1 0-3l7-7a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3l-7 7zM8 8l8 8M9 19h11',water:'M12 3s6.500 7 6.500 11.500a6.500 6.500 0 0 1-13 0C5.500 10 12 3 12 3z',lock:'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',unlock:'M6 11h12v9H6zM8.500 11V7a3.500 3.500 0 0 1 6.800-1'};
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[k]}"/></svg>`;
const svg=(g,f)=>`<svg viewBox="${g.vb.join(' ')}" aria-hidden="true"><path d="${g.d}" fill="${f}" stroke="#111" stroke-width="20" stroke-linejoin="round"/></svg>`;
let toastT;const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),1600);};
function buttons(){const u=$('#undo'),r=$('#redo'),c=$('#clear');if(!u)return;u.disabled=c.disabled=!ops.length;r.disabled=!redo.length;}
function tools(){
  const lv=$('#levels');lv.innerHTML='';LEVELS.forEach(([k,t])=>{const b=el('button','lv'+(k===level?' on':''),t);b.setAttribute('aria-pressed',k===level);b.onclick=()=>{level=k;tool='paint';open(idx);};lv.append(b);});
  const X=$('#extra'),Y=$('#history'),F=$('#file'),P=$('#palette');for(const b of [X,Y,F,P])b.innerHTML='';
  const add=(to,id,h,label,on,f)=>{const b=el('button','tool'+(on?' on':''),h);b.id=id;b.title=label;b.setAttribute('aria-label',label);if(to===X)b.setAttribute('aria-pressed',!!on);b.onclick=f;to.append(b);return b;};
  X.hidden=level==='basic';$('#tools').classList.toggle('plain',X.hidden);
  if(level!=='basic'){
    SIZES[level].forEach((s,i)=>add(X,'s'+i,`<i class="dot" style="width:${8+i*8}px;height:${8+i*8}px"></i>`,['Small / সরু','Medium / মাঝারি','Big / মোটা'][i],size===i,()=>{size=i;tools();}));
    if(level==='advanced')add(X,'water',icon('water'),'Water: make lighter / জল',tool==='water',()=>{tool=tool==='water'?'paint':'water';tools();});
    add(X,'inside',icon(inside?'lock':'unlock'),'Stay inside the lines / দাগের ভেতরে',inside,()=>{inside=!inside;toast(inside?'দাগের ভেতরে থাকবে':'সব জায়গায় আঁকা যাবে');tools();});
  }
  add(Y,'undo',icon('undo'),'Undo / ফেরাও',0,()=>{if(ops.length){redo.push(ops.pop());replay();save();}});
  add(Y,'redo',icon('redo'),'Redo / আবার',0,()=>{if(redo.length){ops.push(redo.pop());replay();save();}});
  add(F,'clear',icon('clear'),'Start again / আবার শুরু',0,()=>{const old=ops;ops=[];replay();save();toast('মুছে গেছে। ফেরাতে ডান দিকের তীর চাপো');redo=old.slice().reverse();buttons();});
  add(F,'share',icon('share'),'Save or share / ছবি রাখো',0,share);
  const sw=(n,c,on,f,h)=>{const b=el('button','sw'+(on?' on':''),h);b.style.background=c;b.title=n;b.setAttribute('aria-label',n);b.setAttribute('aria-pressed',!!on);b.onclick=f;P.append(b);return b;};
  COLORS.forEach(([n,c])=>sw(n,c,c===color&&tool==='paint',()=>{color=c;tool='paint';tools();}));
  sw('Eraser / মোছো','#e5e5ea',tool==='erase',()=>{tool=tool==='erase'?'paint':'erase';tools();},icon('erase')).id='erase';
  buttons();
}
function share(){show();view.toBlob(async b=>{const f=new File([b],`colour-${G[idx].id}.png`,{type:'image/png'});if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f]});}catch(e){}return;}const a=el('a');a.download=f.name;a.href=URL.createObjectURL(b);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);});}
let group=0;
/* Say the letter when a page opens, unless sound was switched off in the books. */
const greet=()=>{let on=true;try{on=localStorage.getItem('sara:sound')!=='0';}catch(e){}if(on)say.play(G[idx].id);};
async function gallery(){loadId++;say.stop();$('#studio').hidden=true;$('#gallery').hidden=false;
  const N=$('#groups');N.innerHTML='';GROUPS.forEach(([t],i)=>{const b=el('button','grp'+(i===group?' on':''),t);b.onclick=()=>{group=i;gallery();};N.append(b);});
  const keys=new Set([...(await io('readonly',s=>s.getAllKeys())||[]),...Object.keys(mem).filter(k=>mem[k].length)].map(k=>k.split(':')[0]));
  const D=$('#grid');D.innerHTML='';const [,a,z]=GROUPS[group];for(let i=a;i<z;i++){const g=G[i],b=el('button','card'+(keys.has(g.id)?' done':''),svg(g,'#fff')+(window.PICTURES.includes(g.id)?`<img loading="lazy" alt="" src="pictures/c/${g.id}.svg?v=2">`:'')+`<span>${g.word}</span>`);b.setAttribute('aria-label',`${g.ch} ${g.word}`);b.onclick=()=>{open(i);greet();};D.append(b);}
}
$('#back').onclick=()=>{group=GROUPS.findIndex(([,a,z])=>idx>=a&&idx<z);gallery();};
$('#prev').onclick=()=>{open(idx-1);greet();};$('#next').onclick=()=>{open(idx+1);greet();};$('#say').onclick=()=>say.play(G[idx].id);
$('#sample').onclick=()=>{const s=$('#sample'),b=!s.classList.contains('big');s.classList.toggle('big',b);if(b)$('#stage').append(s);else $('#tools').prepend(s);};
let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(!$('#studio').hidden)open(idx);},200);});
gallery();
