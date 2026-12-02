{
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const p2=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());
const TM=['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
const TMS=['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
const TD=['อา.','จ.','อ.','พ.','พฤ.','ศ.','ส.'];
const CATS={out:['อาหาร','เดินทาง','ของใช้','ช้อปปิ้ง','ค่าน้ำ-ไฟ','ค่าเช่า','โทรศัพท์-เน็ต','สุขภาพ','บันเทิง','การศึกษา','อื่นๆ'],in:['เงินเดือน','รายได้เสริม','ขายของ','ได้รับโอน','อื่นๆ']};
const POT={normal:'เงินเก็บปกติ',emergency:'เงินเก็บฉุกเฉิน'};
const DEBT='กยศ.';
const fmt=n=>'฿'+Math.abs(n).toLocaleString('th-TH',{maximumFractionDigits:2});
const num=v=>{const n=parseFloat(String(v??'').replace(/[,\s฿]/g,''));return isFinite(n)&&n>=0?Math.round(n*100)/100:0};
const today=()=>iso(new Date());
const LK='ledger.entries.v1',SK='ledger.settings.v1';
const lread=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k)||'null');return v??d}catch(e){return d}};
const lwrite=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const newId=()=>(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2));
const clean=e=>{
  const type=['in','out','save','debt','adj'].includes(e.type)?e.type:'out';
  const pot=type==='adj'?(ADJ_POTS.includes(e.pot)?e.pot:'cash'):e.pot==='emergency'?'emergency':'normal';
  return {id:String(e.id||newId()),type,amount:num(e.amount),
    cat:type==='adj'?ADJ_NAME[pot]:type==='save'?POT[pot]:type==='debt'?DEBT:String(e.cat||'อื่นๆ').slice(0,40),
    pot:type==='save'||type==='adj'?pot:'',dir:type==='adj'?(e.dir==='down'?'down':'up'):type==='save'&&e.dir==='wd'?'wd':'dep',
    note:String(e.note||'').slice(0,200),date:/^\d{4}-\d{2}-\d{2}$/.test(e.date)?e.date:today(),
    by:String(e.by||''),ts:Number(e.ts)||0,
    slip:/^[A-Za-z0-9_-]{6,80}$/.test(e.slip||'')?e.slip:'',ref:String(e.ref||'').slice(0,60)};
};
const ADJ_POTS=['cash','normal','emergency','debt'];
const ADJ_NAME={cash:'เงินคงเหลือใช้ได้',normal:'เงินเก็บปกติ',emergency:'เงินเก็บฉุกเฉิน',debt:'หนี้ กยศ.'};
const adjAmt=e=>e.dir==='down'?-e.amount:e.amount;
const DEF={ns:0,ng:0,es:0,eg:0,ds:250000,dm:0};
const cleanSet=s=>{const o={};for(const k in DEF)o[k]=s&&s[k]!=null?num(s[k]):DEF[k];return o};
// how an entry changes spendable cash
const cash=e=>e.type==='in'?e.amount:e.type==='out'?-e.amount:e.type==='save'?(e.dir==='wd'?e.amount:-e.amount):e.type==='adj'?(e.pot==='cash'?adjAmt(e):0):-e.amount;

const ld=lread(LK,[]);
const S={entries:(Array.isArray(ld)?ld:[]).map(clean),set:cleanSet(lread(SK,{})),ym:today().slice(0,7),day:null,q:'',ct:'out',
  mode:'local',canWrite:true,me:'',myName:'',names:{},f:null};
let deferredInstall=null;

function setStatus(html){$('status').innerHTML=html}

function render(){
  const [y,m]=S.ym.split('-').map(Number);
  $('mlabel').textContent=TM[m-1]+' '+(y+543);
  $('next').disabled=S.ym>=today().slice(0,7);
  const ms=S.entries.filter(e=>e.date.startsWith(S.ym));
  let tin=0,tout=0,tsd=0;
  let tadj=0;
  for(const e of ms){if(e.type==='in')tin+=e.amount;else if(e.type==='out')tout+=e.amount;else if(e.type==='adj')tadj+=cash(e);else tsd-=cash(e)}
  const bal=tin-tout-tsd+tadj;
  $('bal').textContent=(bal<0?'−':'')+fmt(bal);$('bal').classList.toggle('neg',bal<0);
  $('tin').textContent='+'+fmt(tin);$('tout').textContent='−'+fmt(tout);$('tsd').textContent=(tsd<0?'+':'−')+fmt(tsd);
  const base=Math.max(tin,tout+Math.max(tsd,0),1);
  $('aout').style.width=tout/base*100+'%';$('asd').style.width=Math.max(tsd,0)/base*100+'%';
  $('legend').innerHTML=tin>0
    ?'<span style="--c:var(--out)">จ่าย '+Math.round(tout/tin*100)+'%</span><span style="--c:var(--sd)">ออม+หนี้ '+Math.round(Math.max(tsd,0)/tin*100)+'%</span><span style="--c:var(--con)">เหลือ '+Math.max(0,Math.round(bal/tin*100))+'% ของรายรับ</span>'
    :'<span style="--c:var(--con)">ใส่รายรับของเดือนนี้ แล้วจะเห็นว่าเงินไปไหนบ้าง</span>';
  // day strip
  const n=new Date(y,m,0).getDate(),days=Array(n).fill(0);
  for(const e of ms)if(e.type==='out')days[+e.date.slice(8)-1]+=e.amount;
  const mx=Math.max(...days,1),td=today();
  $('strip').style.gridTemplateColumns=$('ticks').style.gridTemplateColumns='repeat('+n+',minmax(0,1fr))';
  $('strip').innerHTML=days.map((v,i)=>{const ds=S.ym+'-'+p2(i+1);
    return '<button class="d'+(v?' has':'')+(ds===td?' today':'')+(ds===S.day?' sel':'')+'" data-day="'+ds+'" aria-label="วันที่ '+(i+1)+' จ่าย '+fmt(v)+'"><i style="height:'+(v?Math.max(6,v/mx*100):3)+'%"></i></button>'}).join('');
  $('ticks').innerHTML=days.map((v,i)=>'<span>'+([0,6,13,20,27].includes(i)?i+1:'')+'</span>').join('');
  renderPots();
  // categories
  document.querySelectorAll('[data-ct]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.ct===S.ct));
  const cm={};for(const e of ms)if(e.type===S.ct)cm[e.cat]=(cm[e.cat]||0)+e.amount;
  const tot=S.ct==='in'?tin:tout,cs=Object.entries(cm).sort((a,b)=>b[1]-a[1]);
  $('cats').innerHTML=cs.length?cs.map(([c,v])=>'<div class="cr '+S.ct[0]+'"><span>'+esc(c)+'<small>'+Math.round(v/tot*100)+'%</small></span><span class="num">'+fmt(v)+'</span><div class="bar"><i style="width:'+(v/tot*100)+'%"></i></div></div>').join(''):'<div class="empty">ยังไม่มี'+(S.ct==='in'?'รายรับ':'รายจ่าย')+'ในเดือนนี้</div>';
  // list
  $('dayfilter').innerHTML=S.day?'<button class="chipx" id="clearday">'+esc(dayLabel(S.day))+' ✕</button>':'';
  const q=S.q.trim().toLowerCase();
  const ls=ms.filter(e=>(!S.day||e.date===S.day)&&(!q||(e.cat+' '+e.note).toLowerCase().includes(q))).sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:b.ts-a.ts);
  const multi=new Set(S.entries.map(e=>e.by).filter(Boolean)).size>1;
  let h='',cur='';
  const net={};for(const e of ls)net[e.date]=(net[e.date]||0)+cash(e);
  for(const e of ls){
    if(e.date!==cur){cur=e.date;h+='<div class="gh"><span>'+esc(dayLabel(cur))+'</span><span class="num">'+(net[cur]<0?'−':'+')+fmt(net[cur])+'</span></div>'}
    const who=multi&&S.names[e.by]?S.names[e.by]:'';
    const title=e.type==='adj'?'ปรับยอด · '+e.cat:e.type==='save'?(e.dir==='wd'?'ถอน · ':'ฝาก · ')+e.cat:e.type==='debt'?'จ่ายหนี้ · '+e.cat:e.cat;
    const sub=[e.note,who,e.slip?'มีสลิป':''].filter(Boolean).join(' · ');
    const c=e.type==='adj'?adjAmt(e):cash(e),sv=e.type!=='in'&&e.type!=='out';
    h+='<button class="row" data-id="'+esc(e.id)+'"><span class="ic'+(sv?' sv':'')+'">'+esc(sv?(e.type==='debt'?'ห':e.type==='adj'?'ป':'ก'):(e.cat.replace(/^[เแโใไ]/,'')||'?')[0])+'</span><span><b>'+esc(title)+'</b><small>'+esc(sub)+'</small></span><span class="amt num a-'+e.type+'">'+(c<0?'−':'+')+fmt(e.amount)+'</span></button>';
  }
  $('list').innerHTML=h||'<div class="empty">'+(ms.length?'ไม่พบรายการที่ค้นหา':'ยังไม่มีรายการในเดือนนี้<br>แตะ “+ เพิ่มรายการ” หรือ “สแกนสลิป” เพื่อเริ่มจด')+'</div>';
  renderBackup();
}

function potBal(k,skip){let b=k==='normal'?S.set.ns:S.set.es;for(const e of S.entries){if(e.id===skip)continue;if(e.type==='save'&&e.pot===k)b+=e.dir==='wd'?-e.amount:e.amount;if(e.type==='adj'&&e.pot===k)b+=adjAmt(e)}return b}
function debtInfo(skip){let paid=0,adj=0;for(const e of S.entries){if(e.id===skip)continue;if(e.type==='debt')paid+=e.amount;if(e.type==='adj'&&e.pot==='debt')adj+=adjAmt(e)}const base=Math.max(0,S.set.ds+adj);return {paid,base,rem:Math.max(0,base-paid)}}
function cashBal(ym,skip){let b=0;for(const e of S.entries)if(e.id!==skip&&e.date.startsWith(ym))b+=cash(e);return b}
function curBal(pot,skip){return pot==='debt'?debtInfo(skip).rem:pot==='cash'?cashBal(S.ym,skip):potBal(pot,skip)}
function avgSpend(){
  const byM={};for(const e of S.entries)if(e.type==='out'){const k=e.date.slice(0,7);byM[k]=(byM[k]||0)+e.amount}
  const ks=Object.keys(byM).sort().slice(-3);return ks.length?ks.reduce((a,k)=>a+byM[k],0)/ks.length:0;
}
function renderPots(){
  const S2=S.set,cm=S.ym;
  const card=(k)=>{
    const b=potBal(k),g=k==='normal'?S2.ng:S2.eg;
    let mo=0;for(const e of S.entries)if(e.pot===k&&e.date.startsWith(cm)&&(e.type==='save'||e.type==='adj'))mo+=e.type==='adj'?adjAmt(e):e.dir==='wd'?-e.amount:e.amount;
    let h='<div class="pot"><b>'+POT[k]+'</b><div class="pv num">'+(b<0?'−':'')+fmt(b)+'</div><div class="pm">เดือนนี้ '+(mo<0?'−':'+')+fmt(mo)+'</div>';
    if(g>0)h+='<div class="pbar"><i style="width:'+Math.min(100,Math.max(0,b/g*100))+'%"></i></div><div class="pm">เป้า '+fmt(g)+' · '+Math.floor(Math.max(0,b)/g*100)+'%</div>';
    if(k==='emergency'){const a=avgSpend();if(a>0)h+='<div class="pm">พอใช้จ่ายได้ ~'+(Math.max(0,b)/a).toFixed(1)+' เดือน</div>'}
    if(S.canWrite)h+='<div class="pbs"><button class="pb" data-quick="save:'+k+'">ฝาก/ถอน</button><button class="pb" data-adj="'+k+'">ปรับยอด</button></div>';
    return h+'</div>';
  };
  let paidM=0;for(const e of S.entries)if(e.type==='debt'&&e.date.startsWith(cm))paidM+=e.amount;
  const {paid,base,rem}=debtInfo(),pct=base>0?Math.min(100,paid/base*100):0;
  let st;
  if(rem<=0)st='<span class="tag ok">ปิดหนี้แล้ว</span>';
  else if(S2.dm>0&&paidM>=S2.dm)st='<span class="tag ok">เดือนนี้จ่ายแล้ว ✓</span>';
  else if(paidM>0)st='<span class="tag">เดือนนี้จ่ายแล้ว '+fmt(paidM)+(S2.dm?' / '+fmt(S2.dm):'')+'</span>';
  else st='<span class="tag">เดือนนี้ยังไม่ได้จ่าย</span>';
  let d='<div class="pot debt"><div class="dg"><b>หนี้ กยศ. คงเหลือ</b>'+st+'<div class="pv num">'+fmt(rem)+'</div><div class="pm num" style="text-align:right">จาก '+fmt(base)+'</div></div>'
   +'<div class="pbar"><i style="width:'+pct+'%"></i></div>'
   +'<div class="pm">จ่ายไปแล้ว '+fmt(paid)+' ('+pct.toFixed(1)+'%)'+(S2.dm>0&&rem>0?' · งวดละ '+fmt(S2.dm)+' · อีกประมาณ '+Math.ceil(rem/S2.dm)+' งวด':'')+'</div>';
  if(!S2.dm&&S.canWrite)d+='<div class="pm">ยังไม่ได้ใส่ยอดผ่อนต่อเดือน · <button class="lnk" data-openset style="padding:0">ใส่ตอนนี้</button></div>';
  if(S.canWrite)d+='<div class="pm"><button class="lnk" data-adj="debt" style="padding:4px 0">ปรับยอดหนี้</button></div>';
  if(S.canWrite&&rem>0)d+='<button class="pb" data-quick="debt">บันทึกจ่ายงวดนี้'+(S2.dm?' '+fmt(S2.dm):'')+'</button>';
  $('pots').innerHTML=card('normal')+card('emergency')+d+'</div>';
}
function dayLabel(ds){
  const d=new Date(ds+'T00:00:00'),t=new Date();t.setHours(0,0,0,0);
  const diff=Math.round((t-d)/864e5);
  const base=TD[d.getDay()]+' '+d.getDate()+' '+TMS[d.getMonth()];
  return diff===0?'วันนี้ · '+base:diff===1?'เมื่อวาน · '+base:base;
}
// ---------- storage (this device only) ----------
function persist(){
  try{localStorage.setItem(LK,JSON.stringify(S.entries))}
  catch(e){toast('พื้นที่ในเครื่องเต็ม บันทึกไม่ได้ ลองสำรองข้อมูลแล้วลบรายการเก่า')}
}
function put(e){
  e=clean(e);
  const i=S.entries.findIndex(x=>x.id===e.id);
  if(i>=0)S.entries[i]=e;else S.entries.push(e);
  persist();render();
}
function remove(id){
  const e=S.entries.find(x=>x.id===id);if(!e)return;
  S.entries=S.entries.filter(x=>x.id!==id);persist();render();
  toast('ลบรายการแล้ว','เลิกทำ',()=>put(e));
}
function saveSettings(s){S.set=cleanSet(s);lwrite(SK,S.set);render()}

// ---------- slip images in IndexedDB ----------
let dbp=null;
function idb(){
  if(!dbp)dbp=new Promise((res,rej)=>{try{const r=indexedDB.open('khawbam',1);r.onupgradeneeded=()=>r.result.createObjectStore('slips');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}});
  return dbp;
}
async function idbDo(mode,fn){const d=await idb();return new Promise((res,rej)=>{const t=d.transaction('slips',mode);const st=t.objectStore('slips');let out;const r=fn(st);if(r)r.onsuccess=()=>{out=r.result};t.oncomplete=()=>res(out);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)})}
const slipPut=(id,blob)=>idbDo('readwrite',st=>st.put(blob,id));
const slipGet=id=>idbDo('readonly',st=>st.get(id));
const slipKeys=()=>idbDo('readonly',st=>st.getAllKeys());
const slipDel=id=>idbDo('readwrite',st=>st.delete(id));
const urlCache={};
async function slipURL(id){if(urlCache[id])return urlCache[id];const b=await slipGet(id).catch(()=>null);if(!b)return '';return urlCache[id]=URL.createObjectURL(b)}

// ---------- toast & viewer ----------
let tt=null;
function toast(msg,act,fn){
  $('tmsg').textContent=msg;const b=$('tact');
  b.hidden=!act;if(act){b.textContent=act;b.onclick=()=>{fn();$('toast').hidden=true}}
  $('toast').hidden=false;clearTimeout(tt);tt=setTimeout(()=>$('toast').hidden=true,5000);
}
function view(src){$('vimg').src=src;$('viewer').hidden=false}
$('viewer').addEventListener('click',()=>{$('viewer').hidden=true;$('vimg').removeAttribute('src')});

// ---------- entry form ----------
function openForm(e,preset){
  const d=S.day||(S.ym===today().slice(0,7)?today():S.ym+'-01');
  S.f=e?{...e}:Object.assign({id:'',type:'out',amount:'',cat:'',pot:'normal',dir:'dep',date:d,note:'',slip:'',ref:''},preset||{});
  S.f.slipMsg='';S.f.busy=false;
  $('ftitle').textContent=e?'แก้ไขรายการ':'เพิ่มรายการ';
  $('famt').value=S.f.amount?String(S.f.amount):'';$('fdate').value=S.f.date;$('fnote').value=S.f.note;$('ferr').textContent='';
  $('fdel').hidden=!e;$('fdel').classList.remove('armed');$('fdel').textContent='ลบ';
  paintForm();paintSlip();$('sheet').hidden=false;$('form').scrollTop=0;
}
function paintForm(){
  const f=S.f;
  document.querySelectorAll('#ftype button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===f.type));
  $('fdirwrap').hidden=f.type!=='save';
  document.querySelectorAll('#fdir button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.d===f.dir));
  let list;
  if(f.type==='save'){list=[POT.normal,POT.emergency];f.cat=POT[f.pot];$('fcatl').textContent='เก็บเข้ากระเป๋าไหน'}
  else if(f.type==='debt'){list=[DEBT];f.cat=DEBT;$('fcatl').textContent='หนี้'}
  else{list=CATS[f.type].slice();if(f.cat&&!list.includes(f.cat)&&!Object.values(POT).includes(f.cat)&&f.cat!==DEBT)list.unshift(f.cat);if(!list.includes(f.cat))f.cat=list[0];$('fcatl').textContent='หมวด'}
  $('fcats').innerHTML=list.map(c=>'<button type="button" data-c="'+esc(c)+'" aria-pressed="'+(c===f.cat)+'">'+esc(c)+'</button>').join('');
}
function paintSlip(){
  const f=S.f,box=$('fslip');box.hidden=false;
  if(!f.slip){box.innerHTML='<div class="st">มีสลิปไหม?<small>แนบรูปสลิปเก็บไว้กับรายการนี้ ดูย้อนหลังได้</small></div><label class="btn" for="slipfile">แนบสลิป</label>';return}
  box.innerHTML='<img id="fthumb" alt="สลิป"><div class="st">'+(f.busy?'กำลังเก็บรูป…':'สลิปที่แนบไว้')+'<small>'+(f.slipMsg?esc(f.slipMsg):'แตะรูปเพื่อดูเต็ม')+'</small></div>'+(f.busy?'':'<button type="button" class="btn" id="fslipx">เอาออก</button>');
  const id=f.slip;slipURL(id).then(u=>{const im=$('fthumb');if(im&&S.f===f&&f.slip===id){if(u)im.src=u;else{im.replaceWith(Object.assign(document.createElement('div'),{className:'st',textContent:'ไม่พบรูปในเครื่องนี้'}))}}});
}
function closeForm(){$('sheet').hidden=true;S.f=null}

$('form').addEventListener('submit',ev=>{
  ev.preventDefault();
  const a=num($('famt').value);
  if(!(a>0)){$('ferr').textContent='ใส่จำนวนเงินที่มากกว่า 0';$('famt').focus();return}
  if(S.f.busy){$('ferr').textContent='รอสักครู่ กำลังเก็บรูปสลิป';return}
  const {busy,slipMsg,...rest}=S.f;const e={...rest,amount:a,date:$('fdate').value||today(),note:$('fnote').value.trim()};
  const isEdit=!!e.id;
  if(!e.id){e.id=newId();e.ts=Date.now();e.by=S.me}
  put(e);
  if(e.date.slice(0,7)!==S.ym){S.ym=e.date.slice(0,7);S.day=null;render()}
  closeForm();toast(isEdit?'แก้ไขแล้ว':'บันทึกแล้ว');
});
$('ftype').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;S.f.type=b.dataset.t;S.f.cat='';paintForm()});
$('fdir').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;S.f.dir=b.dataset.d;paintForm()});
$('fcats').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;
  if(S.f.type==='save')S.f.pot=b.dataset.c===POT.emergency?'emergency':'normal';else S.f.cat=b.dataset.c;paintForm()});
$('fslip').addEventListener('click',ev=>{
  if(ev.target.id==='fthumb')view(ev.target.src);
  if(ev.target.id==='fslipx'){S.f.slip='';S.f.slipMsg='';paintSlip()}
});
let armT=null;
$('fdel').addEventListener('click',()=>{
  const b=$('fdel');
  if(!b.classList.contains('armed')){b.classList.add('armed');b.textContent='แตะอีกครั้งเพื่อลบ';clearTimeout(armT);armT=setTimeout(()=>{b.classList.remove('armed');b.textContent='ลบ'},3000);return}
  const id=S.f.id;closeForm();remove(id);
});
$('close').addEventListener('click',closeForm);
$('sheet').addEventListener('click',ev=>{if(ev.target===$('sheet'))closeForm()});

// ---------- slip: attach ----------
async function shrink(file){
  try{
    const bm=await createImageBitmap(file),sc=Math.min(1,1600/Math.max(bm.width,bm.height));
    const c=document.createElement('canvas');c.width=Math.round(bm.width*sc);c.height=Math.round(bm.height*sc);
    c.getContext('2d').drawImage(bm,0,0,c.width,c.height);
    const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.82));return b||file;
  }catch(e){return file}
}
async function handleSlip(file){
  if(!file)return;
  if(!S.f)openForm(null);
  const f=S.f,id=newId();
  f.slip=id;f.busy=true;f.slipMsg='';urlCache[id]=URL.createObjectURL(file);paintSlip();
  const img=await shrink(file);
  try{await slipPut(id,img);f.slipMsg=''}catch(e){f.slip='';f.slipMsg='';toast('เก็บรูปสลิปในเครื่องไม่ได้')}
  f.busy=false;if(S.f===f)paintSlip();
}
$('slipfile').addEventListener('change',ev=>{const file=ev.target.files&&ev.target.files[0];ev.target.value='';if(file)handleSlip(file)});

// ---------- older cached page: add the new markup if missing ----------
if(!$('adjsheet')){
  const st=document.createElement('style');st.textContent=".pbs{margin-top:auto;padding-top:6px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.pbs .pb{margin:0;font-size:13px;padding:0 4px}\n.balrow{display:flex;align-items:center;gap:10px}.balrow .lnk{font-size:13px;padding:4px 0}\n.amt.a-adj{color:var(--mute)}";document.head.append(st);
  document.body.insertAdjacentHTML('beforeend',"<div class=\"sheet\" id=\"adjsheet\" hidden>\n  <form class=\"panel\" id=\"adjform\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"adjtitle\" novalidate>\n    <div class=\"ph\"><h3 id=\"adjtitle\">\u0e1b\u0e23\u0e31\u0e1a\u0e22\u0e2d\u0e14</h3><button type=\"button\" class=\"ib\" id=\"adjclose\" aria-label=\"\u0e1b\u0e34\u0e14\">\u2715</button></div>\n    <p class=\"hint\" id=\"adjinfo\"></p>\n    <div class=\"seg\" role=\"group\" aria-label=\"\u0e27\u0e34\u0e18\u0e35\u0e1b\u0e23\u0e31\u0e1a\" id=\"adjmode\" style=\"margin-top:12px\"><button type=\"button\" data-m=\"set\">\u0e15\u0e31\u0e49\u0e07\u0e22\u0e2d\u0e14\u0e43\u0e2b\u0e21\u0e48</button><button type=\"button\" data-m=\"up\">\u0e40\u0e1e\u0e34\u0e48\u0e21</button><button type=\"button\" data-m=\"down\">\u0e25\u0e14</button></div>\n    <span class=\"fl\" id=\"adjlbl\">\u0e22\u0e2d\u0e14\u0e17\u0e35\u0e48\u0e16\u0e39\u0e01\u0e15\u0e49\u0e2d\u0e07\u0e15\u0e2d\u0e19\u0e19\u0e35\u0e49</span>\n    <div class=\"amtin\" style=\"margin-top:0\"><span>\u0e3f</span><input id=\"adjamt\" inputmode=\"decimal\" autocomplete=\"off\" placeholder=\"0\" aria-labelledby=\"adjlbl\"></div>\n    <p class=\"hint num\" id=\"adjprev\" style=\"white-space:normal\"></p>\n    <div class=\"err\" id=\"adjerr\"></div>\n    <label class=\"fl\" for=\"adjdate\">\u0e27\u0e31\u0e19\u0e17\u0e35\u0e48</label>\n    <input class=\"in\" id=\"adjdate\" type=\"date\">\n    <label class=\"fl\" for=\"adjnote\">\u0e40\u0e2b\u0e15\u0e38\u0e1c\u0e25 (\u0e44\u0e21\u0e48\u0e43\u0e2a\u0e48\u0e01\u0e47\u0e44\u0e14\u0e49)</label>\n    <input class=\"in\" id=\"adjnote\" maxlength=\"200\" placeholder=\"\u0e40\u0e0a\u0e48\u0e19 \u0e14\u0e2d\u0e01\u0e40\u0e1a\u0e35\u0e49\u0e22\u0e40\u0e07\u0e34\u0e19\u0e1d\u0e32\u0e01, \u0e22\u0e2d\u0e14\u0e2b\u0e19\u0e35\u0e49\u0e08\u0e32\u0e01\u0e41\u0e2d\u0e1b \u0e01\u0e22\u0e28.\">\n    <div class=\"acts\"><button type=\"button\" class=\"del\" id=\"adjdel\" hidden>\u0e25\u0e1a</button><button type=\"submit\" class=\"save\">\u0e1a\u0e31\u0e19\u0e17\u0e36\u0e01\u0e01\u0e32\u0e23\u0e1b\u0e23\u0e31\u0e1a\u0e22\u0e2d\u0e14</button></div>\n  </form>\n</div>\n");
}
if(!$('baladj')){const l=$('bal')&&$('bal').previousElementSibling;if(l){l.classList.add('balrow');l.insertAdjacentHTML('beforeend',' <button class="lnk" id="baladj">ปรับยอด</button>')}}
// ---------- adjust any balance ----------
const A={pot:'',entry:null,mode:'set'};
function openAdj(pot,entry){
  A.pot=pot;A.entry=entry||null;A.mode=entry?(entry.dir==='down'?'down':'up'):'set';
  $('adjtitle').textContent='ปรับยอด'+ADJ_NAME[pot];
  $('adjinfo').textContent=pot==='cash'
    ?'ใช้เมื่อเงินในแอปไม่ตรงกับเงินจริง ยอดนี้จะเปลี่ยน "เงินคงเหลือใช้ได้" ของเดือน '+TM[+S.ym.slice(5)-1]
    :'ปรับได้ทุกเมื่อ ไม่กระทบเงินคงเหลือใช้ได้ และไม่นับเป็นรายรับ-รายจ่าย';
  $('adjamt').value=entry?String(entry.amount):'';
  $('adjdate').value=entry?entry.date:(S.ym===today().slice(0,7)?today():S.ym+'-01');
  $('adjnote').value=entry?entry.note:'';$('adjerr').textContent='';
  $('adjdel').hidden=!entry;$('adjdel').classList.remove('armed');$('adjdel').textContent='ลบ';
  paintAdj();$('adjsheet').hidden=false;$('adjform').scrollTop=0;
}
function adjDelta(){
  const v=num($('adjamt').value),cur=curBal(A.pot,A.entry&&A.entry.id);
  if(A.mode==='set')return {delta:Math.round((v-cur)*100)/100,cur,next:v,v};
  const d=A.mode==='down'?-v:v;return {delta:d,cur,next:Math.round((cur+d)*100)/100,v};
}
function paintAdj(){
  document.querySelectorAll('#adjmode button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===A.mode));
  $('adjlbl').textContent=A.mode==='set'?'ยอดที่ถูกต้องตอนนี้':A.mode==='up'?'เพิ่มเท่าไร':'ลดเท่าไร';
  const r=adjDelta(),has=$('adjamt').value.trim()!=='';
  $('adjprev').textContent='ตอนนี้ '+(r.cur<0?'−':'')+fmt(r.cur)+(has?' → ยอดใหม่ '+(r.next<0?'−':'')+fmt(r.next)+(r.delta?' ('+(r.delta<0?'−':'+')+fmt(r.delta)+')':' (ไม่เปลี่ยน)'):'');
}
$('adjmode').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;A.mode=b.dataset.m;paintAdj()});
$('adjamt').addEventListener('input',paintAdj);
$('adjform').addEventListener('submit',ev=>{
  ev.preventDefault();
  if($('adjamt').value.trim()===''){$('adjerr').textContent='ใส่จำนวนเงิน';return}
  const r=adjDelta();
  if(A.mode!=='set'&&!(r.v>0)){$('adjerr').textContent='ใส่จำนวนที่มากกว่า 0';return}
  if(!r.delta){$('adjsheet').hidden=true;toast('ยอดเท่าเดิม ไม่ได้ปรับ');return}
  const e={...(A.entry||{id:newId(),ts:Date.now()}),type:'adj',pot:A.pot,dir:r.delta<0?'down':'up',amount:Math.abs(r.delta),date:$('adjdate').value||today(),note:$('adjnote').value.trim()};
  put(e);$('adjsheet').hidden=true;toast('ปรับยอด'+ADJ_NAME[A.pot]+' เป็น '+(r.next<0?'−':'')+fmt(r.next)+' แล้ว');
});
let adjArm=null;
$('adjdel').addEventListener('click',()=>{
  const b=$('adjdel');
  if(!b.classList.contains('armed')){b.classList.add('armed');b.textContent='แตะอีกครั้งเพื่อลบ';clearTimeout(adjArm);adjArm=setTimeout(()=>{b.classList.remove('armed');b.textContent='ลบ'},3000);return}
  $('adjsheet').hidden=true;remove(A.entry.id);
});
$('adjclose').addEventListener('click',()=>$('adjsheet').hidden=true);
$('adjsheet').addEventListener('click',ev=>{if(ev.target===$('adjsheet'))$('adjsheet').hidden=true});
$('baladj').addEventListener('click',()=>openAdj('cash'));

// ---------- settings form ----------
const SF={ns:'s_ns',ng:'s_ng',es:'s_es',eg:'s_eg',ds:'s_ds',dm:'s_dm'};
function openSet(){
  for(const k in SF)$(SF[k]).value=S.set[k]?String(S.set[k]):'';
  const a=avgSpend();$('s_hint').textContent=a>0?'รายจ่ายเฉลี่ยของคุณ ~'+fmt(a)+'/เดือน เงินฉุกเฉินที่แนะนำทั่วไปคือ 3–6 เท่า ≈ '+fmt(a*3)+'–'+fmt(a*6):'เงินฉุกเฉินที่แนะนำทั่วไปคือรายจ่าย 3–6 เดือน';
  $('setsheet').hidden=false;
}
$('setform').addEventListener('submit',ev=>{ev.preventDefault();const s={};for(const k in SF)s[k]=num($(SF[k]).value);saveSettings(s);$('setsheet').hidden=true;toast('บันทึกการตั้งค่าแล้ว')});
$('sclose').addEventListener('click',()=>$('setsheet').hidden=true);
$('setsheet').addEventListener('click',ev=>{if(ev.target===$('setsheet'))$('setsheet').hidden=true});
$('openset').addEventListener('click',openSet);
document.addEventListener('keydown',ev=>{if(ev.key!=='Escape')return;if(!$('viewer').hidden)$('viewer').click();else if(!$('adjsheet').hidden)$('adjsheet').hidden=true;else if(!$('setsheet').hidden)$('setsheet').hidden=true;else if(!$('sheet').hidden)closeForm()});

// ---------- page events ----------
$('fab').addEventListener('click',()=>openForm(null));
$('pots').addEventListener('click',ev=>{
  if(ev.target.closest('[data-openset]'))return openSet();
  const a=ev.target.closest('[data-adj]');if(a)return openAdj(a.dataset.adj);
  const b=ev.target.closest('[data-quick]');if(!b)return;
  const [t,k]=b.dataset.quick.split(':');
  if(t==='save')openForm(null,{type:'save',pot:k,dir:'dep'});
  else openForm(null,{type:'debt',amount:S.set.dm||''});
});
$('prev').addEventListener('click',()=>{const[y,m]=S.ym.split('-').map(Number);const d=new Date(y,m-2,1);S.ym=d.getFullYear()+'-'+p2(d.getMonth()+1);S.day=null;render()});
$('next').addEventListener('click',()=>{const[y,m]=S.ym.split('-').map(Number);const d=new Date(y,m,1);S.ym=d.getFullYear()+'-'+p2(d.getMonth()+1);S.day=null;render()});
$('strip').addEventListener('click',ev=>{const b=ev.target.closest('[data-day]');if(!b)return;S.day=S.day===b.dataset.day?null:b.dataset.day;render()});
$('dayfilter').addEventListener('click',ev=>{if(ev.target.closest('#clearday')){S.day=null;render()}});
document.querySelectorAll('[data-ct]').forEach(b=>b.addEventListener('click',()=>{S.ct=b.dataset.ct;render()}));
$('q').addEventListener('input',ev=>{S.q=ev.target.value;render()});
$('list').addEventListener('click',ev=>{const r=ev.target.closest('.row');if(!r||!S.canWrite)return;const e=S.entries.find(x=>x.id===r.dataset.id);if(e)(e.type==='adj'?openAdj(e.pot,e):openForm(e))});
$('csv').addEventListener('click',async()=>{
  const ms=S.entries.filter(e=>e.date.startsWith(S.ym)).sort((a,b)=>a.date<b.date?-1:1);
  const q=v=>'"'+String(v).replace(/"/g,'""')+'"';
  const TL={in:'รายรับ',out:'รายจ่าย',save:'เงินเก็บ',debt:'จ่ายหนี้',adj:'ปรับยอด'};
  const txt=['วันที่,ประเภท,หมวด,ฝาก/ถอน,จำนวนเงิน,โน้ต,เลขอ้างอิงสลิป'].concat(ms.map(e=>[e.date,TL[e.type],q(e.cat),e.type==='save'?(e.dir==='wd'?'ถอน':'ฝาก'):e.type==='adj'?(e.dir==='down'?'ลด':'เพิ่ม'):'',e.amount,q(e.note),q(e.ref)].join(','))).join('\n');
  try{await navigator.clipboard.writeText(txt);toast('คัดลอก '+ms.length+' รายการแล้ว วางใน Excel/Sheets ได้เลย')}catch(e){toast('คัดลอกไม่ได้ในหน้านี้')}
});

// ---------- backup / restore ----------
const BK='ledger.lastBackup';
function renderBackup(){
  const t=lread(BK,0);
  $('bkinfo').textContent=(t?'สำรองล่าสุด '+dayLabel(iso(new Date(t)))+' · ':'ยังไม่เคยสำรอง · ')+'ข้อมูลทั้งหมดอยู่ในเครื่องนี้เท่านั้น ถ้าลบแอปหรือเปลี่ยนเครื่องโดยไม่สำรองไว้ ข้อมูลจะหาย';
}
const toDataURL=b=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(b)});
$('backup').addEventListener('click',async()=>{
  const btn=$('backup');btn.disabled=true;btn.textContent='กำลังเตรียมไฟล์…';
  try{
    const slips={};
    for(const e of S.entries)if(e.slip&&!slips[e.slip]){const b=await slipGet(e.slip).catch(()=>null);if(b)slips[e.slip]=await toDataURL(b)}
    const data={app:'khawbam',version:2,exported:new Date().toISOString(),entries:S.entries,settings:S.set,slips};
    const name='khawbam-backup-'+today()+'.json';
    const file=new File([JSON.stringify(data)],name,{type:'application/json'});
    let done=false;
    if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:name});done=true}catch(e){if(e&&e.name==='AbortError'){btn.disabled=false;btn.textContent='สำรองข้อมูล (ไฟล์)';return}}}
    if(!done){const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
    lwrite(BK,Date.now());renderBackup();toast('สำรองข้อมูลแล้ว เก็บไฟล์ไว้ใน Files/iCloud/Drive');
  }catch(e){toast('สำรองไม่สำเร็จ ลองอีกครั้ง')}
  btn.disabled=false;btn.textContent='สำรองข้อมูล (ไฟล์)';
});
$('restorefile').addEventListener('change',async ev=>{
  const file=ev.target.files&&ev.target.files[0];ev.target.value='';if(!file)return;
  try{
    const d=JSON.parse(await file.text());
    if(!d||d.app!=='khawbam'||!Array.isArray(d.entries))throw 0;
    let n=0;
    for(const [id,u] of Object.entries(d.slips||{})){if(/^data:image\//.test(u)){try{await slipPut(id,await (await fetch(u)).blob())}catch(e){}}}
    const map=new Map(S.entries.map(e=>[e.id,e]));
    for(const r of d.entries){const e=clean(r);if(!map.has(e.id))n++;map.set(e.id,e)}
    S.entries=[...map.values()];persist();
    if(d.settings)saveSettings(d.settings);
    render();toast('กู้คืนแล้ว เพิ่ม '+n+' รายการใหม่');
  }catch(e){toast('ไฟล์นี้ไม่ใช่ไฟล์สำรองของแอปนี้')}
});

// ---------- install (PWA) ----------
const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
function renderInstall(){
  const box=$('install');
  if(standalone){box.hidden=true;return}
  if(deferredInstall){box.hidden=false;box.innerHTML='<b>ติดตั้งเป็นแอปบนมือถือ</b><p class="hint">เปิดได้จากหน้าจอโฮม ใช้งานได้แม้ไม่มีเน็ต</p><button class="ibtn" id="doinstall">ติดตั้งแอป</button>';return}
  if(isIOS){box.hidden=false;box.innerHTML='<b>ติดตั้งบน iPhone</b><ol class="steps"><li>เปิดหน้านี้ใน <b>Safari</b></li><li>แตะปุ่ม <b>แชร์</b> (สี่เหลี่ยมมีลูกศรชี้ขึ้น)</li><li>เลือก <b>เพิ่มไปยังหน้าจอโฮม</b> แล้วแตะ <b>เพิ่ม</b></li></ol><p class="hint">ควรติดตั้งก่อนเริ่มจด เพราะข้อมูลในแอปที่ติดตั้งกับใน Safari แยกกัน</p>';return}
  box.hidden=false;box.innerHTML='<b>ติดตั้งเป็นแอป</b><p class="hint">Android (Chrome): แตะเมนู ⋮ แล้วเลือก "ติดตั้งแอป" หรือ "เพิ่มลงในหน้าจอหลัก"</p>';
}
addEventListener('beforeinstallprompt',ev=>{ev.preventDefault();deferredInstall=ev;renderInstall()});
addEventListener('appinstalled',()=>{deferredInstall=null;$('install').hidden=true;toast('ติดตั้งแล้ว เปิดจากหน้าจอโฮมได้เลย')});
$('install').addEventListener('click',async ev=>{if(ev.target.id!=='doinstall'||!deferredInstall)return;deferredInstall.prompt();try{await deferredInstall.userChoice}catch(e){}deferredInstall=null;renderInstall()});
renderInstall();

// ---------- bottom sheets: fit the visible screen and scroll on iPhone ----------
(()=>{
  const st=document.createElement('style');
  st.textContent=".sheet{inset:auto!important;left:0!important;right:0!important;top:var(--vvt,0px)!important;height:var(--vvh,100vh)!important}"
   +".panel{max-height:calc(var(--vvh,100vh) - max(12px,env(safe-area-inset-top)))!important;overflow-y:auto!important;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y}"
   +".viewer{inset:auto!important;left:0!important;right:0!important;top:var(--vvt,0px)!important;height:var(--vvh,100vh)!important;overflow:auto;overscroll-behavior:contain}";
  document.head.append(st);
  const root=document.documentElement.style;
  const sync=()=>{const v=window.visualViewport;root.setProperty('--vvh',(v?v.height:innerHeight)+'px');root.setProperty('--vvt',(v?v.offsetTop:0)+'px')};
  sync();addEventListener('resize',sync);addEventListener('orientationchange',sync);
  if(window.visualViewport){visualViewport.addEventListener('resize',sync);visualViewport.addEventListener('scroll',sync)}
  // lock the page behind an open sheet so touches scroll the sheet, not the page
  const b=document.body;let lockedY=null;
  const update=()=>{
    const open=[...document.querySelectorAll('.sheet,.viewer')].some(x=>!x.hidden);
    if(open&&lockedY===null){lockedY=scrollY;Object.assign(b.style,{position:'fixed',top:-lockedY+'px',left:'0',right:'0',width:'100%'})}
    else if(!open&&lockedY!==null){const y=lockedY;lockedY=null;Object.assign(b.style,{position:'',top:'',left:'',right:'',width:''});scrollTo(0,y)}
  };
  new MutationObserver(update).observe(b,{subtree:true,attributes:true,attributeFilter:['hidden'],childList:true});
  // keep the field being typed in visible above the keyboard
  document.addEventListener('focusin',ev=>{const t=ev.target;if(t.closest&&t.closest('.panel')&&/INPUT|TEXTAREA|SELECT/.test(t.tagName))setTimeout(()=>{try{t.scrollIntoView({block:'center',behavior:'smooth'})}catch(e){}},350)});
})();

// ---------- start ----------
render();
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
// tidy slip images that no entry uses (from forms closed without saving)
setTimeout(async()=>{try{const used=new Set(S.entries.map(e=>e.slip).filter(Boolean));for(const k of await slipKeys())if(!used.has(k)&&!(S.f&&S.f.slip===k))await slipDel(k)}catch(e){}},4000);
}
