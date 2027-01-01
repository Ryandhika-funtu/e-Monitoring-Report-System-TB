/* Parking Layout live (e-Monitoring TB) */
(function(){
'use strict';
const D={names:{"ARR":"Not Yet Arrived at GMF","RUB": "Run Up Bay", "H1L1A": "Hangar 1 - Line 1 - A", "H1L1B": "Hangar 1 - Line 1 - B", "H1L2A": "Hangar 1 - Line 2 - A", "H1L2B": "Hangar 1 - Line 2 - B", "H3L1A": "Hangar 3 - Line 1 - A", "H3L1B": "Hangar 3 - Line 1 - B", "H3L2A": "Hangar 3 - Line 2 - A", "H3L2B": "Hangar 3 - Line 2 - B", "H3L3A": "Hangar 3 - Line 3 - A", "H3L3B": "Hangar 3 - Line 3 - B", "SH-A": "Showroom - Hangar 1 - A", "SH-B": "Showroom - Hangar 1 - B", "SH-C": "Showroom - Hangar 1 - C", "SH-D": "Showroom - Hangar 1 - D", "SH-E": "Showroom - Hangar 1 - E", "SH-F": "Showroom - Hangar 1 - F", "SH-G": "Showroom - Hangar 1 - G", "SH-H": "Showroom - Hangar 1 - H", "SH-I": "Showroom - Hangar 1 - I", "SH3A": "Showroom - Hangar 3 - A", "SH3B": "Showroom - Hangar 3 - B", "SH3C": "Showroom - Hangar 3 - C", "SH3D": "Showroom - Hangar 3 - D", "WBA": "Washing Bay - A", "WBB": "Washing Bay - B", "WBC": "Washing Bay - C", "H2L1": "Hangar 2 - Line 1 - A", "H2L2": "Hangar 2 - Line 2 - A", "H2L3": "Hangar 2 - Line 3 - A", "H2L4": "Hangar 2 - Line 4 - A", "H2L5": "Hangar 2 - Line 5 - A", "H2L6": "Hangar 2 - Line 6 - A", "H2L7": "Hangar 2 - Line 7 - A", "H2L8": "Hangar 2 - Line 8 - A", "RWH3-1": "Runway Hangar 3 Line 1", "RWH3-2": "Runway Hangar 3 Line 2", "RWH3-3": "Runway Hangar 3 Line 3"},head:{"RUB": {"A330": 90, "B777": 90, "B747": 90, "A320": 90}, "H1L1A": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "H1L1B": {"A330": -45, "B777": -45, "B747": -45, "A320": -45}, "H1L2A": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "H1L2B": {"A330": 45, "B777": 45, "B747": 45, "A320": 45}, "H3L1A": {"A330": 0, "B777": 0, "B747": 0, "A320": 0}, "H3L1B": {"A330": -135, "B777": -135, "B747": -135, "A320": -135}, "H3L2A": {"A330": 0, "B777": 0, "B747": 0, "A320": 0}, "H3L2B": {"A330": -135, "B777": -135, "B747": -135, "A320": -135}, "H3L3A": {"A330": 0, "B777": 0, "B747": 0, "A320": 0}, "H3L3B": {"A330": -135, "B777": -135, "B747": -135, "A320": -135}, "SH-A": {"A330": 0, "B777": 0, "B747": 0, "A320": 0}, "SH-B": {"A330": 0, "B777": 0, "B747": 0, "A320": 0}, "SH-C": {"A330": 0, "B777": 0, "B747": 0, "A320": 0}, "SH-D": {"A330": 0, "B777": 0, "B747": 0, "A320": 0}, "SH-E": {"A330": 0, "B777": 0, "B747": 0, "A320": 0}, "SH-F": {"A330": 0, "B777": 0, "B747": 0, "A320": 0}, "SH-G": {"A330": 0, "B777": 0, "B747": 0, "A320": 0}, "SH-H": {"A330": 0, "B777": 0, "B747": 0, "A320": 0}, "SH-I": {"A330": 0, "B777": 0, "B747": 0, "A320": 0}, "SH3A": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "SH3B": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "SH3C": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "SH3D": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "WBA": {"A330": -90, "B777": -90, "B747": -90, "A320": -90}, "WBB": {"A330": -90, "B777": -90, "B747": -90, "A320": -90}, "WBC": {"A330": -90, "B777": -90, "B747": -90, "A320": -90}, "H2L1": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "H2L2": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "H2L3": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "H2L4": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "H2L5": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "H2L6": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "H2L7": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "H2L8": {"A330": 180, "B777": 180, "B747": 180, "A320": 180}, "RWH3-1": {"B747": -90, "B777": -90, "A330": -90, "A320": -90}, "RWH3-2": {"B747": -90, "B777": -90, "A330": -90, "A320": -90}, "RWH3-3": {"B747": -90, "B777": -90, "A330": -90, "A320": -90}}};
const CSS=`:host{display:block;font:13px Arial,Helvetica,sans-serif;color:#1f2a3d}
.wrap{background:#e7eaee;border:1px solid #d5dae3;border-radius:10px;overflow:hidden}
:host(:fullscreen) .wrap{height:100vh;display:flex;flex-direction:column;border-radius:0}
:host(:fullscreen) .stage{flex:1;max-height:none}
#bar{display:flex;gap:8px;align-items:center;padding:6px 10px;border-bottom:1px solid #d5dae3;background:#f5f6f8;flex-wrap:wrap}
#bar .sp{flex:1}small{color:#5f6b7a}
#warn{display:none;padding:6px 10px;background:#fff4d6;border-bottom:1px solid #ead9a0}
button,input,select{font:inherit;color:inherit;background:#fff;border:1px solid #d5dae3;border-radius:7px;padding:5px 10px;margin:0;width:auto}
button{cursor:pointer}button.on,button.pri{background:#2f3d57;border-color:#2f3d57;color:#fff}
.stage{width:100%;aspect-ratio:1920/980;max-height:calc(100vh - 150px);min-height:260px}
svg{width:100%;height:100%;display:block;user-select:none;touch-action:pan-y}
#tip{position:fixed;display:none;pointer-events:none;background:#fff;border:1px solid #d5dae3;border-radius:9px;box-shadow:0 8px 24px #0002;padding:10px 12px;max-width:300px;z-index:9000;line-height:1.55}
#tool{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);display:none;gap:8px;align-items:center;flex-wrap:wrap;justify-content:center;background:#fff;border:1px solid #d5dae3;border-radius:12px;box-shadow:0 8px 26px #0003;padding:9px 12px;width:max-content;max-width:calc(100vw - 30px);z-index:9000}
#tool input[type=range]{width:150px;padding:0;border:0}#tool input[type=number]{width:64px}
.plane{cursor:grab}
#modal{position:fixed;inset:0;display:none;align-items:center;justify-content:center;padding:16px;background:#10141c99;z-index:9500}
#modal .box{width:380px;max-width:100%;background:#fff;border-radius:14px;box-shadow:0 18px 50px #0006;padding:22px 24px;text-align:center}
#modal h3{margin:0 0 10px;font-size:18px}#modal p{margin:0 0 6px;font-size:14px;line-height:1.55}
#modal .act{display:flex;gap:10px;justify-content:center;margin-top:18px}#modal button{min-width:110px;padding:9px 16px;font-size:14px;font-weight:700}g.plane[data-i]{touch-action:none}`;
const OPS={ga:['Garuda','#34628c','#4f9296','#2a557d'],qg:['Citilink','#4d7a58','#a3ad62','#3d6647'],non:['Non Garuda','#6d5f8a','#6d5f8a','#5c4d7a']};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pct=v=>(v*100).toFixed(2)+'%';
const SPAN={A320:36,A330:51,B777:54,B747:56};
/* garis luar siluet (koordinat gambar) untuk tanda pesawat belum mulai */
const OUTLINE={"A330":"M177 -12L170 -10L163 -3L154 16L148 41L147 99L133 93L111 95L104 104L106 141L24 189L18 197L17 220L24 230L33 232L53 225L64 225L71 218L96 213L103 207L115 205L121 200L130 199L135 203L146 203L148 264L154 305L115 337L112 344L115 366L120 370L132 371L163 360L169 369L181 371L188 369L196 360L220 370L233 371L240 369L245 362L245 341L236 330L205 306L211 250L211 204L236 200L242 206L253 206L262 214L275 219L286 219L292 225L305 225L316 230L329 231L336 229L341 222L340 199L327 184L252 141L254 104L248 96L224 93L211 99L211 50L205 20L195 -3L188 -10Z","B747":"M175 -12L165 -7L153 26L153 41L150 46L150 100L134 114L108 114L101 125L102 142L90 154L81 150L67 150L57 155L54 161L56 185L19 221L19 253L27 262L39 262L52 249L82 230L101 221L112 221L122 211L149 201L150 274L156 296L114 334L110 349L113 362L119 367L129 368L162 359L168 369L178 371L185 369L190 359L194 358L234 368L241 366L247 358L247 338L232 321L225 318L203 297L206 288L206 202L211 201L216 205L225 206L244 221L255 221L263 227L274 229L311 253L318 261L325 263L334 261L340 253L340 224L334 213L324 203L314 199L302 184L305 179L305 164L298 153L289 150L267 152L256 142L257 122L251 114L224 114L206 98L206 30L194 -1L185 -10Z","B777":"M177 -12L170 -10L163 -3L152 27L152 115L135 110L115 113L109 121L109 150L90 166L47 191L21 210L10 227L10 234L16 242L27 244L79 225L91 224L104 216L125 209L137 213L151 209L152 298L155 309L117 340L115 362L120 369L132 371L166 360L172 365L184 365L191 359L219 370L232 371L239 369L244 362L244 345L232 331L202 307L207 295L207 210L231 209L240 215L251 215L330 244L339 243L345 238L347 225L315 194L268 166L247 150L247 121L242 114L221 110L207 115L206 28L195 -1L187 -10Z","A320":"M180 -12L171 -10L162 -2L150 21L144 60L144 112L137 117L128 105L119 102L99 105L91 115L88 141L7 180L1 187L-5 204L-2 217L3 221L12 222L44 212L52 216L62 216L71 205L82 202L100 205L109 195L125 203L143 196L144 247L150 288L101 323L96 346L103 355L110 357L160 346L166 363L178 370L185 368L192 361L197 345L245 357L254 355L260 347L260 330L256 323L208 289L213 251L214 196L230 204L237 202L243 195L249 195L256 203L273 201L284 204L294 215L304 215L311 211L346 222L355 220L361 212L360 194L350 180L268 139L268 118L260 106L239 102L229 105L220 116L213 111L213 58L208 24L197 0L187 -10Z"};
const RED='#ff4d4f';
let SIL=null,LOGO=null,planes=[],lost=[],statusMap={},sel=null,pending=null,drag=null,page=0,busy=0,seq=0,loading=false,loaded=false,stampText='';
let host,root,svg;
const $=s=>root.querySelector(s);
const at=c=>planes.filter(p=>p.slot===c);
/* zona ARR (belum tiba) tidak dibatasi; slot lain maksimal 2 pesawat */
const room=(c,p)=>c==='ARR'||at(c).filter(x=>x!==p).length<2;
const head=(s,t)=>(D.head[s]||{})[t]??0;
const key=r=>String(r||'').trim().toUpperCase();
const op=r=>(statusMap[key(r)]||{}).op||(planes.find(p=>p.reg===r)||{}).auto||'non';
const gcol=r=>OPS[op(r)][1],gcol2=r=>OPS[op(r)][2];
/* ---------- denah (alternatif B, disetujui) ---------- */
const VW=1920,VH=980,ASPH='#232528',SLOT='#2d3034',EDGE='#54585e',WALL='#46566c',YEL='#e9c94f';
const X=x=>+(10+(x-424)*1445/1406).toFixed(1),Y=y=>+(78+(y-74)*894/838).toFixed(1);
const R=(x,y,w,h)=>[X(x),Y(y),+(X(x+w)-X(x)).toFixed(1),+(Y(y+h)-Y(y)).toFixed(1)];
/* koordinat denah dasar; S = [x,y,lebar,tinggi,label] pada kanvas */
const S={};
(function(){
  const add=(k,x,y,w,h,l)=>S[k]=[...R(x,y,w,h),l];
  'ABCD'.split('').forEach((k,i)=>add('SH3'+k,1040+i*137,104,132,120,'SH3'+k));
  [1,2,3].forEach(i=>{const x=1040+(i-1)*183;add('RWH3-'+i,x,284,178,96,'RUNWAY H3 · L'+i);add('H3L'+i+'B',x,396,178,100,'L'+i+' · B');add('H3L'+i+'A',x,499,178,100,'L'+i+' · A')});
  for(let i=8;i>0;i--)add('H2L'+i,1040+(8-i)*68.5,655,67,80,'L'+i);
  add('H1L2A',634,430,183,148,'L2 · A');add('H1L1A',821,430,183,148,'L1 · A');add('H1L2B',634,582,183,148,'L2 · B');add('H1L1B',821,582,183,148,'L1 · B');
  'ABCDEFGHI'.split('').forEach((k,i)=>add('SH-'+k,634+i*108.2,782,105,106,'SH-'+k));
  ['A','B','C'].forEach((k,i)=>add('WB'+k,1668,330+i*136,150,130,k));
  add('RUB',446,706,130,108,'RUN UP BAY');
  S.ARR=[20,88,604,318,'BELUM TIBA DI GMF'];
})();
const rect=(x,y,w,h,f,e='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${e}/>`;
const text=(x,y,t,sz,f='#fff',e='')=>`<text x="${x}" y="${y}" font-size="${sz}" fill="${f}" ${e}>${esc(t)}</text>`;
const mid='text-anchor="middle"',bold='font-weight="bold"',end='text-anchor="end"';
const area=(x,y,w,h)=>rect(...R(x,y,w,h),'#1d1f22',`rx="10" stroke="${EDGE}"`);
function hgr(x,y,w,h,t,door){
  const[a,b,c,d]=R(x,y,w,h),ny=door==='top'?b+d-26:b;
  return rect(a,b,c,d,'#1b1d20',`stroke="${WALL}" stroke-width="4"`)+rect(a,ny,c,26,WALL)+text(a+c/2,ny+19,t,17,'#fff',`${mid} ${bold} letter-spacing="3"`);
}
const road=d=>`<path d="${d}" fill="none" stroke="${YEL}" stroke-width="1.8" stroke-dasharray="9 7"/>`;
function guides(){
  const d=['M1129 262H1608Q1632 262 1632 290','M1632 290V735Q1632 760 1606 760H576'];
  [0,1,2,3].forEach(i=>{const c=1106+i*137;d.push(`M${c+30} 262Q${c} 262 ${c} 236V224`)});
  [1129,1312,1495].forEach(c=>d.push(`M${c+30} 262Q${c} 262 ${c} 290V380`));
  [395,531,667].forEach(y=>d.push(`M1632 ${y-30}Q1632 ${y} 1662 ${y}H1668`));
  [725,912].forEach(c=>d.push(`M${c+16} 760Q${c} 760 ${c} 743V734`));
  for(let i=0;i<8;i++){const c=1074+i*68.5;d.push(`M${c+16} 760Q${c} 760 ${c} 744V738`)}
  for(let i=0;i<9;i++){const c=686.5+i*108.2;d.push(`M${c+28} 760Q${c} 760 ${c} 782`)}
  const tr=p=>{let cmd,n=0;return p.match(/[MHVQ]|-?\d+(\.\d+)?/g).map(t=>{if('MHVQ'.includes(t)){cmd=t;n=0;return t}const isX=cmd==='H'||(cmd!=='V'&&n%2===0);n++;return isX?X(+t):Y(+t)}).join(' ')};
  return road(d.map(tr).join(' '));
}
const slotLabel=(c,halo)=>{const[x,y,,,l]=S[c],sz=c.startsWith('H2')?12:14;return text(x+9,y+sz+5,l,sz,'#e4e7ea',bold+(halo?` stroke="${SLOT}" stroke-width="5" paint-order="stroke"`:''))};
function floor(){
  let o=`<defs><pattern id="asp" width="23" height="23" patternUnits="userSpaceOnUse"><g fill="#fff" fill-opacity=".07"><circle cx="3" cy="4" r="1"/><circle cx="15" cy="2" r=".7"/><circle cx="9" cy="13" r=".8"/><circle cx="20" cy="17" r="1"/><circle cx="5" cy="20" r=".6"/></g></pattern></defs>`;
  o+=rect(0,0,VW,VH,'#eef0f3')+rect(10,78,1445,894,ASPH,'rx="14"')+rect(10,78,1445,894,'url(#asp)','rx="14"');
  o+=hgr(1032,388,560,234,'HANGAR 3','top')+hgr(1032,630,560,108,'HANGAR 2','bottom')+hgr(626,396,386,338,'HANGAR 1','bottom');
  o+=area(1032,94,560,138)+area(438,698,146,124)+area(1660,300,166,438);
  o+=text(X(1743),Y(319),'WASHING BAY',16,'#cfd4da',`${mid} ${bold} letter-spacing="2"`)
    +text(X(1312),Y(88),'SHOWROOM HANGAR 3',14,'#cfd4da',`${mid} ${bold} letter-spacing="3"`)
    +text(X(1124),Y(906),'SHOWROOM HANGAR 1',14,'#cfd4da',`${mid} ${bold} letter-spacing="3"`);
  o+=guides();
  for(const c in S){const[x,y,w,h]=S[c];o+=(c==='ARR'?rect(x,y,w,h,'#3b3f46',`rx="10" stroke="#cfd4da" stroke-width="2" stroke-dasharray="10 7"`):rect(x,y,w,h,SLOT,`rx="6" stroke="${EDGE}" stroke-width="1.5"`))+slotLabel(c)}
  o+=road(`M${X(576)} ${Y(760)}H${X(462)}`);
  /* kepala halaman */
  o+=rect(12,8,230,58,'#fff','rx="8"')+`<image href="${LOGO.gmf}" x="22" y="15" width="210" height="44"/>`
    +text(262,37,'Work in Progress & Layout',28,'#1f2a3d',bold)+text(262,62,'TB Base Maintenance',18,'#566273')+text(470,62,stamp(),13,'#5f6b7a');
  let x=VW-560;
  for(const k in OPS){const n=new Set(planes.filter(p=>op(p.reg)===k).map(p=>key(p.reg))).size;
    o+=`<circle cx="${x}" cy="38" r="10" fill="${OPS[k][1]}"/><path d="M${x} 28a10 10 0 0 1 0 20z" fill="${OPS[k][2]}"/>`+text(x+17,45,`${OPS[k][0]} (${n})`,20,'#1f2a3d');x+=150}
  const wait=planes.filter(p=>p.slot&&p.pending).length;
  o+=`<circle cx="1135" cy="38" r="11" fill="none" stroke="${RED}" stroke-width="2.5" stroke-dasharray="5 3"/>`+text(1154,45,`Belum mulai (${wait})`,20,'#1f2a3d');
  return o+`<circle cx="${VW-42}" cy="38" r="33" fill="#fff"/><image href="${LOGO.tb}" x="${VW-73}" y="7" width="62" height="62"/>`;
}
/* ---------- daftar pesawat ---------- */
const PER=18;
const rows=()=>planes;
const avg=p=>Math.min(1,p.events.reduce((a,e)=>a+e.pct,0)/p.events.length);
function table(pg){
  const all=[...rows()].sort((a,b)=>String(a.slot||'').localeCompare(String(b.slot||''))),list=all.slice(pg*PER,pg*PER+PER),pages=Math.ceil(all.length/PER)||1,h=850/PER,px=1465,w=445;
  let o=rect(px,78,w,894,'#fff','rx="12" stroke="#d5dae3"')+text(px+16,108,'Pesawat dan progress',20,'#1f2a3d',bold);
  if(pages>1)o+=text(px+w-16,108,`Halaman ${pg+1}/${pages}`,13,'#5f6b7a',end);
  list.forEach((p,i)=>{const y=122+i*h,n=p.events.length;let ev=p.events[0].name.trim();
    if(ev.length>30)ev=ev.slice(0,29)+'…';if(n>1)ev+=`  +${n-1}`;
    if(p.pending&&ev.length>18)ev=ev.slice(0,17)+'…';if(p.pending)ev+=` · ${waitText(p)}`;
    o+=`<g data-i="${p.idx}" style="cursor:pointer" opacity="${match(p)?1:.25}">`+rect(px+8,y,w-16,h-4,sel===p.idx?'#f1e3b0':i%2?'#f3f5f7':'#e8ebef','rx="6"')+rect(px+14,y+6,3,h-16,gcol(p.reg))+rect(px+17,y+6,3,h-16,gcol2(p.reg))
      +text(px+28,y+h*.44,p.reg,19,'#1f2a3d',bold)+text(px+150,y+h*.44,p.slot==='ARR'?'Belum tiba':p.slot||'-',16,'#4b5768')+text(px+28,y+h*.82,ev,14,'#4b5768')
      +text(px+w-20,y+h*.58,p.pending?'—':`${(avg(p)*100).toFixed(0)}%`,21,avg(p)>=.9999?'#2f7a4f':'#1f2a3d',`${bold} ${end}`)+'</g>';
  });
  return o;
}
const match=p=>{const e=$('#q'),t=e?e.value.trim().toLowerCase():'';return !t||p.reg.toLowerCase().includes(t)};
const CHIP=22;
/* kotak milik satu pesawat di dalam slot: [x,y,lebar,tinggi] */
/* susunan kartu zona ARR [kolom,baris]: dipilih yang terkecil yang cukup */
function grid(n){return[[3,4],[4,6],[5,8],[6,10]].find(([c,r])=>c*r>=n)||[6,Math.ceil(n/6)]}
function cell(p){const[x,y,w,h]=S[p.slot],g=at(p.slot);
  if(p.slot!=='ARR'){const cw=w/g.length;return[x+cw*g.indexOf(p),y,cw,h]}
  g.sort((a,b)=>(a.start||9e15)-(b.start||9e15)||a.reg.localeCompare(b.reg));
  const[cols,rs]=grid(g.length),i=g.indexOf(p),cw=(w-12)/cols,ch=(h-36)/rs;
  return[x+6+cw*(i%cols),y+30+ch*Math.floor(i/cols),cw,ch]}
/* lebar ruang ikon pesawat pada kartu */
const iconW=(w,h)=>Math.min(h,w*.34,62);
function where(p){const[x,y,w,h]=cell(p);if(p.slot==='ARR')return[x+3+iconW(w,h)/2,y+h/2];return[x+w/2,y+20+(h-20-CHIP-5)/2]}
function fit(p){if(p.slot!=='ARR')return 1;const[,,w,h]=cell(p);return Math.min(1,(Math.min(iconW(w,h),h-4)-5)/((SPAN[p.type]||80)*1.25))}
function cards(){return at('ARR').map(p=>{const[x,y,w,h]=cell(p);
  return `<g class="plane" data-i="${p.idx}" opacity="${match(p)?1:.15}">`+rect(x+2,y+2,w-4,h-4,sel===p.idx?'#5c5330':'#2d3036',`rx="6" stroke="${RED}" stroke-width="1" stroke-dasharray="4 3"`)+'</g>'}).join('')}
function cardText(p){const[x,y,w,h]=cell(p),tx=x+iconW(w,h)+6,room=x+w-6-tx,fs=Math.max(8,Math.min(16,h*.28,room/4.8)),n=daysTo(p),
  date=p.start?p.start.toLocaleDateString('id-ID',{day:'numeric',month:'short'}):'',hg=String(p.hangar||'').replace(/^hangar/i,'Hangar'),
  when=date?(n>0?`mulai ${date}`:`jadwal ${date}`):'belum tiba',sub=when.length*fs*.43<=room?when:date,tri=h>=40&&hg,
  line=(t,f)=>text(tx,y+h*f,t,(fs*.75).toFixed(1),'#c9ced6');
  return `<g data-i="${p.idx}" class="plane" opacity="${match(p)?1:.15}">`+rect(x+4,y+5,3,h-10,gcol(p.reg))+text(tx,y+h*(tri?.36:.46),p.reg,fs.toFixed(1),'#fff',bold)+(tri?line(hg,.62)+line(sub,.86):line(sub,.8))+'</g>'}
function plane(p){
  const[cx,cy]=where(p),im=SIL[p.type]||SIL.A330,L=SPAN[p.type]||80,k=L/im.bw,m=`pk${p.idx}`;
  const img=`<image href="${im.uri}" x="${-im.cx*k}" y="${-im.cy*k}" width="${im.w*k}" height="${im.h*k}"/>`;
  let o=`<g class="plane" data-i="${p.idx}" transform="translate(${cx} ${cy}) scale(${fit(p)})" opacity="${match(p)?1:.15}"><mask id="${m}" maskUnits="userSpaceOnUse" x="-90" y="-90" width="180" height="180" style="mask-type:alpha">${img}</mask><circle r="${L*.5}" fill="#ffd44d" fill-opacity="${sel===p.idx?.3:0}"/><g transform="rotate(${p.deg})">`;
  if(p.docking){const s=L/100;o+=`<g transform="scale(${s})" fill="#e9c877" stroke="#a9822f" stroke-width="1"><path d="M-17 -60H17V-30H11V-53H-11V-30H-17Z"/><path d="M-56 4L-14 -17V-8L-50 14Z"/><path d="M56 4L14 -17V-8L50 14Z"/><path d="M-38 26L-10 14V22L-34 39Z"/><path d="M38 26L10 14V22L34 39Z"/><path d="M-27 28H-20V52H20V28H27V60H-27Z"/></g>`}
  const H=im.h*k,t=H*.15,w=L*.24;
  if(p.pending)o+='<g opacity=".4">';
  o+=`<rect x="-90" y="-90" width="180" height="180" fill="#fff" mask="url(#${m})"/><path d="M${-w} ${t+3}L${w} ${t-3}V90H${-w}Z" fill="${gcol(p.reg)}" mask="url(#${m})"/><path d="M${-w} ${t+H*.17+3}L${w} ${t+H*.17-3}V90H${-w}Z" fill="${gcol2(p.reg)}" mask="url(#${m})"/>`;
  if(p.jacking)o+=[[0,-.3],[-.24,.07],[.24,.07],[0,.33]].map(([x,y])=>`<circle cx="${x*L}" cy="${y*L}" r="3.2" fill="#d7263d" stroke="#fff" stroke-width="1"/>`).join('');
  if(p.pending){const d=OUTLINE[p.type]||OUTLINE.A330;
    o+=`</g><path d="${d}" transform="translate(${-im.cx*k} ${-im.cy*k}) scale(${k})" fill="none" stroke="${RED}" stroke-width="${1.3/(k*fit(p))}" stroke-dasharray="${3/(k*fit(p))} ${1.8/(k*fit(p))}" stroke-linejoin="round"/>`}
  o+=`<rect x="${-L/2}" y="${-L/2}" width="${L}" height="${L}" fill="#000" fill-opacity="0"/></g>`;
  const tag=[p.jacking&&'JACKING',p.docking&&'DOCKING'].filter(Boolean).join(' + ');
  if(tag){const tw=tag.length*5.8+8;o+=rect(-tw/2,-L/2-14,tw,13,p.docking?'#fff1c9':'#ffdfe3','rx="7" stroke="#a9822f" stroke-width=".6"')+text(0,-L/2-4.5,tag,8,'#5a3b00',`${mid} ${bold}`)}
  return o+'</g>';
}
function labels(){
  let o='';
  for(const c in S){const g=at(c),[x,y,w,h]=S[c];if(!g.length)continue;
    if(!c.startsWith('H2'))o+=slotLabel(c,true);
    if(c==='ARR'){o+=text(x+w-12,y+19,`${g.length} pesawat`,13,'#e5e7eb',end)+g.map(cardText).join('');continue}
    g.forEach(p=>{const[,ky,cw,kh]=cell(p),cx=where(p)[0],bw=Math.min(cw-8,128),a=cx-bw/2,b=ky+kh-CHIP-3,v=p.pending?0:avg(p),vt=p.pending?shortWait(p):`${(v*100).toFixed(0)}%`;
      o+=`<g data-i="${p.idx}" class="plane" opacity="${match(p)?1:.15}">`+rect(a,b,bw,CHIP,gcol(p.reg),p.pending?`rx="5" stroke="${RED}" stroke-width="1.5" stroke-dasharray="4 3"`:'rx="5" stroke="#fff" stroke-opacity=".5"');
      if(bw<76)o+=text(cx,b+CHIP*.68,p.reg,Math.min(12,bw/5.6).toFixed(1),'#fff',`${mid} ${bold}`);
      else{const fs=bw<110?11:13;o+=text(a+5,b+CHIP*.68,p.reg,fs,'#fff',bold)+text(a+bw-4,b+CHIP*.68,vt,fs-1,'#fff',end)+rect(a+6,b+CHIP-4,(bw-12)*v,2,'#f4e3a1')}
      o+='</g>'});
  }
  return o;
}
function handle(){
  if(sel===null)return'';const p=by(sel);if(!p||!p.slot||p.slot==='ARR'||!canMove(p))return'';const[cx,cy]=where(p),r=(SPAN[p.type]||80)*.72,a=p.deg*Math.PI/180,x=cx+Math.sin(a)*r,y=cy-Math.cos(a)*r;
  return `<g class="ui"><path d="M${cx} ${cy}L${x} ${y}" stroke="#ffd44d" stroke-width="1.5" stroke-dasharray="4 3"/><circle data-rot cx="${x}" cy="${y}" r="9" fill="#ffd44d" stroke="#7a5200" stroke-width="1.5" style="cursor:crosshair"/></g>`;
}
const stamp=()=>stampText;
function content(pg){return floor()+table(pg)+cards()+planes.filter(p=>p.slot).map(plane).join('')+labels()}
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
SLOT_OF[norm('Belum Tiba di GMF')]='ARR';   /* nilai lama di sheet */
function toPct(v){const s=String(v==null?'':v).trim();if(!s)return 0;const n=parseFloat(s.replace(',','.'));if(isNaN(n))return 0;return s.includes('%')||n>1.0001?n/100:n}
function typeOf(t){const s=String(t||'').toUpperCase();return /747/.test(s)?'B747':/777/.test(s)?'B777':/330/.test(s)?'A330':/320|321|319|737/.test(s)?'A320':'A330'}
function autoOp(r){const c=String(r.cust||'').toUpperCase(),g=String(r.ga||'').toUpperCase().trim();
  if(c.includes('CITILINK'))return 'qg';if(c.includes('GARUDA'))return 'ga';
  return g==='GARUDA'?(/^PK-G(L|Q|T|J|G)/.test(key(r.ac))?'qg':'ga'):'non'}
function dayOf(v){const s=String(v==null?'':v).trim(),m=s.match(/^(\d{4})-(\d\d)-(\d\d)/),d=m?new Date(+m[1],m[2]-1,+m[3]):new Date(s);
  if(!s||isNaN(d))return null;d.setHours(0,0,0,0);return d}
const today=()=>{const d=new Date();d.setHours(0,0,0,0);return d};
/* cadangan bila server belum mengirim Start Date */
function startFromReport(r){try{const x=globalData.find(g=>key(g.fullRow[COL.AC_REG])===key(r.ac)&&String(g.fullRow[COL.REV])===String(r.rev));return x?x.fullRow[COL.START_DATE]:''}catch(e){return ''}}
const daysTo=p=>p.start?Math.round((p.start-today())/864e5):null;
const shortWait=p=>daysTo(p)>0?`mulai ${p.start.toLocaleDateString('id-ID',{day:'numeric',month:'short'})}`:'—';
const waitText=p=>{const n=daysTo(p),t=p.start&&p.start.toLocaleDateString('id-ID',{day:'numeric',month:'short'});
  return n>0?`mulai ${t}`:p.slot==='ARR'?'belum tiba':'belum mulai'};
function canMove(p){return !isViewOnly&&(isSuperAdmin||isEditAll||p.hangar===currentHangar)}
function setData(res){
  statusMap=res.st||{};
  const map=new Map();
  (res.rows||[]).forEach(r=>{
    if(!key(r.ac))return;
    const slot=SLOT_OF[norm(r.loc)]||null,id=key(r.ac)+'@'+(slot||norm(r.loc));
    let p=map.get(id);
    if(!p){p={idx:map.size,id,reg:String(r.ac).trim(),type:typeOf(r.type),rawType:r.type,slot,loc:r.loc,hangar:r.hangar,rev:r.rev,auto:autoOp(r),events:[]};map.set(id,p)}
    p.events.push({name:String(r.maint||r.rev||'-'),pct:toPct(r.pct),rev:r.rev,start:dayOf(r.start||startFromReport(r))});
  });
  planes=[...map.values()];
  /* belum mulai: belum tiba, atau semua proyeknya baru mulai setelah hari ini */
  planes.forEach(p=>{const d=p.events.map(e=>e.start),future=d.every(x=>x&&x>today());
    p.start=d.filter(Boolean).sort((a,b)=>a-b)[0]||null;p.pending=p.slot==='ARR'||future});
  planes.forEach(p=>{const s=statusMap[key(p.reg)]||{};p.deg=p.slot==='ARR'?0:s.deg==null||isNaN(s.deg)?head(p.slot,p.type):s.deg;p.jacking=!!s.jk;p.docking=!!s.dk});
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
  busy++;seq++;p.slot=to;p.loc=loc;p.pending=to==='ARR'||p.events.every(e=>e.start&&e.start>today());p.deg=to==='ARR'?0:head(to,p.type);if(statusMap[key(reg)])statusMap[key(reg)].deg=null;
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
  const m=$('#modal');
  if(pending){const p=by(pending.i),o=at(pending.to).filter(x=>x!==p);
    t.style.display='none';$('#tip').style.display='none';
    m.innerHTML=`<div class="box" role="dialog" aria-modal="true" aria-labelledby="mtitle"><h3 id="mtitle">Pindahkan ${esc(p.reg)}?</h3><p>Dari <b>${esc(p.loc||'(belum ada posisi)')}</b><br>ke <b>${D.names[pending.to]}</b></p>${o.length?`<p>Berbagi slot dengan ${esc(o.map(x=>x.reg).join(', '))}.</p>`:''}<p><small>Lokasi di Daily Report ikut berubah.</small></p><div class="act"><button class="pri" data-a="yes">Ya</button><button data-a="no">Tidak</button></div></div>`;
    m.style.display='flex';return}
  m.style.display='none';m.innerHTML='';
  if(sel!==null){const p=by(sel),ed=canMove(p);
    const info=`<b style="color:${gcol(p.reg)}">${esc(p.reg)}</b>`;
    t.innerHTML=!ed?info+`<span>${esc(p.loc||'-')}. Anda tidak punya hak ubah untuk ${esc(p.hangar)}.</span><button data-a="close">Tutup</button>`:
    info+`<select data-a="mv">${p.slot?'':'<option value="">Pilih lokasi</option>'}${Object.keys(S).filter(c=>c===p.slot||room(c,p)).map(c=>`<option value="${c}"${c===p.slot?' selected':''}>${D.names[c]}</option>`).join('')}</select>`+(p.slot&&p.slot!=='ARR'?
    `<span>Arah</span><button data-a="l">-15°</button><input type="range" min="-180" max="180" step="5" value="${p.deg}" data-a="deg"><button data-a="r">+15°</button><input type="number" min="-180" max="180" value="${p.deg}" data-a="num"><small id="dir">${dirText(p.deg)}</small>
    <button data-a="jk" class="${p.jacking?'on':''}">AC Jacking</button><button data-a="dk" class="${p.docking?'on':''}">Docking</button><select data-a="op">${Object.entries(OPS).map(([k,v])=>`<option value="${k}"${op(p.reg)===k?' selected':''}>${v[0]}</option>`).join('')}</select>`:'')+'<button data-a="close">Selesai</button>'}
  t.style.display=sel!==null?'flex':'none';
}
function setDeg(p,d){p.deg=wrap(Math.round(d));saveStatus(p,{deg:p.deg})}
function onClick(e){
  const lostBtn=e.target.closest('[data-lost]');if(lostBtn){sel=+lostBtn.dataset.lost;pending=null;tool();return}
  if(e.target.id==='modal'){pending=sel=null;render();return}
  const b=e.target.closest('#tool [data-a],#modal [data-a]'),a=b&&b.dataset.a;if(!a||['mv','deg','num','op'].includes(a))return;
  const p=by(pending?pending.i:sel);
  if(a==='yes'){const to=pending.to;pending=null;sel=null;move(p,to);return}
  if(a==='no')pending=sel=null;else if(a==='l'||a==='r')setDeg(p,p.deg+(a==='l'?-15:15));
  else if(a==='jk')saveStatus(p,{jk:!p.jacking});else if(a==='dk')saveStatus(p,{dk:!p.docking});else sel=null;
  render();
}
const pt=e=>{const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());return[q.x,q.y]};
const slotAt=([x,y])=>Object.keys(S).filter(c=>{const[a,b,w,h]=S[c];return x>=a&&x<=a+w&&y>=b&&y<=b+h})[0];
const rect2=c=>rect(...S[c].slice(0,4),'#2fbf71','fill-opacity=".18" stroke="#1d7a43" stroke-width="2" stroke-dasharray="6 4" pointer-events="none"');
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
    const c=slotAt(pt(e));if(sel!==null&&c&&canMove(by(sel))&&c!==by(sel).slot&&room(c,by(sel))){pending={i:sel,to:c};tool()}else if(sel!==null){sel=pending=null;render()}});
  svg.addEventListener('pointermove',e=>{
    const q=pt(e),tip=$('#tip');
    if(drag){tip.style.display='none';
      if(drag.rot){const p=by(sel),[cx,cy]=where(p);setDeg(p,Math.round(Math.atan2(q[0]-cx,cy-q[1])*180/Math.PI/5)*5);render();return}
      const p=by(drag.i);if(drag.row||!canMove(p)||!p.slot)return;
      if(!drag.moved&&Math.hypot(q[0]-drag.from[0],q[1]-drag.from[1])<8)return;drag.moved=true;
      const el=svg.querySelector(`g.plane[data-i="${p.idx}"][transform]`);svg.appendChild(el);el.setAttribute('transform',`translate(${q[0]} ${q[1]})`);
      const c=slotAt(q);svg.querySelector('#hl').innerHTML=c&&room(c,p)?rect2(c):'';return}
    const g=e.target.closest('[data-i]');
    if(g&&e.pointerType==='mouse'){const p=by(g.dataset.i);
      tip.innerHTML=`<b style="font-size:16px;color:${gcol(p.reg)}">${esc(p.reg)}</b> ${esc(p.rawType||p.type)} · ${OPS[op(p.reg)][0]}<br>${esc(p.loc||'-')} · ${dirText(p.deg)}<br>${p.pending?`<b style="color:#b91c1c">${waitText(p)}</b><br>`:''}`+p.events.map(x=>`${esc(x.name)}: <b>${pct(x.pct)}</b>`).join('<br>')+(p.jacking?'<br>AC Jacking':'')+(p.docking?'<br>Docking':'');
      tip.style.display='block';tip.style.left=Math.min(e.clientX+14,innerWidth-tip.offsetWidth-6)+'px';tip.style.top=Math.min(e.clientY+14,innerHeight-tip.offsetHeight-6)+'px'}
    else tip.style.display='none'});
  svg.addEventListener('pointerleave',()=>$('#tip').style.display='none');
  svg.addEventListener('pointercancel',()=>{drag=null;render()});
  svg.addEventListener('pointerup',e=>{const d=drag;drag=null;if(!d||d.rot)return;
    if(!d.moved){sel=sel===d.i?null:d.i;pending=null}
    else{const c=slotAt(pt(e)),p=by(d.i);if(c&&c!==p.slot&&room(c,p)){sel=d.i;pending={i:d.i,to:c}}}
    render()});
}
/* ---------- PDF A3 landscape ---------- */
function jpeg(pg){return new Promise((ok,no)=>{const keep=sel,q=$('#q').value;sel=null;$('#q').value='';
  const s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 980" width="3840" height="1960" font-family="Arial,Helvetica,sans-serif">${content(pg)}</svg>`;sel=keep;$('#q').value=q;
  const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=3840;c.height=1960;const x=c.getContext('2d');x.fillStyle='#eef0f3';x.fillRect(0,0,c.width,c.height);x.drawImage(i,0,0);ok(atob(c.toDataURL('image/jpeg',.92).split(',')[1]))};i.onerror=no;i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s)})}
function makePdf(imgs){const W=1190.55,H=841.89,w=W-32,h=w*980/1920,obj=[];
  obj[1]='<</Type/Catalog/Pages 2 0 R>>';
  obj[2]=`<</Type/Pages/Count ${imgs.length}/Kids[${imgs.map((_,i)=>`${3+i*3} 0 R`).join(' ')}]>>`;
  imgs.forEach((d,i)=>{const n=3+i*3,cs=`q ${w} 0 0 ${h} 16 ${(H-h)/2} cm /I Do Q`;
    obj[n]=`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</XObject<</I ${n+2} 0 R>>>>/Contents ${n+1} 0 R>>`;
    obj[n+1]=`<</Length ${cs.length}>>stream\n${cs}\nendstream`;
    obj[n+2]=`<</Type/XObject/Subtype/Image/Width 3840/Height 1960/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${d.length}>>stream\n${d}\nendstream`});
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
  root.innerHTML=`<style>${CSS}</style><div class="wrap"><div id="bar"><small id="info">Memuat data...</small><span class="sp"></span><input id="q" type="search" placeholder="Cari A/C Reg"><button id="reload">Muat ulang</button><button id="full">Layar penuh</button><button id="pdf" class="pri">Unduh PDF</button></div><div id="warn"></div><div class="stage"><svg viewBox="0 0 1920 980" font-family="Arial,Helvetica,sans-serif"></svg></div><div id="tip"></div><div id="tool"></div><div id="modal"></div></div>`;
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
