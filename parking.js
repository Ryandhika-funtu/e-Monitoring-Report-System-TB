/* Parking Layout live (e-Monitoring TB) */
(function(){
'use strict';
const D={names:{"RUB": "Run Up Bay", "H1L1A": "Hangar 1 - Line 1 - A", "H1L1B": "Hangar 1 - Line 1 - B", "H1L2A": "Hangar 1 - Line 2 - A", "H1L2B": "Hangar 1 - Line 2 - B", "H3L1A": "Hangar 3 - Line 1 - A", "H3L1B": "Hangar 3 - Line 1 - B", "H3L2A": "Hangar 3 - Line 2 - A", "H3L2B": "Hangar 3 - Line 2 - B", "H3L3A": "Hangar 3 - Line 3 - A", "H3L3B": "Hangar 3 - Line 3 - B", "SH-A": "Showroom - Hangar 1 - A", "SH-B": "Showroom - Hangar 1 - B", "SH-C": "Showroom - Hangar 1 - C", "SH-D": "Showroom - Hangar 1 - D", "SH-E": "Showroom - Hangar 1 - E", "SH-F": "Showroom - Hangar 1 - F", "SH-G": "Showroom - Hangar 1 - G", "SH-H": "Showroom - Hangar 1 - H", "SH-I": "Showroom - Hangar 1 - I", "SH3A": "Showroom - Hangar 3 - A", "SH3B": "Showroom - Hangar 3 - B", "SH3C": "Showroom - Hangar 3 - C", "SH3D": "Showroom - Hangar 3 - D", "WBA": "Washing Bay - A", "WBB": "Washing Bay - B", "WBC": "Washing Bay - C", "H2L1": "Hangar 2 - Line 1 - A", "H2L2": "Hangar 2 - Line 2 - A", "H2L3": "Hangar 2 - Line 3 - A", "H2L4": "Hangar 2 - Line 4 - A", "H2L5": "Hangar 2 - Line 5 - A", "H2L6": "Hangar 2 - Line 6 - A", "H2L7": "Hangar 2 - Line 7 - A", "H2L8": "Hangar 2 - Line 8 - A", "RWH3-1": "Runway Hangar 3 Line 1", "RWH3-2": "Runway Hangar 3 Line 2", "RWH3-3": "Runway Hangar 3 Line 3"},head:{"RUB": {"A330": 90, "B777": 90, "B747": 90, "A320": 90}, "H1L1A": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "H1L1B": {"A330": -45, "B777": -45, "B747": -45, "A320": -45}, "H1L2A": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "H1L2B": {"A330": 45, "B777": 45, "B747": 45, "A320": 45}, "H3L1A": {"A330": 0, "B777": 0, "B747": 0, "A320": 0}, "H3L1B": {"A330": -135, "B777": -135, "B747": -135, "A320": -135}, "H3L2A": {"A330": 0, "B777": 0, "B747": 0, "A320": 0}, "H3L2B": {"A330": -135, "B777": -135, "B747": -135, "A320": -135}, "H3L3A": {"A330": 0, "B777": 0, "B747": 0, "A320": 0}, "H3L3B": {"A330": -135, "B777": -135, "B747": -135, "A320": -135}, "SH-A": {"A330": 0, "B777": 0, "B747": 0, "A320": 0}, "SH-B": {"A330": 0, "B777": 0, "B747": 0, "A320": 0}, "SH-C": {"A330": 0, "B777": 0, "B747": 0, "A320": 0}, "SH-D": {"A330": 0, "B777": 0, "B747": 0, "A320": 0}, "SH-E": {"A330": 0, "B777": 0, "B747": 0, "A320": 0}, "SH-F": {"A330": 0, "B777": 0, "B747": 0, "A320": 0}, "SH-G": {"A330": 0, "B777": 0, "B747": 0, "A320": 0}, "SH-H": {"A330": 0, "B777": 0, "B747": 0, "A320": 0}, "SH-I": {"A330": 0, "B777": 0, "B747": 0, "A320": 0}, "SH3A": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "SH3B": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "SH3C": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "SH3D": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "WBA": {"A330": -90, "B777": -90, "B747": -90, "A320": -90}, "WBB": {"A330": -90, "B777": -90, "B747": -90, "A320": -90}, "WBC": {"A330": -90, "B777": -90, "B747": -90, "A320": -90}, "H2L1": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "H2L2": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "H2L3": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "H2L4": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "H2L5": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "H2L6": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "H2L7": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "H2L8": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "RWH3-1": {"B747": -90, "B777": -90, "A330": -90, "A320": -90}, "RWH3-2": {"B747": -90, "B777": -90, "A330": -90, "A320": -90}, "RWH3-3": {"B747": -90, "B777": -90, "A330": -90, "A320": -90}}};
const CSS=`:host{display:block;font:13px Arial,Helvetica,sans-serif;color:#1f2a3d}
.wrap{background:#e7eaee;border:1px solid #d5dae3;border-radius:10px;overflow:hidden}
:host(:fullscreen) .wrap{height:100vh;display:flex;flex-direction:column;border-radius:0}
:host(:fullscreen) .stage{flex:1;max-height:none}
#bar{display:flex;gap:8px;align-items:center;padding:6px 10px;border-bottom:1px solid #d5dae3;background:#f5f6f8;flex-wrap:wrap}
#bar .sp{flex:1}small{color:#5f6b7a}
#warn{display:none;padding:6px 10px;background:#fff4d6;border-bottom:1px solid #ead9a0}
button,input,select{font:inherit;color:inherit;background:#fff;border:1px solid #d5dae3;border-radius:7px;padding:5px 10px;margin:0;width:auto}
button{cursor:pointer}button.on,button.pri{background:#2f3d57;border-color:#2f3d57;color:#fff}
.stage{width:100%;aspect-ratio:1840/912;max-height:calc(100vh - 150px);min-height:260px}
svg{width:100%;height:100%;display:block;user-select:none;touch-action:pan-y}
#tip{position:fixed;display:none;pointer-events:none;background:#fff;border:1px solid #d5dae3;border-radius:9px;box-shadow:0 8px 24px #0002;padding:10px 12px;max-width:300px;z-index:9000;line-height:1.55}
#tool{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);display:none;gap:8px;align-items:center;flex-wrap:wrap;justify-content:center;background:#fff;border:1px solid #d5dae3;border-radius:12px;box-shadow:0 8px 26px #0003;padding:9px 12px;width:max-content;max-width:calc(100vw - 30px);z-index:9000}
#tool input[type=range]{width:150px;padding:0;border:0}#tool input[type=number]{width:64px}
.plane{cursor:grab}g.plane[data-i]{touch-action:none}`;
const OPS={ga:['Garuda','#34628c','#4f9296','#2a557d'],qg:['Citilink','#4d7a58','#a3ad62','#3d6647'],non:['Non Garuda','#6d5f8a','#6d5f8a','#5c4d7a']};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pct=v=>(v*100).toFixed(2)+'%';
/* denah: x,y,lebar,tinggi tiap slot */
const S={};
'ABCD'.split('').forEach((k,i)=>S['SH3'+k]=[1040+i*137,104,132,120]);
[1,2,3].forEach(i=>{const x=1040+(i-1)*183;S['RWH3-'+i]=[x,284,178,96];S['H3L'+i+'B']=[x,396,178,100];S['H3L'+i+'A']=[x,499,178,100]});
for(let i=8;i>0;i--)S['H2L'+i]=[1040+(8-i)*68.5,655,67,80];
S.H1L2A=[634,430,183,148];S.H1L1A=[821,430,183,148];S.H1L2B=[634,582,183,148];S.H1L1B=[821,582,183,148];
'ABCDEFGHI'.split('').forEach((k,i)=>S['SH-'+k]=[634+i*108.2,782,105,106]);
['A','B','C'].forEach((k,i)=>S['WB'+k]=[1668,330+i*136,150,130]);
S.RUB=[640,104,170,120];
const HIT=S;

const SPAN={A320:46,A330:70,B777:76,B747:78};
let SIL=null,LOGO=null,planes=[],lost=[],statusMap={},sel=null,pending=null,drag=null,page=0,busy=0,seq=0,loading=false,loaded=false,stampText='';
let host,root,svg;
const $=s=>root.querySelector(s);
const at=c=>planes.filter(p=>p.slot===c);
const head=(s,t)=>(D.head[s]||{})[t]??0;
const key=r=>String(r||'').trim().toUpperCase();
const op=r=>(statusMap[key(r)]||{}).op||(planes.find(p=>p.reg===r)||{}).auto||'non';
const gcol=r=>OPS[op(r)][1],gcol2=r=>OPS[op(r)][2];
const rect=(x,y,w,h,f,extra='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${extra}/>`;
const text=(x,y,t,sz,f='#111',extra='')=>`<text x="${x}" y="${y}" font-size="${sz}" fill="${f}" ${extra}>${esc(t)}</text>`;
const mid='text-anchor="middle"',bold='font-weight="bold"';

const zoneR=(x,y,w,h,t,ty)=>rect(x,y,w,h,'#808b99','rx="10" stroke="#a9b2bd"')+text(x+w/2,ty??y+18,t,13,'#fff',`${mid} ${bold} letter-spacing="1.5"`);
/* hanggar: tiga sisi dinding, satu sisi pintu (garis putus) */
function hangar(x,y,w,h,t,door){
  const top=door==='top',ny=top?y+h-22:y;
  return rect(x,y,w,h,'#848f9d')+rect(x,ny,w,22,'#55657a')+text(x+w/2,ny+15.5,t,12.5,'#fff',`${mid} ${bold} letter-spacing="3"`)
   +`<path d="M${x} ${top?y:y+h}V${top?y+h:y}H${x+w}V${top?y:y+h}" fill="none" stroke="#55657a" stroke-width="3"/>`
   +`<path d="M${x} ${top?y:y+h}H${x+w}" stroke="#8b96a9" stroke-width="2" stroke-dasharray="10 8"/>`;
}
function guides(){
  const d=[];
  d.push('M725 224V240Q725 262 750 262H1608Q1632 262 1632 290');        /* jalur atas: Run Up Bay dan Showroom H3 */
  d.push('M1632 290V735Q1632 760 1606 760H660');                          /* lewat Washing Bay ke jalur utama */
  [0,1,2,3].forEach(i=>{const c=1106+i*137;d.push(`M${c+30} 262Q${c} 262 ${c} 236V130`)});
  [1129,1312,1495].forEach(c=>d.push(`M${c+30} 262Q${c} 262 ${c} 290V380`));
  [395,531,667].forEach(y=>d.push(`M1632 ${y-30}Q1632 ${y} 1662 ${y}H1790`));
  [725,912].forEach(c=>d.push(`M${c+16} 760Q${c} 760 ${c} 743V741`));
  for(let i=0;i<8;i++){const c=1074+i*68.5;d.push(`M${c+16} 760Q${c} 760 ${c} 744`)}
  for(let i=0;i<9;i++){const c=686.5+i*108.2;d.push(`M${c+28} 760Q${c} 760 ${c} 784V870`)}
  return `<path d="${d.join('')}" fill="none" stroke="#e8d48f" stroke-width="2.6" stroke-linecap="round"/>`;
}
function floor(){
  let o=rect(0,0,1840,912,'#e7eaee')+rect(610,88,1220,816,'#8b95a2','rx="14"');
  o+=hangar(1032,388,560,234,'HANGAR 3','top')+hangar(1032,630,560,108,'HANGAR 2','bottom');
  o+=hangar(626,396,386,338,'HANGAR 1','bottom');
  o+=zoneR(1032,94,560,138,'',0)+zoneR(632,96,186,134,'',0)+zoneR(1660,300,166,438,'WASHING BAY');
  for(const c in S){const[x,y,w,h]=S[c];
    o+=rect(x,y,w,h,'#97a1ad','rx="6" stroke="#a9b2bd"');
    const lab=c==='RUB'?'RUN UP BAY':/^SH3/.test(c)?c:/^RWH/.test(c)?'RUNWAY H3 · L'+c.slice(-1):/^H3/.test(c)?c.slice(2,4)+' · '+c[4]:/^H2/.test(c)?c.slice(2):/^H1/.test(c)?c.slice(2,4)+' · '+c[4]:/^WB/.test(c)?c[2]:c;
    o+=text(x+6,y+13,lab,10,'#f4f6f8',bold);
  }
  o+=text(1312,99,'SHOWROOM HANGAR 3',12,'#2b3647',`${mid} ${bold} letter-spacing="2"`).replace('y="99"','y="86"')
    +text(1124,903,'SHOWROOM HANGAR 1',11,'#2b3647',`${mid} ${bold} letter-spacing="2"`);
  o+=guides();
  o+=rect(16,12,216,54,'#fff','rx="8"')+`<circle cx="1790" cy="44" r="36" fill="#fff"/>`;
  o+=`<image href="${LOGO.gmf}" x="24" y="18" width="200" height="42"/>`+text(248,38,'Work in Progress & Layout',23,'#2b3647',bold)+text(248,62,'TB Base Maintenance',15,'#5f6b7a');
  o+=`<image href="${LOGO.tb}" x="1756" y="10" width="68" height="68"/>`;
  return o;
}
/* tabel: menyesuaikan jumlah proyek */
const rows=()=>planes.flatMap(p=>p.events.map(e=>({p,e})));
const PER=40;
function short(t,w,fs){const n=Math.floor(w/(fs*.56));return t.length>n?t.slice(0,n-1)+'…':t}
function table(pg){
  const all=rows(),list=all.slice(pg*PER,pg*PER+PER),pages=Math.ceil(all.length/PER)||1,h=Math.min(27,740/Math.max(20,list.length)),fs=Math.min(11.5,h*.68);
  let o='',x=30;
  for(const k in OPS){o+=`<circle cx="${x}" cy="101" r="6" fill="${OPS[k][1]}"/><path d="M${x} 95a6 6 0 0 1 0 12z" fill="${OPS[k][2]}"/>`+text(x+11,105,`${OPS[k][0]} (${planes.filter(p=>op(p.reg)===k).length})`,12,'#2b3647');x+=k==='ga'?100:100}
  o+=text(590,105,`${all.length} event`,12,'#5f6b7a','text-anchor="end"');
  const cols=[[0,'No',26],[26,'A/C Reg',70],[96,'Lokasi',56],[152,'Maintenance Event',354],[506,'Progress',64]],X=20;
  o+=rect(X,116,572,22,'#55657a','rx="4"')+cols.map(([dx,n])=>text(X+dx+6,131,n,11,'#fff',bold)).join('');
  list.forEach(({p,e},i)=>{const y=141+i*h,done=e.pct>=.9999,vals=[pg*PER+i+1,p.reg,p.slot||'-',e.name.trim(),pct(e.pct)];
    o+=`<g data-i="${p.idx}" style="cursor:pointer">`+rect(X,y,572,h,sel===p.idx?'#f1e3b0':i%2?'#dde1e7':'#e7eaee')+rect(X+cols[1][0],y+3,3,h/2-3,gcol(p.reg))+rect(X+cols[1][0],y+h/2,3,h/2-3,gcol2(p.reg))+
     cols.map(([dx,,w],k)=>text(X+dx+(k===1?8:6),y+h*.5+fs*.36,short(String(vals[k]),w-4,fs),fs,k===1?OPS[op(p.reg)][3]:k===4&&done?'#2f7a4f':'#2b3647',k===1||k===4?bold:'')).join('')+'</g>';
  });
  if(pages>1)o+=text(590,902,`Halaman ${pg+1}/${pages}`,11,'#5f6b7a','text-anchor="end"');
  return o;
}

const match=p=>{const e=$('#q'),t=e?e.value.trim().toLowerCase():'';return !t||p.reg.toLowerCase().includes(t)};
function where(p){const[x,y,w,h]=S[p.slot],g=at(p.slot),n=g.length,i=g.indexOf(p);return[x+w/2+(n>1?(i-(n-1)/2)*(w/2.15):0),y+(h-22)/2+4]}
function plane(p){
  const[cx,cy]=where(p),im=SIL[p.type]||SIL.A330,k=(SPAN[p.type]||96)/im.bw,c=gcol(p.reg),m=`pk${p.idx}`,L=SPAN[p.type]||96;
  const img=`<image href="${im.uri}" x="${-im.cx*k}" y="${-im.cy*k}" width="${im.w*k}" height="${im.h*k}"/>`;
  let o=`<g class="plane" data-i="${p.idx}" transform="translate(${cx} ${cy})" opacity="${match(p)?1:.15}"><mask id="${m}" maskUnits="userSpaceOnUse" x="-80" y="-80" width="160" height="160" style="mask-type:alpha">${img}</mask><circle r="${L*.45}" fill="${sel===p.idx?'#ffd44d':'#fff'}" fill-opacity="${sel===p.idx?.35:0}"/><g transform="rotate(${p.deg})">`;
  if(p.docking){const s=L/100;o+=`<g transform="scale(${s})" fill="#e9c877" stroke="#a9822f" stroke-width="1"><path d="M-17 -60H17V-30H11V-53H-11V-30H-17Z"/><path d="M-56 4L-14 -17V-8L-50 14Z"/><path d="M56 4L14 -17V-8L50 14Z"/><path d="M-38 26L-10 14V22L-34 39Z"/><path d="M38 26L10 14V22L34 39Z"/><path d="M-27 28H-20V52H20V28H27V60H-27Z"/></g>`}
  o+=`<rect x="-80" y="-80" width="160" height="160" fill="#fff" mask="url(#${m})"/>`;
  {const H=im.h*(L/im.bw),t=H*.15,w=L*.24;o+=`<path d="M${-w} ${t+3}L${w} ${t-3}V80H${-w}Z" fill="${c}" mask="url(#${m})"/><path d="M${-w} ${t+H*.17+3}L${w} ${t+H*.17-3}V80H${-w}Z" fill="${gcol2(p.reg)}" mask="url(#${m})"/>`}
  if(p.jacking)o+=[[0,-.3],[-.24,.07],[.24,.07],[0,.33]].map(([x,y])=>`<circle cx="${x*L}" cy="${y*L}" r="5" fill="#d7263d" stroke="#fff" stroke-width="1.6"/>`).join('');
  o+=`<rect x="${-L/2}" y="${-L/2}" width="${L}" height="${L}" fill="#000" fill-opacity="0"/></g>`;
  const tag=[p.jacking&&'JACKING',p.docking&&'DOCKING'].filter(Boolean).join(' + ');
  if(tag){const w=tag.length*6.6+10;o+=rect(-w/2,-8,w,15,p.docking?'#fff1c9':'#ffdfe3','rx="7" stroke="#a9822f" stroke-width=".6"')+text(0,3,tag,9,'#5a3b00',`${mid} ${bold}`)}
  return o+'</g>';
}
function labels(){
  let o='';
  for(const c in S){const g=at(c),n=g.length,[x,y,w,h]=S[c];
    g.forEach((p,i)=>{const cw=Math.min(w/n-4,104),cx=where(p)[0],X=n>1?x+w/n*i+(w/n-cw)/2:cx-cw/2,Y=y+h-22,v=Math.min(1,p.events.reduce((a,e)=>a+e.pct,0)/p.events.length),col=gcol(p.reg),small=cw<80;
      o+=`<g data-i="${p.idx}" class="plane" opacity="${match(p)?1:.15}">`+rect(X,Y,cw,20,col,'rx="4"')+rect(X+cw-7,Y,4,20,gcol2(p.reg))+rect(X,Y,cw,20,'none','rx="4" stroke="#fff" stroke-opacity=".55"')+text(X+cw/2,Y+13.5,p.reg,small?9:11,'#fff',`${mid} ${bold}`)+rect(X+4,Y+16,(cw-8)*v,2,'#f0dc9a')+'</g>'});
  }
  return o;
}
function handle(){
  if(sel===null)return'';const p=by(sel);if(!p||!p.slot||!canMove(p))return'';const [cx,cy]=where(p),r=(SPAN[p.type]||96)*.72,a=p.deg*Math.PI/180,x=cx+Math.sin(a)*r,y=cy-Math.cos(a)*r;
  return `<g class="ui"><path d="M${cx} ${cy}L${x} ${y}" stroke="#e8a200" stroke-width="1.5" stroke-dasharray="4 3"/><circle data-rot cx="${x}" cy="${y}" r="9" fill="#ffd44d" stroke="#7a5200" stroke-width="1.5" style="cursor:crosshair"/></g>`;
}

const stamp=()=>stampText;
function content(pg){return floor()+table(pg)+planes.filter(p=>p.slot).map(plane).join('')+labels()+text(24,904,stamp(),10,'#5f6b7a')}
function render(){
  if(!svg||!SIL)return;
  const pages=Math.ceil(rows().length/PER)||1;page%=pages;
  svg.innerHTML=content(page)+'<g id="hl"></g>'+handle();tool();
}
const by=i=>planes.find(p=>p.idx===+i);
const dirText=d=>d===0?'hidung ke atas':Math.abs(d)===180?'hidung ke bawah':d>0?`serong ${d}° ke kanan`:`serong ${-d}° ke kiri`;
const wrap=d=>{const v=((d+180)%360+360)%360-180;return v===-180?180:v};

/* ---------- data ---------- */
const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
const SLOT_OF={};for(const c in D.names)SLOT_OF[norm(D.names[c])]=c;
function toPct(v){const s=String(v==null?'':v).trim();if(!s)return 0;const n=parseFloat(s.replace(',','.'));if(isNaN(n))return 0;return s.includes('%')||n>1.0001?n/100:n}
function typeOf(t){const s=String(t||'').toUpperCase();return /747/.test(s)?'B747':/777/.test(s)?'B777':/330/.test(s)?'A330':/320|321|319|737/.test(s)?'A320':'A330'}
function autoOp(r){const c=String(r.cust||'').toUpperCase(),g=String(r.ga||'').toUpperCase().trim();
  if(c.includes('CITILINK'))return 'qg';if(c.includes('GARUDA'))return 'ga';
  return g==='GARUDA'?(/^PK-G(L|Q|T|J|G)/.test(key(r.ac))?'qg':'ga'):'non'}
function canMove(p){return !isViewOnly&&(isSuperAdmin||isEditAll||p.hangar===currentHangar)}
function setData(res){
  statusMap=res.st||{};
  const map=new Map();
  (res.rows||[]).forEach(r=>{
    if(!key(r.ac))return;
    const slot=SLOT_OF[norm(r.loc)]||null,id=key(r.ac)+'@'+(slot||norm(r.loc));
    let p=map.get(id);
    if(!p){p={idx:map.size,id,reg:String(r.ac).trim(),type:typeOf(r.type),rawType:r.type,slot,loc:r.loc,hangar:r.hangar,rev:r.rev,auto:autoOp(r),events:[]};map.set(id,p)}
    p.events.push({name:String(r.maint||r.rev||'-'),pct:toPct(r.pct),rev:r.rev});
  });
  planes=[...map.values()];
  planes.forEach(p=>{const s=statusMap[key(p.reg)]||{};p.deg=s.deg==null||isNaN(s.deg)?head(p.slot,p.type):s.deg;p.jacking=!!s.jk;p.docking=!!s.dk});
  lost=planes.filter(p=>!p.slot);
  stampText='Data Daily Report per '+new Date().toLocaleString('id-ID',{dateStyle:'full',timeStyle:'short'});
}
function warn(){
  const w=$('#warn');w.style.display=lost.length?'block':'none';
  w.innerHTML=lost.length?'Belum ada posisi di denah: '+lost.map(p=>`<button data-lost="${p.idx}">${esc(p.reg)}${p.loc?' ('+esc(p.loc)+')':''}</button>`).join(' '):'';
}
function badges(){try{if(typeof renderDashboardTable==='function'&&document.getElementById('viewDashboard').style.display!=='none'&&globalData.length)renderDashboardTable()}catch(e){}}
function say(m,t){if(typeof showToast==='function')showToast(m,t)}
function load(manual){
  if(loading||busy)return;loading=true;const my=seq;if(manual)say('Memuat posisi pesawat terbaru...');
  google.script.run.withFailureHandler(()=>{loading=false;$('#info').textContent='Gagal memuat data. Klik Muat ulang.'})
  .withSuccessHandler(res=>{loading=false;
    if(!res||!res.status){$('#info').textContent=(res&&res.msg)||'Gagal memuat data.';return}
    if(my!==seq){load();return}
    if(drag||pending||sel!==null||busy)return;
    loaded=true;setData(res);$('#info').textContent='Data live dari Daily Report';warn();render();badges()}).getParkingData();
}
/* ---------- simpan ---------- */
function move(p,to){
  const from=p.loc,loc=D.names[to],reg=p.reg;
  busy++;seq++;p.slot=to;p.loc=loc;p.deg=head(to,p.type);if(statusMap[key(reg)])statusMap[key(reg)].deg=null;
  lost=planes.filter(x=>!x.slot);warn();render();$('#info').textContent='Menyimpan posisi '+reg+'...';
  const done=(ok,msg)=>{busy--;say(msg,ok?undefined:'error');$('#info').textContent=ok?'Data live dari Daily Report':msg;if(!ok){sel=pending=null}load()};
  google.script.run.withFailureHandler(()=>done(false,'Koneksi gagal. Posisi '+reg+' belum tentu tersimpan.'))
  .withSuccessHandler(res=>{
    if(res&&res.status){try{globalData.forEach(r=>{const f=r.fullRow;if(key(f[COL.AC_REG])===key(reg)&&norm(f[COL.LOC])===norm(from)&&f[COL.HANGAR]===p.hangar)f[COL.LOC]=loc})}catch(e){}
      done(true,reg+' pindah ke '+loc+'. Daily Report sudah diperbarui.')}
    else done(false,(res&&res.msg)||'Gagal menyimpan posisi.')})
  .moveParking({acReg:reg,rev:p.rev,from:from||'',location:loc});
}
const timers={};
function saveStatus(p,patch){
  seq++;const k=key(p.reg),s=statusMap[k]=Object.assign({deg:null,jk:false,dk:false,op:''},statusMap[k],patch);
  planes.filter(x=>key(x.reg)===k).forEach(x=>{if('jk' in patch)x.jacking=s.jk;if('dk' in patch)x.docking=s.dk});
  clearTimeout(timers[k]);if(!timers[k])busy++;
  timers[k]=setTimeout(()=>{delete timers[k];
    const done=m=>{busy--;if(m){say(m,'error');load()}else badges()};
    google.script.run.withFailureHandler(()=>done('Status '+p.reg+' gagal disimpan.'))
    .withSuccessHandler(r=>done(r&&r.status?'':(r&&r.msg)||'Status '+p.reg+' gagal disimpan.'))
    .saveParkingStatus({acReg:p.reg,rev:p.rev,deg:s.deg,jk:s.jk,dk:s.dk,op:s.op});
  },900);
}
function tool(){
  const t=$('#tool');
  if(pending){const p=by(pending.i),o=at(pending.to).filter(x=>x!==p);
    t.innerHTML=`<span>Pindahkan <b>${esc(p.reg)}</b> dari ${esc(p.loc||'(belum ada posisi)')} ke <b>${D.names[pending.to]}</b>${o.length?' (berbagi slot dengan '+esc(o.map(x=>x.reg).join(', '))+')':''}? Lokasi di Daily Report ikut berubah.</span><button class="pri" data-a="yes">Pindahkan</button><button data-a="no">Batal</button>`}
  else if(sel!==null){const p=by(sel),ed=canMove(p);
    const info=`<b style="color:${gcol(p.reg)}">${esc(p.reg)}</b>`;
    t.innerHTML=!ed?info+`<span>${esc(p.loc||'-')}. Anda tidak punya hak ubah untuk ${esc(p.hangar)}.</span><button data-a="close">Tutup</button>`:
    info+`<select data-a="mv">${p.slot?'':'<option value="">Pilih lokasi</option>'}${Object.keys(S).filter(c=>c===p.slot||at(c).length<2).map(c=>`<option value="${c}"${c===p.slot?' selected':''}>${D.names[c]}</option>`).join('')}</select>`+(p.slot?
    `<span>Arah</span><button data-a="l">-15°</button><input type="range" min="-180" max="180" step="5" value="${p.deg}" data-a="deg"><button data-a="r">+15°</button><input type="number" min="-180" max="180" value="${p.deg}" data-a="num"><small id="dir">${dirText(p.deg)}</small>
    <button data-a="jk" class="${p.jacking?'on':''}">AC Jacking</button><button data-a="dk" class="${p.docking?'on':''}">Docking</button><select data-a="op">${Object.entries(OPS).map(([k,v])=>`<option value="${k}"${op(p.reg)===k?' selected':''}>${v[0]}</option>`).join('')}</select>`:'')+'<button data-a="close">Selesai</button>'}
  t.style.display=pending||sel!==null?'flex':'none';
}
function setDeg(p,d){p.deg=wrap(Math.round(d));saveStatus(p,{deg:p.deg})}
function onClick(e){
  const lostBtn=e.target.closest('[data-lost]');if(lostBtn){sel=+lostBtn.dataset.lost;pending=null;tool();return}
  const b=e.target.closest('#tool [data-a]'),a=b&&b.dataset.a;if(!a||['mv','deg','num','op'].includes(a))return;
  const p=by(pending?pending.i:sel);
  if(a==='yes'){const to=pending.to;pending=null;sel=null;move(p,to);return}
  if(a==='no')pending=null;else if(a==='l'||a==='r')setDeg(p,p.deg+(a==='l'?-15:15));
  else if(a==='jk')saveStatus(p,{jk:!p.jacking});else if(a==='dk')saveStatus(p,{dk:!p.docking});else sel=null;
  render();
}
const pt=e=>{const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());return[q.x,q.y]};
const slotAt=([x,y])=>Object.keys(S).filter(c=>{const[a,b,w,h]=S[c];return x>=a&&x<=a+w&&y>=b&&y<=b+h})[0];
const rect2=c=>rect(...S[c],'#2fbf71','fill-opacity=".18" stroke="#1d7a43" stroke-width="2" stroke-dasharray="6 4" pointer-events="none"');
function bind(){
  root.addEventListener('click',onClick);
  root.addEventListener('input',e=>{const a=e.target.dataset.a;
    if(e.target.id==='q'){render();return}
    if(a==='deg'){const p=by(sel);setDeg(p,+e.target.value);svg.innerHTML=content(page)+'<g id="hl"></g>'+handle();$('#tool [data-a=num]').value=p.deg;$('#dir').textContent=dirText(p.deg)}});
  root.addEventListener('change',e=>{const a=e.target.dataset.a;if(!a)return;
    if(a==='mv'){if(e.target.value){pending={i:sel,to:e.target.value};tool()}}
    else if(a==='op'){saveStatus(by(sel),{op:e.target.value});render()}
    else if(a==='num'){setDeg(by(sel),+e.target.value||0);render()}});
  svg.addEventListener('pointerdown',e=>{
    if(e.target.closest('[data-rot]')){drag={rot:true};svg.setPointerCapture(e.pointerId);return}
    const g=e.target.closest('[data-i]');
    if(g){e.preventDefault();drag={i:+g.dataset.i,from:pt(e),row:!g.classList.contains('plane'),moved:false};svg.setPointerCapture(e.pointerId);return}
    const c=slotAt(pt(e));if(sel!==null&&c&&canMove(by(sel))&&c!==by(sel).slot&&at(c).length<2){pending={i:sel,to:c};tool()}else if(sel!==null){sel=pending=null;render()}});
  svg.addEventListener('pointermove',e=>{
    const q=pt(e),tip=$('#tip');
    if(drag){tip.style.display='none';
      if(drag.rot){const p=by(sel),[cx,cy]=where(p);setDeg(p,Math.round(Math.atan2(q[0]-cx,cy-q[1])*180/Math.PI/5)*5);render();return}
      const p=by(drag.i);if(drag.row||!canMove(p)||!p.slot)return;
      if(!drag.moved&&Math.hypot(q[0]-drag.from[0],q[1]-drag.from[1])<8)return;drag.moved=true;
      const el=svg.querySelector(`g.plane[data-i="${p.idx}"][transform]`);svg.appendChild(el);el.setAttribute('transform',`translate(${q[0]} ${q[1]})`);
      const c=slotAt(q);svg.querySelector('#hl').innerHTML=c&&at(c).filter(x=>x!==p).length<2?rect2(c):'';return}
    const g=e.target.closest('[data-i]');
    if(g&&e.pointerType==='mouse'){const p=by(g.dataset.i);
      tip.innerHTML=`<b style="font-size:16px;color:${gcol(p.reg)}">${esc(p.reg)}</b> ${esc(p.rawType||p.type)} · ${OPS[op(p.reg)][0]}<br>${esc(p.loc||'-')} · ${dirText(p.deg)}<br>`+p.events.map(x=>`${esc(x.name)}: <b>${pct(x.pct)}</b>`).join('<br>')+(p.jacking?'<br>AC Jacking':'')+(p.docking?'<br>Docking':'');
      tip.style.display='block';tip.style.left=Math.min(e.clientX+14,innerWidth-tip.offsetWidth-6)+'px';tip.style.top=Math.min(e.clientY+14,innerHeight-tip.offsetHeight-6)+'px'}
    else tip.style.display='none'});
  svg.addEventListener('pointerleave',()=>$('#tip').style.display='none');
  svg.addEventListener('pointercancel',()=>{drag=null;render()});
  svg.addEventListener('pointerup',e=>{const d=drag;drag=null;if(!d||d.rot)return;
    if(!d.moved){sel=sel===d.i?null:d.i;pending=null}
    else{const c=slotAt(pt(e)),p=by(d.i);if(c&&c!==p.slot&&at(c).length<2){sel=d.i;pending={i:d.i,to:c}}}
    render()});
}
/* ---------- PDF A3 landscape ---------- */
function jpeg(pg){return new Promise((ok,no)=>{const keep=sel,q=$('#q').value;sel=null;$('#q').value='';
  const s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1840 912" width="3680" height="1824" font-family="Arial,Helvetica,sans-serif">${content(pg)}</svg>`;sel=keep;$('#q').value=q;
  const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=3680;c.height=1824;const x=c.getContext('2d');x.fillStyle='#e7eaee';x.fillRect(0,0,c.width,c.height);x.drawImage(i,0,0);ok(atob(c.toDataURL('image/jpeg',.92).split(',')[1]))};i.onerror=no;i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s)})}
function makePdf(imgs){const W=1190.55,H=841.89,w=W-32,h=w*912/1840,obj=[];
  obj[1]='<</Type/Catalog/Pages 2 0 R>>';
  obj[2]=`<</Type/Pages/Count ${imgs.length}/Kids[${imgs.map((_,i)=>`${3+i*3} 0 R`).join(' ')}]>>`;
  imgs.forEach((d,i)=>{const n=3+i*3,cs=`q ${w} 0 0 ${h} 16 ${(H-h)/2} cm /I Do Q`;
    obj[n]=`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</XObject<</I ${n+2} 0 R>>>>/Contents ${n+1} 0 R>>`;
    obj[n+1]=`<</Length ${cs.length}>>stream\n${cs}\nendstream`;
    obj[n+2]=`<</Type/XObject/Subtype/Image/Width 3680/Height 1824/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${d.length}>>stream\n${d}\nendstream`});
  let out='%PDF-1.4\n';const off=[];for(let i=1;i<obj.length;i++){off[i]=out.length;out+=`${i} 0 obj\n${obj[i]}\nendobj\n`}
  const x=out.length;out+=`xref\n0 ${obj.length}\n0000000000 65535 f \n`+off.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<</Size ${obj.length}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`;
  return Uint8Array.from(out,c=>c.charCodeAt(0))}

async function downloadPdf(){const b=$('#pdf');if(!loaded)return;b.disabled=true;b.textContent='Membuat PDF…';
  try{const imgs=[];for(let i=0;i<(Math.ceil(rows().length/PER)||1);i++)imgs.push(await jpeg(i));
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([makePdf(imgs)],{type:'application/pdf'}));a.download=`Parking Layout TB ${new Date().toISOString().slice(0,10)}.pdf`;document.body.appendChild(a);a.click();a.remove()}
  catch(e){say('Gagal membuat PDF','error')}
  b.disabled=false;b.textContent='Unduh PDF'}
/* ---------- pasang ---------- */
let assets=null;
function loadAssets(){return assets||(assets=new Promise((ok,no)=>{const s=document.createElement('script');s.src='parking-assets.js?v=1';s.onload=()=>{SIL=PARKING_ASSETS.SIL;LOGO=PARKING_ASSETS.LOGO;ok()};s.onerror=()=>{assets=null;s.remove();no()};document.head.appendChild(s)}))}
function mount(){
  if(root)return true;host=document.getElementById('parkingLive');if(!host)return false;
  root=host.attachShadow({mode:'open'});
  root.innerHTML=`<style>${CSS}</style><div class="wrap"><div id="bar"><small id="info">Memuat data...</small><span class="sp"></span><input id="q" type="search" placeholder="Cari A/C Reg"><button id="reload">Muat ulang</button><button id="full">Layar penuh</button><button id="pdf" class="pri">Unduh PDF</button></div><div id="warn"></div><div class="stage"><svg viewBox="0 0 1840 912" font-family="Arial,Helvetica,sans-serif"></svg></div><div id="tip"></div><div id="tool"></div></div>`;
  svg=root.querySelector('svg');bind();
  $('#reload').onclick=()=>{sel=pending=null;render();load(true)};
  $('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():host.requestFullscreen&&host.requestFullscreen();
  $('#pdf').onclick=downloadPdf;
  return true;
}
const visible=()=>{const v=document.getElementById('viewParking');return v&&v.style.display!=='none'&&!document.hidden};
window.refreshParkingLayout=function(){
  setTimeout(()=>{
    if(visible()){if(!mount())return;loadAssets().then(()=>{sel=pending=null;load()},()=>{$('#info').textContent='Gambar denah gagal dimuat. Buka menu ini lagi.'})}
    else google.script.run.withFailureHandler(()=>{}).withSuccessHandler(r=>{if(r&&r.status){statusMap=r.st||{};badges()}}).getParkingStatus();
  },0);
};
window.parkingBadge=function(reg){const s=statusMap[key(reg)]||{};return [s.jk&&'AC JACKING',s.dk&&'DOCKING'].filter(Boolean).map(t=>`<span style="display:inline-block;margin:2px 4px 0 0;padding:1px 6px;border-radius:8px;background:#fff1c9;color:#5a3b00;font-size:10px;font-weight:700">${t}</span>`).join('')};
addEventListener('keydown',e=>{if(e.key==='Escape'&&root&&visible()){sel=pending=null;render()}});
setInterval(()=>{if(root&&visible()&&loaded&&!drag&&!pending&&sel===null&&rows().length>PER){page++;render()}},12000);
setInterval(()=>{if(root&&visible()&&loaded&&!drag&&!pending&&sel===null&&getSessionToken())load()},5*60*1000);
})();
