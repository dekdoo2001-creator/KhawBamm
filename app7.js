{
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const p2=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());
const TM=['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
const TMS=['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
const TD=['อา.','จ.','อ.','พ.','พฤ.','ศ.','ส.'];
const CATS={out:['อาหาร','สกินแคร์/ของใช้ส่วนตัว','ของใช้ในบ้าน','ค่าใช้จ่ายทั่วไป','ค่ารถ','สุขภาพ','บันเทิง/สังคม','ซ่อมบำรุง/ไม่คาดคิด','ท่องเที่ยว/ของขวัญ','อื่นๆ'],in:['เงินเดือน','โบนัส','รายได้เสริม','ดอกเบี้ย/ปันผล','อื่นๆ']};
const FIXED=['ค่ารถ'];
const CH=['โอนบัญชี','เงินสด','บัตรเครดิต','พร้อมเพย์/QR'];
const POT={normal:'เงินเก็บปกติ',emergency:'เงินเก็บฉุกเฉิน',stock:'พอร์ตหุ้น'};
const POTK=['normal','emergency','stock'];
const POT_OPEN={normal:'ns',emergency:'es',stock:'ss'},POT_GOAL={normal:'ng',emergency:'eg',stock:'sg'},POT_PLAN={normal:'np',emergency:'ep',stock:'sp'};
const DEF_BUD={};
// numbers that an earlier version pre-filled from the sample Excel file; cleared on load
const SAMPLE_BUD={'อาหาร':4000,'สกินแคร์/ของใช้ส่วนตัว':1000,'ของใช้ในบ้าน':1000,'ค่าใช้จ่ายทั่วไป':500,'ค่ารถ':5000};
// amount box accepts sums like 120+45 or 3*60
function calcAmt(raw){
  let s=String(raw==null?'':raw).replace(/[,\s฿]/g,'').replace(/[×xX]/g,'*').replace(/÷/g,'/');
  if(!s)return null;if(!/^[0-9+\-*/().]+$/.test(s))return NaN;
  let i=0;
  const numb=()=>{const st=i;while(i<s.length&&/[0-9.]/.test(s[i]))i++;if(st===i)throw 0;const v=Number(s.slice(st,i));if(isNaN(v))throw 0;return v};
  const factor=()=>{if(s[i]==='-'){i++;return -factor()}if(s[i]==='+'){i++;return factor()}if(s[i]==='('){i++;const v=expr();if(s[i]!==')')throw 0;i++;return v}return numb()};
  const term=()=>{let v=factor();while(s[i]==='*'||s[i]==='/'){const o=s[i++];const r=factor();v=o==='*'?v*r:v/r}return v};
  const expr=()=>{let v=term();while(s[i]==='+'||s[i]==='-'){const o=s[i++];const r=term();v=o==='+'?v+r:v-r}return v};
  try{const v=expr();if(i!==s.length||!isFinite(v))return NaN;return Math.round(v*100)/100}catch(e){return NaN}
}
const DEBT='กยศ.';
const fmt=n=>'฿'+Math.abs(n).toLocaleString('th-TH',{maximumFractionDigits:2});
const num=v=>{const n=parseFloat(String(v??'').replace(/[,\s฿]/g,''));return isFinite(n)&&n>=0?Math.round(n*100)/100:0};
const today=()=>iso(new Date());
const okDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&iso(new Date(d+'T00:00:00'))===d;
const r2=v=>Math.round(v*100)/100;
const isObj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const LK='ledger.entries.v1',SK='ledger.settings.v1';
const lread=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k)||'null');return v??d}catch(e){return d}};
const lwrite=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const newId=()=>(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2));
const clean=e=>{
  const type=['in','out','save','debt','adj'].includes(e.type)?e.type:'out';
  const pot=type==='adj'?(ADJ_POTS.includes(e.pot)?e.pot:'cash'):POTK.includes(e.pot)?e.pot:'normal';
  return {id:String(e.id||newId()),type,amount:num(e.amount),
    cat:type==='adj'?ADJ_NAME[pot]:type==='save'?POT[pot]:type==='debt'?DEBT:String(e.cat||'อื่นๆ').slice(0,40),
    pot:type==='save'||type==='adj'?pot:'',dir:type==='adj'?(e.dir==='down'?'down':'up'):type==='save'&&e.dir==='wd'?'wd':'dep',
    note:String(e.note||'').slice(0,200),date:okDate(e.date)?e.date:today(),
    by:String(e.by||''),ts:Number(e.ts)||0,
    slip:/^[A-Za-z0-9_-]{6,80}$/.test(e.slip||'')?e.slip:'',ref:String(e.ref||'').slice(0,60),
    ch:type!=='adj'&&CH.includes(e.ch)?e.ch:''};
};
const ADJ_POTS=['cash','normal','emergency','stock','debt'];
const ADJ_NAME={cash:'เงินคงเหลือใช้ได้',normal:'เงินเก็บปกติ',emergency:'เงินเก็บฉุกเฉิน',stock:'พอร์ตหุ้น',debt:'หนี้ กยศ.'};
const adjAmt=e=>e.dir==='down'?-e.amount:e.amount;
const DEF={ns:0,ng:0,es:0,eg:0,ss:0,sg:0,np:0,ep:0,sp:0,ds:250000,dm:0,op:0};
const cleanSet=s=>{
  const o={};for(const k in DEF)o[k]=s&&s[k]!=null?num(s[k]):DEF[k];
  const b=s&&s.bud&&typeof s.bud==='object'?s.bud:DEF_BUD;o.bud={};let n=0;
  for(const k in b){if(n++>60)break;const v=num(b[k]);if(v>0)o.bud[String(k).slice(0,40)]=v}
  if(!(s&&s.v>=4)){
    const same=Object.keys(SAMPLE_BUD).length===Object.keys(o.bud).length&&Object.keys(SAMPLE_BUD).every(k=>o.bud[k]===SAMPLE_BUD[k]);
    if(same)o.bud={};
    if(o.sp===1100)o.sp=0;
    if(o.dm===7315)o.dm=0;
  }
  const arr=x=>Array.isArray(x)?[...new Set(x.filter(v=>typeof v==='string').map(v=>v.trim().replace(/\s+/g,' ').slice(0,30)).filter(Boolean))].slice(0,40):[];
  o.cc={out:arr(s&&s.cc&&s.cc.out),in:arr(s&&s.cc&&s.cc.in)};
  o.hc={out:arr(s&&s.hc&&s.hc.out).filter(c=>CATS.out.includes(c)&&c!=='อื่นๆ'),in:arr(s&&s.hc&&s.hc.in).filter(c=>CATS.in.includes(c)&&c!=='อื่นๆ')};
  o.v=4;return o};
// the categories shown for a type: built-in ones not hidden, then the user's own, "อื่นๆ" last
function catList(t){
  const hc=S.set.hc[t]||[],cc=S.set.cc[t]||[],base=CATS[t].filter(c=>!hc.includes(c)&&c!=='อื่นๆ');
  return [...base,...cc.filter(c=>!base.includes(c)&&c!=='อื่นๆ'),'อื่นๆ'];
}
// how an entry changes spendable cash
const cash=e=>e.type==='in'?e.amount:e.type==='out'?-e.amount:e.type==='save'?(e.dir==='wd'?e.amount:-e.amount):e.type==='adj'?(e.pot==='cash'?adjAmt(e):0):-e.amount;

const ld=lread(LK,[]);
const S={entries:(Array.isArray(ld)?ld:[]).filter(isObj).map(clean),set:cleanSet(lread(SK,{})),ym:today().slice(0,7),day:null,q:'',ct:'out',
  mode:'local',canWrite:true,me:'',myName:'',names:{},f:null,sy:+today().slice(0,4),sv:'m'};
{const st=lread(SK,null);if(st&&st.v!==4)lwrite(SK,S.set)}
let deferredInstall=null;

function setStatus(html){$('status').innerHTML=html}

function render(){
  const [y,m]=S.ym.split('-').map(Number);
  $('mlabel').textContent=TM[m-1]+' '+(y+543);
  {let last=today().slice(0,7);for(const e of S.entries){const k=e.date.slice(0,7);if(k>last)last=k}$('next').disabled=S.ym>=last}
  const ms=S.entries.filter(e=>e.date.startsWith(S.ym));
  let tin=0,tout=0,tsd=0;
  let tadj=0;
  for(const e of ms){if(e.type==='in')tin+=e.amount;else if(e.type==='out')tout+=e.amount;else if(e.type==='adj')tadj+=cash(e);else tsd-=cash(e)}
  tin=r2(tin);tout=r2(tout);tsd=r2(tsd);const bal=r2(tin-tout-tsd+tadj);
  $('bal').textContent=(bal<0?'−':'')+fmt(bal);$('bal').classList.toggle('neg',bal<0);
  {const end=S.ym+'-31';let cum=S.set.op||0,before=0;for(const e of S.entries)if(e.date<=end){cum+=cash(e);if(e.date<S.ym+'-01')before+=cash(e)}
   before=r2(before+(S.set.op||0));cum=r2(cum);const show=before!==0;$('cumline').hidden=!show;
   if(show)$('cumline').innerHTML='เงินสดคงเหลือสะสม <b class="num">'+(cum<0?'−':'')+fmt(cum)+'</b> · ยกมาจากเดือนก่อน <span class="num">'+(before<0?'−':'')+fmt(before)+'</span>'}
  $('tin').textContent='+'+fmt(tin);$('tout').textContent='−'+fmt(tout);$('tsd').textContent=tsd?(tsd<0?'+':'−')+fmt(tsd):'฿0';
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
  if(S.ct==='out')renderBudget(cm,y,m);
  else $('cats').innerHTML=cs.length?cs.map(([c,v])=>'<div class="cr i"><span>'+esc(c)+'<small>'+Math.round(v/tot*100)+'%</small></span><span class="num">'+fmt(v)+'</span><div class="bar"><i style="width:'+(v/tot*100)+'%"></i></div></div>').join(''):'<div class="empty">ยังไม่มีรายรับในเดือนนี้</div>';
  // list
  $('dayfilter').innerHTML=S.day?'<button class="chipx" id="clearday">'+esc(dayLabel(S.day))+' ✕</button>':'';
  const q=S.q.trim().toLowerCase();
  const src=q?S.entries:ms;
  const ls=src.filter(e=>(q||!S.day||e.date===S.day)&&(!q||(e.cat+' '+e.note+' '+(e.ch||'')+' '+e.amount).toLowerCase().includes(q))).sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:b.ts-a.ts);
  $('qinfo').hidden=!q;
  if(q){let tot=0;for(const e of ls)if(e.type==='out')tot+=e.amount;$('qinfo').textContent='ค้นหาทุกเดือน · พบ '+ls.length+' รายการ'+(tot?' · รายจ่ายรวม '+fmt(r2(tot)):'')}
  const multi=new Set(S.entries.map(e=>e.by).filter(Boolean)).size>1;
  let h='',cur='';
  const net={};for(const e of ls)net[e.date]=(net[e.date]||0)+cash(e);
  for(const e of ls){
    if(e.date!==cur){cur=e.date;h+='<div class="gh"><span>'+esc(dayLabel(cur)+(q&&cur.slice(0,4)!==today().slice(0,4)?' '+(+cur.slice(0,4)+543):''))+'</span><span class="num">'+(r2(net[cur])<0?'−':'+')+fmt(r2(net[cur]))+'</span></div>'}
    const who=multi&&S.names[e.by]?S.names[e.by]:'';
    const title=e.type==='adj'?'ปรับยอด · '+e.cat:e.type==='save'?(e.dir==='wd'?'ถอน · ':'ฝาก · ')+e.cat:e.type==='debt'?'จ่ายหนี้ · '+e.cat:e.cat;
    const sub=[e.note,e.ch,who,e.slip?'มีสลิป':''].filter(Boolean).join(' · ');
    const c=e.type==='adj'?adjAmt(e):cash(e),sv=e.type!=='in'&&e.type!=='out';
    h+='<button class="row" data-id="'+esc(e.id)+'"><span class="ic'+(sv?' sv':'')+'">'+esc(sv?(e.type==='debt'?'ห':e.type==='adj'?'ป':'ก'):(e.cat.replace(/^[เแโใไ]/,'')||'?')[0])+'</span><span><b>'+esc(title)+'</b><small>'+esc(sub)+'</small></span><span class="amt num a-'+e.type+'">'+(c<0?'−':'+')+fmt(e.amount)+'</span></button>';
  }
  $('list').innerHTML=h||'<div class="empty">'+(ms.length?'ไม่พบรายการที่ค้นหา':'ยังไม่มีรายการในเดือนนี้<br>แตะ “+ เพิ่มรายการ” หรือ “สแกนสลิป” เพื่อเริ่มจด')+'</div>';
  renderSummary();
  renderBackup();
}

// ---------- monthly / yearly summary ----------
function monthAgg(){
  const M={};
  for(const e of S.entries){
    const k=e.date.slice(0,7),a=M[k]||(M[k]={in:0,out:0,save:0,debt:0,adj:0,left:0,cat:{},pot:{normal:0,emergency:0,stock:0}});
    if(e.type==='in')a.in+=e.amount;
    else if(e.type==='out'){a.out+=e.amount;a.cat[e.cat]=(a.cat[e.cat]||0)+e.amount}
    else if(e.type==='save'){const d=e.dir==='wd'?-e.amount:e.amount;a.save+=d;a.pot[e.pot]=(a.pot[e.pot]||0)+d}
    else if(e.type==='debt')a.debt+=e.amount;
    else if(e.type==='adj'&&e.pot==='cash')a.adj+=adjAmt(e);
    a.left+=cash(e);
  }
  return M;
}
const sg=v=>(v<0?'−':'')+fmt(v);
// one bar that shows where the money went: used / saved / debt / left
function flowBar(a){
  const inc=a.in,used=a.out,save=Math.max(0,a.save),debt=a.debt,left=Math.max(0,a.in-a.out-Math.max(0,a.save)-a.debt+a.adj);
  const base=Math.max(inc,used+save+debt,1),w=v=>(v/base*100).toFixed(2)+'%';
  return '<div class="flow" role="img" aria-label="ใช้ '+fmt(used)+' เก็บ '+fmt(save)+' หนี้ '+fmt(debt)+' เหลือ '+fmt(left)+'">'
    +(used?'<i class="fu" style="width:'+w(used)+'"></i>':'')+(save?'<i class="fs" style="width:'+w(save)+'"></i>':'')
    +(debt?'<i class="fd" style="width:'+w(debt)+'"></i>':'')+(left?'<i class="fl2" style="width:'+w(left)+'"></i>':'')+'</div>';
}
const FLOW_KEY='<div class="fkey"><span class="ku">ใช้</span><span class="ks">เก็บ</span><span class="kd">หนี้</span><span class="kl">เหลือ</span></div>';
function topCat(cat){let b=null;for(const c in cat)if(!b||cat[c]>cat[b])b=c;return b}
function renderSummary(){
  const M=monthAgg(),years=[...new Set(Object.keys(M).map(k=>+k.slice(0,4)))],cy=+today().slice(0,4),curYm=today().slice(0,7);
  const minY=Math.min(cy,...years),maxY=Math.max(cy,...years);
  if(S.sy<minY)S.sy=minY;if(S.sy>maxY)S.sy=maxY;
  const y=S.sy;
  $('ylabel').textContent='ปี '+(y+543);$('yprev').disabled=y<=minY;$('ynext').disabled=y>=maxY;
  document.querySelectorAll('#sumseg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.sv===S.sv));
  const keys=Array.from({length:12},(_,i)=>y+'-'+p2(i+1)),ms=keys.map(k=>M[k]);
  const T={in:0,out:0,save:0,debt:0,adj:0,left:0,cat:{},pot:{normal:0,emergency:0,stock:0}};let nM=0;
  ms.forEach(a=>{if(!a)return;nM++;for(const f of ['in','out','save','debt','adj','left'])T[f]+=a[f];for(const c in a.cat)T.cat[c]=(T.cat[c]||0)+a.cat[c];for(const p in a.pot)T.pot[p]+=a.pot[p]});
  for(const f of ['in','out','save','debt','left'])T[f]=r2(T[f]);
  if(!nM){$('sumbox').innerHTML='<div class="empty">ยังไม่มีรายการในปี '+(y+543)+'</div>';return}
  // small chart: income vs spending each month (tap a month to open it)
  const mx=Math.max(1,...ms.map(a=>a?Math.max(a.in,a.out):0));
  const chart='<div class="ychart" aria-label="รายรับและรายจ่ายรายเดือน">'+ms.map((a,i)=>'<button class="ym'+(keys[i]===S.ym?' sel':'')+'" data-ym="'+keys[i]+'" aria-label="'+TM[i]+'"><span class="bars"><i class="bi" style="height:'+(a?a.in/mx*100:0)+'%"></i><i class="bo" style="height:'+(a?a.out/mx*100:0)+'%"></i></span><span class="ml">'+TMS[i]+'</span></button>').join('')+'</div>'
    +'<div class="legend"><span style="--c:var(--ink)">รับ</span><span style="--c:var(--out)">ใช้</span><span class="tip">แตะเดือนเพื่อเปิดดูรายการ</span></div>';
  if(S.sv==='m'){
    let h=FLOW_KEY;
    keys.slice().reverse().forEach((k,ri)=>{const a=M[k];if(!a)return;const i=+k.slice(5)-1;
      const left=r2(a.left),prevK=i?y+'-'+p2(i):(y-1)+'-12',pv=M[prevK];
      let cmp='';
      if(pv&&pv.out>0&&a.out>0){const d=Math.round((a.out-pv.out)/pv.out*100);cmp=d===0?'ใช้เท่ากับเดือนก่อน':d>0?'<span class="up">ใช้มากกว่าเดือนก่อน '+d+'%</span>':'<span class="down">ใช้น้อยกว่าเดือนก่อน '+(-d)+'%</span>'}
      const tc=topCat(a.cat);
      const lines=[cmp,tc?'ใช้มากสุด: '+esc(tc)+' '+fmt(r2(a.cat[tc])):''].filter(Boolean).join(' · ');
      h+='<button class="mcard'+(k===S.ym?' sel':'')+'" data-ym="'+k+'">'
        +'<span class="mh"><span class="mn">'+TM[i]+(k===curYm?' <small>เดือนนี้</small>':'')+'</span><span class="mleft"><small>เหลือ</small> <b class="num'+(left<0?' neg':'')+'">'+sg(left)+'</b></span></span>'
        +flowBar(a)
        +'<span class="mnums"><span>รับ <b class="num">'+fmt(r2(a.in))+'</b></span><span>ใช้ <b class="num o">'+fmt(r2(a.out))+'</b></span>'+(a.save?'<span>เก็บ <b class="num">'+sg(r2(a.save))+'</b></span>':'')+(a.debt?'<span>หนี้ <b class="num">'+fmt(r2(a.debt))+'</b></span>':'')+'</span>'
        +(a.in?'':'<span class="mnote">ไม่มีรายรับเดือนนี้</span>')
        +(lines?'<span class="mnote">'+lines+'</span>':'')
        +'</button>'});
    $('sumbox').innerHTML=h+'<h3 class="sh">ภาพรวมทั้งปี</h3>'+chart;return;
  }
  // ---- yearly
  const pct=v=>T.in>0?Math.round(v/T.in*100):0;
  let hi=null,lo=null;keys.forEach(k=>{const a=M[k];if(!a||!a.out)return;if(!hi||a.out>M[hi].out)hi=k;if(!lo||a.out<M[lo].out)lo=k});
  let h='<div class="yhero"><p>ปี '+(y+543)+' มีรายการ '+nM+' เดือน</p>'
    +'<div class="yleft"><small>เหลือทั้งปี</small><b class="num'+(T.left<0?' neg':'')+'">'+sg(T.left)+'</b>'+(T.in>0?'<small>'+(T.left>=0?'คิดเป็น '+pct(T.left)+'% ของรายรับ':'ใช้เกินรายรับ')+'</small>':'')+'</div>'
    +flowBar(T)+FLOW_KEY+'</div>'
    +'<div class="tiles">'
    +'<div><span>รับทั้งปี</span><b class="num">'+fmt(T.in)+'</b><small>เดือนละ ~'+fmt(Math.round(T.in/nM))+'</small></div>'
    +'<div><span>ใช้ทั้งปี</span><b class="num o">'+fmt(T.out)+'</b><small>เดือนละ ~'+fmt(Math.round(T.out/nM))+(T.in?' · '+pct(T.out)+'%':'')+'</small></div>'
    +'<div><span>เก็บทั้งปี</span><b class="num">'+sg(T.save)+'</b><small>'+(T.in?pct(T.save)+'% ของรายรับ':'เดือนละ ~'+fmt(Math.round(T.save/nM)))+'</small></div>'
    +'<div><span>จ่ายหนี้ทั้งปี</span><b class="num">'+fmt(T.debt)+'</b><small>'+(T.debt?'เดือนละ ~'+fmt(Math.round(T.debt/nM)):'ยังไม่มี')+'</small></div>'
    +'</div>';
  if(hi)h+='<div class="hl"><span>ใช้มากสุด <b>'+TM[+hi.slice(5)-1]+'</b> <span class="num o">'+fmt(r2(M[hi].out))+'</span></span>'+(lo&&lo!==hi?'<span>ใช้น้อยสุด <b>'+TM[+lo.slice(5)-1]+'</b> <span class="num">'+fmt(r2(M[lo].out))+'</span></span>':'')+'</div>';
  h+='<h3 class="sh">รับกับใช้แต่ละเดือน</h3>'+chart;
  const cs=Object.entries(T.cat).sort((a,b)=>b[1]-a[1]);
  if(cs.length){
    const top=S.allCats?cs:cs.slice(0,5);
    h+='<h3 class="sh">ใช้ไปกับอะไรมากที่สุด</h3>'+top.map(([c,v],i)=>'<div class="cr o warn"><span><b class="rk">'+(i+1)+'</b>'+esc(c)+'</span><span class="num">'+fmt(r2(v))+'<small> · '+Math.round(v/T.out*100)+'%</small></span><div class="bar"><i style="width:'+(v/cs[0][1]*100)+'%"></i></div></div>').join('')
      +(cs.length>5?'<button class="lnk" data-allcats="1">'+(S.allCats?'ย่อ':'ดูทั้งหมด '+cs.length+' หมวด')+'</button>':'');
  }
  const pots=POTK.filter(k=>T.pot[k]);
  if(pots.length)h+='<h3 class="sh">เงินเก็บแต่ละกระปุกปีนี้</h3>'+pots.map(k=>'<div class="cr"><span>'+POT[k]+'</span><span class="num">'+sg(r2(T.pot[k]))+'</span></div>').join('');
  if(years.length>1){
    h+='<h3 class="sh">เทียบแต่ละปี</h3>'+years.sort((a,b)=>b-a).map(yy=>{const A={in:0,out:0,save:0,debt:0,adj:0,left:0};for(const k in M)if(+k.slice(0,4)===yy)for(const f in A)A[f]+=M[k][f];
      return '<button class="mcard'+(yy===y?' sel':'')+'" data-year="'+yy+'"><span class="mh"><span class="mn">ปี '+(yy+543)+'</span><span class="mleft"><small>เหลือ</small> <b class="num'+(A.left<0?' neg':'')+'">'+sg(r2(A.left))+'</b></span></span>'+flowBar(A)
        +'<span class="mnums"><span>รับ <b class="num">'+fmt(r2(A.in))+'</b></span><span>ใช้ <b class="num o">'+fmt(r2(A.out))+'</b></span></span></button>'}).join('');
  }
  $('sumbox').innerHTML=h;
}

function renderBudget(cm,y,m){
  const bud=S.set.bud||{},names=[...new Set([...catList('out').filter(c=>bud[c]>0),...Object.keys(cm).sort((a,b)=>cm[b]-cm[a])])];
  if(!Object.keys(bud).length){
    const tot=Object.values(cm).reduce((x,y)=>x+y,0),cs=Object.entries(cm).sort((a,b)=>b[1]-a[1]);
    $('cats').innerHTML=(cs.length?cs.map(([c,v])=>'<div class="cr o warn"><span>'+esc(c)+'<small>'+Math.round(v/tot*100)+'%</small></span><span class="num">'+fmt(v)+'</span><div class="bar"><i style="width:'+(v/tot*100)+'%"></i></div></div>').join(''):'<div class="empty">ยังไม่มีรายจ่ายในเดือนนี้</div>')
      +'<button class="lnk" data-openset="bud" style="margin-top:6px">ตั้งงบรายหมวด (ไม่บังคับ)</button>';
    return;
  }
  const isCur=S.ym===today().slice(0,7),dim=new Date(y,m,0).getDate(),left=isCur?dim-new Date().getDate()+1:0;
  let gB=0,gS=0;for(const c of names)if(!FIXED.includes(c)){gB+=bud[c]||0;gS+=cm[c]||0}
  let h='';
  if(gB>0){const r=gB-gS,pct=Math.min(100,gS/gB*100);
    h+='<div class="bsum"><div><b>งบใช้จ่ายทั่วไป</b><span class="num">'+fmt(gS)+' / '+fmt(gB)+'</span></div><div class="bar big'+(r<0?' over':'')+'"><i style="width:'+pct+'%"></i></div>'
     +'<p>'+(r<0?'<span class="bad">เกินงบ '+fmt(-r)+'</span>':'เหลือ <b class="num">'+fmt(r)+'</b>'+(isCur&&left>0?' · ใช้ได้อีกวันละ <b class="num">'+fmt(Math.floor(r/left))+'</b> ('+left+' วัน)':''))+'</p></div>'}
  if(!names.length){$('cats').innerHTML=h+'<div class="empty">ยังไม่มีรายจ่ายในเดือนนี้</div>';return}
  for(const c of names){
    const v=cm[c]||0,b=bud[c]||0,fx=FIXED.includes(c);let st,cls='';
    if(b<=0){st=v>0?'ไม่ได้ตั้งงบ':'';cls='nob'}
    else if(fx){st=v>=b?'จ่ายแล้ว ✓':v>0?'จ่ายบางส่วน':'ยังไม่จ่าย';cls=v>=b?'ok':''}
    else if(v>b){st='เกินงบ '+fmt(v-b);cls='over'}
    else if(v>=0.8*b){st='ใกล้เต็มงบ';cls='warn'}
    else st='เหลือ '+fmt(b-v);
    const w=b>0?Math.min(100,v/b*100):100;
    h+='<div class="cr o '+cls+'"><span>'+esc(c)+(fx?'<small>รายการประจำ</small>':'')+'</span><span class="num">'+fmt(v)+(b>0?'<small> / '+fmt(b)+'</small>':'')+'</span><div class="bar"><i style="width:'+w+'%"></i></div>'+(st?'<em>'+esc(st)+'</em>':'')+'</div>';
  }
  h+='<button class="lnk" data-openset="bud" style="margin-top:6px">ตั้งงบรายหมวด</button>';
  $('cats').innerHTML=h;
}

function potBal(k,skip){let b=S.set[POT_OPEN[k]]||0;for(const e of S.entries){if(e.id===skip)continue;if(e.type==='save'&&e.pot===k)b+=e.dir==='wd'?-e.amount:e.amount;if(e.type==='adj'&&e.pot===k)b+=adjAmt(e)}return b}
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
    const b=potBal(k),g=S2[POT_GOAL[k]]||0,plan=S2[POT_PLAN[k]]||0;
    let mo=0;for(const e of S.entries)if(e.pot===k&&e.date.startsWith(cm)&&(e.type==='save'||e.type==='adj'))mo+=e.type==='adj'?adjAmt(e):e.dir==='wd'?-e.amount:e.amount;
    let h='<div class="pot'+(k==='stock'?' wide':'')+'"><b>'+POT[k]+'</b><div class="pv num">'+(b<0?'−':'')+fmt(b)+'</div><div class="pm">'+(cm===today().slice(0,7)?'เดือนนี้':TMS[+cm.slice(5)-1])+' '+(mo<0?'−':'+')+fmt(mo)+'</div>';
    if(g>0)h+='<div class="pbar"><i style="width:'+Math.min(100,Math.max(0,b/g*100))+'%"></i></div><div class="pm">เป้า '+fmt(g)+' · '+Math.floor(Math.max(0,b)/g*100)+'%</div>';
    if(k==='emergency'){const a=avgSpend();if(a>0)h+='<div class="pm">พอใช้จ่ายได้ ~'+(Math.max(0,b)/a).toFixed(1)+' เดือน</div>'}
    if(plan>0){let dep=0;for(const e of S.entries)if(e.type==='save'&&e.pot===k&&e.dir!=='wd'&&e.date.startsWith(cm))dep+=e.amount;
      h+='<div class="pm plan'+(dep>=plan?' ok':'')+'">แผนเดือนละ '+fmt(plan)+' · '+(dep>=plan?'ครบแล้ว ✓':'ยังขาด '+fmt(plan-dep))+'</div>'}
    if(S.canWrite)h+='<div class="pbs"><button class="pb" data-quick="save:'+k+'">ฝาก/ถอน</button><button class="pb" data-adj="'+k+'">ปรับยอด</button></div>';
    return h+'</div>';
  };
  let paidM=0;for(const e of S.entries)if(e.type==='debt'&&e.date.startsWith(cm))paidM+=e.amount;
  const {paid,base,rem}=debtInfo(),pct=base>0?Math.min(100,paid/base*100):0;
  let st;const isCur=cm===today().slice(0,7),mL=isCur?'เดือนนี้':TMS[+cm.slice(5)-1];
  if(rem<=0)st='<span class="tag ok">ปิดหนี้แล้ว</span>';
  else if(S2.dm>0&&paidM>=S2.dm)st='<span class="tag ok">'+mL+'จ่ายแล้ว ✓</span>';
  else if(paidM>0)st='<span class="tag">'+mL+'จ่ายแล้ว '+fmt(paidM)+(S2.dm?' / '+fmt(S2.dm):'')+'</span>';
  else st='<span class="tag">'+mL+'ยังไม่ได้จ่าย</span>';
  let d='<div class="pot debt"><div class="dg"><b>หนี้ กยศ. คงเหลือ</b>'+st+'<div class="pv num">'+fmt(rem)+'</div><div class="pm num" style="text-align:right">จาก '+fmt(base)+'</div></div>'
   +'<div class="pbar"><i style="width:'+pct+'%"></i></div>'
   +'<div class="pm">จ่ายไปแล้ว '+fmt(paid)+' ('+pct.toFixed(1)+'%)'+(S2.dm>0&&rem>0?' · งวดละ '+fmt(S2.dm)+' · อีกประมาณ '+Math.ceil(rem/S2.dm)+' งวด':'')+'</div>';
  if(!S2.dm&&S.canWrite)d+='<div class="pm">ยังไม่ได้ใส่ยอดผ่อนต่อเดือน · <button class="lnk" data-openset style="padding:0">ใส่ตอนนี้</button></div>';
  if(S.canWrite)d+='<div class="pm"><button class="lnk" data-adj="debt" style="padding:4px 0">ปรับยอดหนี้</button></div>';
  if(S.canWrite&&rem>0)d+='<button class="pb" data-quick="debt">บันทึกจ่ายงวดนี้'+(S2.dm?' '+fmt(S2.dm):'')+'</button>';
  $('pots').innerHTML=card('normal')+card('emergency')+card('stock')+d+'</div>';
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
  S.f=e?{...e}:Object.assign({id:'',type:'out',amount:'',cat:'',pot:'normal',dir:'dep',date:d,note:'',slip:'',ref:'',ch:lread(CHK,'')},preset||{});
  S.f.slipMsg='';S.f.busy=false;S.catEdit=false;$('faddcat').hidden=true;$('fnewcat').value='';
  $('ftitle').textContent=e?'แก้ไขรายการ':'เพิ่มรายการ';
  $('famt').value=S.f.amount?String(S.f.amount):'';$('fdate').value=S.f.date;$('fnote').value=S.f.note;$('ferr').textContent='';
  $('fdel').hidden=!e;$('fdel').classList.remove('armed');$('fdel').textContent='ลบ';$('fdup').hidden=!e||e.type==='adj';
  paintForm();paintSlip();paintCalc();$('sheet').hidden=false;$('sheet').scrollTop=0;
}
function paintForm(){
  const f=S.f;
  document.querySelectorAll('#ftype button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===f.type));
  $('fdirwrap').hidden=f.type!=='save';
  document.querySelectorAll('#fdir button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.d===f.dir));
  let list;
  if(f.type==='save'){if(!POTK.includes(f.pot))f.pot='normal';list=POTK.map(k=>POT[k]);f.cat=POT[f.pot];$('fcatl').textContent='เก็บเข้ากระเป๋าไหน'}
  else if(f.type==='debt'){list=[DEBT];f.cat=DEBT;$('fcatl').textContent='หนี้'}
  else{list=catList(f.type).slice();if(f.cat&&!list.includes(f.cat)&&!Object.values(POT).includes(f.cat)&&f.cat!==DEBT)list.unshift(f.cat);if(!list.includes(f.cat))f.cat=list[0];$('fcatl').textContent='หมวด'}
  const canEdit=f.type==='out'||f.type==='in';
  if(!canEdit){S.catEdit=false;$('faddcat').hidden=true}
  $('fcated').hidden=!canEdit;$('fcated').textContent=S.catEdit?'เสร็จ':'แก้ไขหมวด';$('fcathint').hidden=!S.catEdit;
  if(S.catEdit){
    const hc=S.set.hc[f.type]||[];
    $('fcats').innerHTML=catList(f.type).map(c=>c==='อื่นๆ'?'<button type="button" class="ce" disabled>'+esc(c)+'</button>':'<button type="button" class="ce rm" data-rm="'+esc(c)+'" aria-label="เอาหมวด '+esc(c)+' ออก">'+esc(c)+' <b aria-hidden="true">✕</b></button>').join('')
      +hc.map(c=>'<button type="button" class="ce hid" data-unhide="'+esc(c)+'" aria-label="แสดงหมวด '+esc(c)+' อีกครั้ง">+ '+esc(c)+'</button>').join('');
  }else{
    $('fcats').innerHTML=list.map(c=>'<button type="button" data-c="'+esc(c)+'" aria-pressed="'+(c===f.cat)+'">'+esc(c)+'</button>').join('')
      +(canEdit?'<button type="button" class="addc" data-add="1">+ เพิ่มหมวด</button>':'');
  }
  $('fchs').innerHTML=CH.map(c=>'<button type="button" data-ch="'+esc(c)+'" aria-pressed="'+(c===f.ch)+'">'+esc(c)+'</button>').join('');
  const t=today(),y=iso(new Date(Date.now()-864e5)),dv=$('fdate').value;
  document.querySelectorAll('#fdq button').forEach(b=>b.setAttribute('aria-pressed',(b.dataset.q==='t'?t:y)===dv));
  paintQuick();paintNotes();
  $('fsave').textContent={out:'บันทึกรายจ่าย',in:'บันทึกรายรับ',save:f.dir==='wd'?'บันทึกการถอน':'บันทึกการออม',debt:'บันทึกการจ่ายหนี้'}[f.type]||'บันทึก';
}
const CHK='ledger.lastChannel';
function paintCalc(){
  const raw=$('famt').value,v=calcAmt(raw.replace(/[+\-*/x×÷]+\s*$/,'')),el=$('fcalc');
  if(raw&&/[+\-*/x×÷]/.test(raw.replace(/^-/,''))){el.hidden=false;el.textContent=isNaN(v)||v==null?'คิดเลขไม่ได้ ลองเช็กอีกที':'= '+fmt(v)}else el.hidden=true;
}
$('famt').addEventListener('input',paintCalc);
$('fchs').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b||!S.f)return;S.f.ch=S.f.ch===b.dataset.ch?'':b.dataset.ch;paintForm()});
$('fdq').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b||!S.f)return;$('fdate').value=b.dataset.q==='t'?today():iso(new Date(Date.now()-864e5));paintForm()});
$('fdate').addEventListener('change',()=>{if(S.f)paintForm()});
// iPhone's number pad has no + − ×: these keys type them into the amount box without closing the keyboard
let keyTouch=0;
function calcKey(ev){const b=ev.target.closest('button');if(!b)return;ev.preventDefault();
  // a finger tap fires both pointerdown and touchstart: handle it once, on touchstart
  if(ev.type==='pointerdown'&&ev.pointerType==='touch')return;
  if(ev.type==='touchstart')keyTouch=Date.now();else if(Date.now()-keyTouch<700)return;
  const el=$('famt'),k=b.dataset.k,v=el.value;let st=el.selectionStart??v.length,en=el.selectionEnd??v.length;
  if(k==='back'){if(st===en&&st>0)st--;el.value=v.slice(0,st)+v.slice(en);el.setSelectionRange?.(st,st)}
  else if(k==='c'){el.value=''}
  else{el.value=v.slice(0,st)+k+v.slice(en);try{el.setSelectionRange(st+1,st+1)}catch(e){}}
  paintCalc();if(document.activeElement!==el)el.focus()}
$('fkeys').addEventListener('touchstart',calcKey,{passive:false});
$('fkeys').addEventListener('pointerdown',calcKey);
$('fkeys').addEventListener('click',ev=>ev.preventDefault());
// frequent entries: one tap fills category, note, amount and channel
function quickList(type){
  const since=iso(new Date(Date.now()-120*864e5)),m=new Map();
  for(const e of S.entries){if(e.type!==type||!e.note||e.date<since)continue;const k=e.cat+'|'+e.note;const q=m.get(k)||{cat:e.cat,note:e.note,n:0,ts:0};q.n++;if(e.ts>=q.ts){q.ts=e.ts;q.amount=e.amount;q.ch=e.ch}m.set(k,q)}
  return [...m.values()].sort((a,b)=>b.n-a.n||b.ts-a.ts).slice(0,6);
}
function paintQuick(){
  const f=S.f,show=!f.id&&(f.type==='out'||f.type==='in'),qs=show?quickList(f.type):[];
  $('fquickw').hidden=!qs.length;
  $('fquick').innerHTML=qs.map((q,i)=>'<button type="button" data-q="'+i+'">'+esc(q.note)+' <span class="num">'+fmt(q.amount)+'</span></button>').join('');
  $('fquick')._q=qs;
}
$('fquick').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b||!S.f)return;const q=$('fquick')._q[+b.dataset.q];if(!q)return;
  S.f.cat=q.cat;if(q.ch)S.f.ch=q.ch;$('famt').value=String(q.amount);$('fnote').value=q.note;paintForm();paintCalc()});
function paintNotes(){
  const f=S.f,seen=new Set(),out=[];
  for(const e of S.entries.slice().sort((a,b)=>b.ts-a.ts)){if(e.type!==f.type||!e.note||seen.has(e.note))continue;if(f.type!=='save'&&f.cat&&e.cat!==f.cat&&out.length>=10)continue;seen.add(e.note);out.push(e.note);if(out.length>=30)break}
  $('fnotes').innerHTML=out.map(n=>'<option value="'+esc(n)+'"></option>').join('');
}
$('fdup').addEventListener('click',()=>{if(!S.f)return;const a=calcAmt($('famt').value);if(!(a>0)){$('ferr').textContent='ใส่จำนวนเงินที่มากกว่า 0';return}
  const {busy,slipMsg,reading,warn,...rest}=S.f;
  put({...rest,id:newId(),ts:Date.now(),amount:a,date:today(),note:$('fnote').value.trim(),slip:'',ref:''});
  if(S.ym!==today().slice(0,7)){S.ym=today().slice(0,7);S.day=null;render()}
  closeForm();toast('บันทึกซ้ำเป็นรายการของวันนี้แล้ว')});
function paintSlip(){
  const f=S.f,box=$('fslip');box.hidden=false;
  if(!f.slip){box.innerHTML='<div class="st">มีสลิปไหม?<small>'+(f.id?'แนบรูปสลิปเก็บไว้กับรายการนี้':'สแกนสลิป แอปจะกรอกยอดเงิน วันที่ และผู้รับให้')+'</small></div><label class="btn" for="slipfile">'+(f.id?'แนบสลิป':'สแกนสลิป')+'</label>';return}
  box.innerHTML='<img id="fthumb" alt="สลิป"><div class="st">'+(f.reading?'กำลังอ่านสลิป…':f.busy?'กำลังเก็บรูป…':'สลิปที่แนบไว้')+'<small id="fslipmsg" class="'+(f.warn?'warn':'')+'">'+(f.slipMsg?esc(f.slipMsg):'แตะรูปเพื่อดูเต็ม')+'</small></div>'+(f.busy||f.reading?'':'<button type="button" class="btn" id="fslipx">เอาออก</button>');
  const id=f.slip;slipURL(id).then(u=>{const im=$('fthumb');if(im&&S.f===f&&f.slip===id){if(u)im.src=u;else{im.replaceWith(Object.assign(document.createElement('div'),{className:'st',textContent:'ไม่พบรูปในเครื่องนี้'}))}}});
}
function closeForm(){$('sheet').hidden=true;S.f=null}

$('form').addEventListener('submit',ev=>{
  ev.preventDefault();
  if(!S.f)return;
  const a=calcAmt($('famt').value);
  if(!(a>0)){$('ferr').textContent=isNaN(a)?'จำนวนเงินคิดไม่ได้ ลองเช็กอีกที':'ใส่จำนวนเงินที่มากกว่า 0';return}
  if(S.f.busy){$('ferr').textContent='รอสักครู่ กำลังเก็บรูปสลิป';return}
  if(S.f.ch)lwrite(CHK,S.f.ch);
  const {busy,slipMsg,reading,warn,...rest}=S.f;const e={...rest,amount:a,date:$('fdate').value||today(),note:$('fnote').value.trim()};
  const isEdit=!!e.id;
  if(!e.id){e.id=newId();e.ts=Date.now();e.by=S.me}
  put(e);
  if(e.date.slice(0,7)!==S.ym){S.ym=e.date.slice(0,7);S.day=null;render()}
  closeForm();toast(isEdit?'แก้ไขแล้ว':'บันทึกแล้ว');
});
$('ftype').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b||!S.f)return;S.f.type=b.dataset.t;S.f.cat='';paintForm()});
$('fdir').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b||!S.f)return;S.f.dir=b.dataset.d;paintForm()});
$('fcats').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b||!S.f||b.disabled)return;
  if(b.dataset.add){$('faddcat').hidden=false;$('fnewcat').focus();return}
  if(b.dataset.rm!=null)return removeCat(b.dataset.rm);
  if(b.dataset.unhide!=null){const t=S.f.type,hc=cloneCats(S.set.hc);hc[t]=hc[t].filter(x=>x!==b.dataset.unhide);saveCats(S.set.cc,hc);return}
  if(b.dataset.c==null)return;
  if(S.f.type==='save')S.f.pot=POTK.find(k=>POT[k]===b.dataset.c)||'normal';else S.f.cat=b.dataset.c;paintForm()});
const cloneCats=x=>({out:[...(x.out||[])],in:[...(x.in||[])]});
function saveCats(cc,hc){saveSettings({...S.set,cc,hc});if(S.f)paintForm()}
function addCat(){
  if(!S.f)return;const t=S.f.type;if(t!=='out'&&t!=='in')return;
  const n=$('fnewcat').value.trim().replace(/\s+/g,' ').slice(0,30);
  if(!n){$('ferr').textContent='พิมพ์ชื่อหมวดก่อน';$('fnewcat').focus();return}
  if(t==='out'&&(Object.values(POT).includes(n)||n===DEBT)){$('ferr').textContent='ชื่อนี้ใช้กับเงินเก็บ/หนี้อยู่แล้ว ลองชื่ออื่น';return}
  $('ferr').textContent='';
  const cc=cloneCats(S.set.cc),hc=cloneCats(S.set.hc);
  const hit=catList(t).find(c=>c.toLowerCase()===n.toLowerCase());
  let msg;
  if(hit){S.f.cat=hit;msg='มีหมวด "'+hit+'" อยู่แล้ว เลือกให้แล้ว'}
  else if(CATS[t].includes(n)){hc[t]=hc[t].filter(x=>x!==n);S.f.cat=n;msg='แสดงหมวด "'+n+'" อีกครั้งแล้ว'}
  else{cc[t].push(n);S.f.cat=n;msg='เพิ่มหมวด "'+n+'" แล้ว'}
  $('fnewcat').value='';$('faddcat').hidden=true;saveCats(cc,hc);toast(msg);
}
function removeCat(n){
  const t=S.f.type,cc=cloneCats(S.set.cc),hc=cloneCats(S.set.hc),old={cc:cloneCats(S.set.cc),hc:cloneCats(S.set.hc)};
  if(cc[t].includes(n))cc[t]=cc[t].filter(x=>x!==n);else if(CATS[t].includes(n)&&n!=='อื่นๆ'&&!hc[t].includes(n))hc[t].push(n);else return;
  if(S.f.cat===n)S.f.cat='';
  saveCats(cc,hc);
  toast('เอาหมวด "'+n+'" ออกแล้ว รายการเก่ายังอยู่ครบ','เลิกทำ',()=>saveCats(old.cc,old.hc));
}
$('fcated').addEventListener('click',()=>{if(!S.f)return;S.catEdit=!S.catEdit;$('faddcat').hidden=true;paintForm()});
$('fnewok').addEventListener('click',addCat);
$('fnewcancel').addEventListener('click',()=>{$('fnewcat').value='';$('faddcat').hidden=true;$('ferr').textContent=''});
// Enter / "Go" on the keyboard adds the category instead of saving the whole entry
$('fnewcat').addEventListener('keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();addCat()}});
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
  f.busy=false;if(S.f!==f)return;paintSlip();
  if(!f.id&&!$('famt').value.trim())readSlipInto(f,img);
}

// ---------- read the slip on this phone (free, no account): Tesseract + the khawbam007 slip parser ----------
const TESS='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
const ID2NAME={food:'อาหาร',personal:'สกินแคร์/ของใช้ส่วนตัว',home:'ของใช้ในบ้าน',misc:'ค่าใช้จ่ายทั่วไป',car:'ค่ารถ',health:'สุขภาพ',social:'บันเทิง/สังคม',repair:'ซ่อมบำรุง/ไม่คาดคิด',travel:'ท่องเที่ยว/ของขวัญ','other-e':'อื่นๆ'};
const NAME2ID=Object.fromEntries(Object.entries(ID2NAME).map(([k,v])=>[v,k]));
let ocrW=null,ocrInit=null,ocrProg=null;
const loadJs=(src,ok)=>new Promise((res,rej)=>{if(ok())return res();const sc=document.createElement('script');sc.src=src;sc.onload=()=>res();sc.onerror=()=>rej(new Error('load'));document.head.appendChild(sc)});
async function getOCR(){
  if(ocrW)return ocrW;
  if(!ocrInit)ocrInit=(async()=>{await loadJs(TESS,()=>window.Tesseract);return window.Tesseract.createWorker(['tha','eng'],1,{logger:m=>{if(ocrProg)ocrProg(m)}})})();
  try{ocrW=await ocrInit}catch(e){ocrInit=null;throw e}
  return ocrW;
}
async function prepCanvas(blob){
  const bm=await createImageBitmap(blob);const w=bm.width,h=bm.height;let k=1;if(w<1100)k=1100/w;else if(w>1600)k=1600/w;if(h*k>4200)k=4200/h;
  const c=document.createElement('canvas');c.width=Math.round(w*k);c.height=Math.round(h*k);
  const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(bm,0,0,c.width,c.height);
  const d=x.getImageData(0,0,c.width,c.height),p=d.data;
  for(let i=0;i<p.length;i+=4){const g=p[i]*0.299+p[i+1]*0.587+p[i+2]*0.114;p[i]=p[i+1]=p[i+2]=g}
  x.putImageData(d,0,0);return c;
}
async function ocrSlip(blob){
  await loadJs('slipparse.js',()=>window.SlipParse);
  const w=await getOCR(),c=await prepCanvas(blob);
  await w.setParameters({tessedit_pageseg_mode:'11',preserve_interword_spaces:'1'});
  let r=SlipParse.parseSlip((await w.recognize(c)).data.text);
  if(r.amount==null||!r.date||!r.to){
    await w.setParameters({tessedit_pageseg_mode:'4'});
    const r2=SlipParse.parseSlip((await w.recognize(c)).data.text);
    r={amount:r.amount!=null?r.amount:r2.amount,date:r.date||r2.date,to:r.to||r2.to,memo:r.memo||r2.memo,ref:r.ref||r2.ref,type:r.type,lines:(r.lines||[]).concat(r2.lines||[])};
  }
  return r;
}
function slipMsg(f,t,warn){f.slipMsg=t;f.warn=!!warn;const el=$('fslipmsg');if(el&&S.f===f){el.textContent=t;el.classList.toggle('warn',!!warn)}}
async function readSlipInto(f,blob){
  f.reading=true;f.slipMsg=ocrW?'แป๊บนึง…':'ครั้งแรกต้องโหลดตัวอ่านสลิป ใช้เน็ตครั้งเดียว';paintSlip();
  ocrProg=m=>{if(!ocrW&&m&&m.status&&/load|init/i.test(m.status))slipMsg(f,'กำลังโหลดตัวอ่านสลิป (ครั้งแรกครั้งเดียว) '+Math.round((m.progress||0)*100)+'%')};
  let r=null;
  try{r=await ocrSlip(blob)}catch(e){r=null}
  ocrProg=null;f.reading=false;
  if(S.f!==f)return;
  if(!r){paintSlip();slipMsg(f,ocrW?'อ่านสลิปไม่สำเร็จ กรอกเองได้เลย':'โหลดตัวอ่านสลิปไม่ได้ ต้องต่อเน็ตครั้งแรก แล้วลองใหม่',true);return}
  const hay=[r.to,r.memo].concat(r.lines||[]).join(' ');
  const typed=$('famt').value.trim()!=='';
  if(!typed&&r.amount!=null&&r.amount>0)$('famt').value=String(r.amount);
  let dateOff=false;
  if(r.date&&/^\d{4}-\d{2}-\d{2}$/.test(r.date)){const gap=(new Date(today())-new Date(r.date))/864e5;if(gap>=-1&&gap<=45)$('fdate').value=r.date;else dateOff=true}
  if(/กยศ|กองทุนเงินให้กู้ยืม/.test(hay)){f.type='debt'}
  else if(r.type==='income'){f.type='in';f.cat='อื่นๆ'}
  else{
    f.type='out';
    let g=null;try{const hist=S.entries.filter(e=>e.type==='out'&&NAME2ID[e.cat]).sort((a,b)=>b.ts-a.ts).map(e=>({note:e.note,cat:NAME2ID[e.cat]}));g=SlipParse.guessCategory(r.to,r.memo,hist,Object.keys(ID2NAME).concat('loan'))}catch(e){}
    if(g&&g.id==='loan')f.type='debt';else if(g&&ID2NAME[g.id])f.cat=ID2NAME[g.id];
  }
  const who=String(r.to||'').trim(),memo=String(r.memo||'').trim();
  const note=[f.type==='in'&&who?'จาก '+who:who,memo].filter(Boolean).join(' · ').slice(0,200);
  if(note&&!$('fnote').value.trim())$('fnote').value=note;
  if(!f.ch)f.ch='โอนบัญชี';
  f.ref=String(r.ref||'').slice(0,60);
  paintForm();paintCalc();paintSlip();
  const dup=f.ref&&S.entries.find(x=>x.ref===f.ref);
  if(dup)slipMsg(f,'สลิปนี้เคยบันทึกแล้ว ('+dayLabel(dup.date)+' '+fmt(dup.amount)+')',true);
  else if(!(r.amount>0))slipMsg(f,'อ่านยอดเงินไม่ออก กรอกเองได้เลย',true);
  else if(dateOff)slipMsg(f,'อ่านยอดแล้ว แต่วันที่บนสลิปอ่านไม่ชัด ใส่วันที่ให้ถูกก่อนบันทึก',true);
  else slipMsg(f,'อ่านแล้ว ตรวจยอด วันที่ และหมวดก่อนบันทึก');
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
  paintAdj();$('adjsheet').hidden=false;$('adjsheet').scrollTop=0;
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
const SF={ns:'s_ns',ng:'s_ng',np:'s_np',es:'s_es',eg:'s_eg',ep:'s_ep',ss:'s_ss',sg:'s_sg',sp:'s_sp',ds:'s_ds',dm:'s_dm',op:'s_op'};
function budCats(){const b=S.set.bud||{};return [...new Set([...catList('out'),...Object.keys(b)])]}
function openSet(focus){
  for(const k in SF)$(SF[k]).value=S.set[k]?String(S.set[k]):'';
  const b=S.set.bud||{};
  $('s_bud').innerHTML=budCats().map((c,i)=>'<div><label class="fl" for="b_'+i+'">'+esc(c)+(FIXED.includes(c)?' <small>(ประจำ)</small>':'')+'</label><input class="in" id="b_'+i+'" data-cat="'+esc(c)+'" inputmode="decimal" placeholder="ไม่ตั้ง" value="'+(b[c]?b[c]:'')+'"></div>').join('');
  updBudTotal();
  const a=avgSpend();$('s_hint').textContent=a>0?'รายจ่ายเฉลี่ยของคุณ ~'+fmt(Math.round(a))+'/เดือน เงินฉุกเฉินที่แนะนำทั่วไปคือ 3–6 เท่า ≈ '+fmt(Math.round(a*3))+'–'+fmt(Math.round(a*6)):'เงินฉุกเฉินที่แนะนำทั่วไปคือรายจ่าย 3–6 เดือน';
  $('setsheet').hidden=false;$('setsheet').scrollTop=0;
  if(focus==='bud')setTimeout(()=>{try{$('s_budh').scrollIntoView({block:'start'})}catch(e){}},50);
}
function updBudTotal(){let t=0;document.querySelectorAll('#s_bud input').forEach(i=>t+=num(i.value));$('s_budt').textContent='รวมงบรายจ่ายต่อเดือน '+fmt(t)}
$('s_bud').addEventListener('input',updBudTotal);
$('setform').addEventListener('submit',ev=>{ev.preventDefault();const s={v:4,bud:{},cc:S.set.cc,hc:S.set.hc};for(const k in SF)s[k]=num($(SF[k]).value);
  document.querySelectorAll('#s_bud input').forEach(i=>{const v=num(i.value);if(v>0)s.bud[i.dataset.cat]=v});saveSettings(s);$('setsheet').hidden=true;toast('บันทึกการตั้งค่าแล้ว')});
$('sclose').addEventListener('click',()=>$('setsheet').hidden=true);
$('setsheet').addEventListener('click',ev=>{if(ev.target===$('setsheet'))$('setsheet').hidden=true});
$('openset').addEventListener('click',()=>openSet());
document.addEventListener('keydown',ev=>{if(ev.key!=='Escape')return;if(!$('viewer').hidden)$('viewer').click();else if(!$('adjsheet').hidden)$('adjsheet').hidden=true;else if(!$('setsheet').hidden)$('setsheet').hidden=true;else if(!$('sheet').hidden)closeForm()});

// ---------- page events ----------
$('fab').addEventListener('click',()=>openForm(null));
$('cats').addEventListener('click',ev=>{if(ev.target.closest('[data-openset]'))openSet('bud')});
$('pots').addEventListener('click',ev=>{
  if(ev.target.closest('[data-openset]'))return openSet();
  const a=ev.target.closest('[data-adj]');if(a)return openAdj(a.dataset.adj);
  const b=ev.target.closest('[data-quick]');if(!b)return;
  const [t,k]=b.dataset.quick.split(':');
  if(t==='save')openForm(null,{type:'save',pot:k,dir:'dep'});
  else openForm(null,{type:'debt',amount:S.set.dm||''});
});
$('yprev').addEventListener('click',()=>{S.sy--;renderSummary()});
$('ynext').addEventListener('click',()=>{S.sy++;renderSummary()});
$('sumseg').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;S.sv=b.dataset.sv;renderSummary()});
$('sumbox').addEventListener('click',ev=>{
  if(ev.target.closest('[data-allcats]')){S.allCats=!S.allCats;renderSummary();return}
  const yb=ev.target.closest('[data-year]');if(yb){S.sy=+yb.dataset.year;renderSummary();return}
  const b=ev.target.closest('[data-ym]');if(!b)return;
  S.ym=b.dataset.ym;S.day=null;render();scrollTo({top:0,behavior:'smooth'});toast('กำลังดู'+TM[+S.ym.slice(5)-1]+' '+(+S.ym.slice(0,4)+543));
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
  const txt=['วันที่,ประเภท,หมวด,ฝาก/ถอน,ช่องทาง,จำนวนเงิน,โน้ต,เลขอ้างอิงสลิป'].concat(ms.map(e=>[e.date,TL[e.type],q(e.cat),e.type==='save'?(e.dir==='wd'?'ถอน':'ฝาก'):e.type==='adj'?(e.dir==='down'?'ลด':'เพิ่ม'):'',q(e.ch),e.amount,q(e.note),q(e.ref)].join(','))).join('\n');
  try{await navigator.clipboard.writeText(txt);toast('คัดลอก '+ms.length+' รายการแล้ว วางใน Excel/Sheets ได้เลย')}catch(e){toast('คัดลอกไม่ได้ในหน้านี้')}
});

// ---------- backup / restore ----------
const BK='ledger.lastBackup';
function renderBackup(){
  const t=lread(BK,0),snooze=lread('ledger.bkSnooze',0),days=t?Math.floor((Date.now()-t)/864e5):null;
  const need=S.entries.length>=5&&(days===null||days>=7)&&Date.now()>snooze;
  $('bkwarn').hidden=!need;
  if(need)$('bkwarn').innerHTML='<span>'+(days===null?'ยังไม่เคยสำรองข้อมูล':'ไม่ได้สำรองข้อมูลมา '+days+' วัน')+' ข้อมูลอยู่ในเครื่องนี้เครื่องเดียว</span><div><button class="bkgo" data-bk="go">สำรองเลย</button><button class="bklater" data-bk="later">ไว้ทีหลัง</button></div>';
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
$('bkwarn').addEventListener('click',ev=>{const b=ev.target.closest('[data-bk]');if(!b)return;
  if(b.dataset.bk==='go')$('backup').click();else{lwrite('ledger.bkSnooze',Date.now()+3*864e5);renderBackup()}});
$('restorefile').addEventListener('change',async ev=>{
  const file=ev.target.files&&ev.target.files[0];ev.target.value='';if(!file)return;
  try{
    const d=JSON.parse(await file.text());
    if(!d||d.app!=='khawbam'||!Array.isArray(d.entries))throw 0;
    let n=0;
    for(const [id,u] of Object.entries(d.slips||{})){if(/^data:image\//.test(u)){try{await slipPut(id,await (await fetch(u)).blob())}catch(e){}}}
    const before={entries:S.entries.slice(),set:S.set};
    const map=new Map(S.entries.map(e=>[e.id,e]));
    for(const r of d.entries){if(!isObj(r))continue;const e=clean(r);if(!map.has(e.id))n++;map.set(e.id,e)}
    S.entries=[...map.values()];persist();
    if(isObj(d.settings))saveSettings(d.settings);
    render();toast('กู้คืนแล้ว เพิ่ม '+n+' รายการใหม่','เลิกทำ',()=>{S.entries=before.entries;persist();saveSettings(before.set);toast('ยกเลิกการกู้คืนแล้ว')});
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

// ---------- bottom sheets: the whole overlay scrolls (reliable on iPhone) ----------
(()=>{
  const st=document.createElement('style');
  st.textContent=".sheet{position:fixed!important;inset:0!important;top:0!important;height:auto!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:flex-start!important;overflow-y:auto!important;overflow-x:hidden!important;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding-top:max(28px,env(safe-area-inset-top))}"
   +".sheet[hidden]{display:none!important}"
   +".panel{margin-top:auto!important;flex:none!important;max-height:none!important;overflow:visible!important;padding-bottom:calc(env(safe-area-inset-bottom) + 32px)!important}"
   +".viewer{inset:0!important;top:0!important;height:auto!important;overflow:auto;overscroll-behavior:contain}";
  document.head.append(st);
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
if('serviceWorker' in navigator){
  const hadCtl=!!navigator.serviceWorker.controller;let reloading=false,pendingReload=false;
  const sheetOpen=()=>[...document.querySelectorAll('.sheet')].some(x=>!x.hidden);
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!hadCtl||reloading)return;if(sheetOpen()){pendingReload=true;return}reloading=true;location.reload()});
  new MutationObserver(()=>{if(pendingReload&&!sheetOpen()&&!reloading){reloading=true;location.reload()}}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['hidden']});
  addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')navigator.serviceWorker.getRegistration().then(r=>r&&r.update()).catch(()=>{})});
}
// coming back to the app on a new day/month: keep "this month" current
let lastToday=today();
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')return;const t=today();if(t===lastToday)return;
  if(S.ym===lastToday.slice(0,7))S.ym=t.slice(0,7);lastToday=t;render()});
// another tab/window of the app changed the data
addEventListener('storage',ev=>{if(ev.key===LK){const v=lread(LK,[]);S.entries=(Array.isArray(v)?v:[]).filter(isObj).map(clean);render()}else if(ev.key===SK){S.set=cleanSet(lread(SK,{}));render()}});
// tidy slip images that no entry uses (from forms closed without saving)
setTimeout(async()=>{try{const used=new Set(S.entries.map(e=>e.slip).filter(Boolean));for(const k of await slipKeys())if(!used.has(k)&&!(S.f&&S.f.slip===k))await slipDel(k)}catch(e){}},4000);
}
