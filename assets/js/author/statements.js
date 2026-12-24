/* author/statements.js — 작가: 메일이 발송된 월별 정산서 열람·PDF 저장
   index.html 또는 core/loader.js의 순서대로 로드(앞 파일의 변수·함수를 뒤 파일이 전역으로 씀). 순서를 바꾸면 깨질 수 있음 */

let MY={},TAXR=3.3; /* TAXR: 작가 화면 '예상 실지급액'에 쓰는 원천징수율(%). 우선순위: 설정(app_settings) > 최근 확정 정산서 > 3.3 */
/* 목록 보기: 평소에는 최근 MY_FIRST건 + 더보기(MY_STEP건씩), 연도 단추를 누르면 그 해 전부. 화면 표시만 바꾸며 금액·조회 범위는 그대로 */
const MY_FIRST=2,MY_STEP=5;let MYL=[],MYV={y:'',n:MY_FIRST};
const myY=x=>x.period_month.slice(0,4);
function myRow(x){const pm=x.period_month.slice(0,7),yy=+pm.slice(0,4),mm=+pm.slice(5,7);return `<tr><td class="mo"><span class="mo-d">${pm}</span><span class="mo-m">${yy}년 ${mm}월</span></td><td class="r" data-l="작가 정산액">${won1(x.author_total)}</td><td class="r pay" data-l="실 지급액">${won1(x.payable_amount)}</td><td class="r act"><span class="acts"><button class="ghost" data-my="${x.id}">정산서 보기</button><button class="ghost" data-pdf="${x.id}">PDF 저장</button></span></td></tr>`}
function myBox(id,after){let d=document.getElementById(id);if(!d){const w=$('#mys').closest('.tw');if(!w)return null;d=document.createElement('div');d.id=id;d.hidden=true;after?w.after(d):w.before(d);d.onclick=myNav}return d}
function myNav(e){const b=e.target.closest('[data-yr],[data-more]');if(!b)return;const k=b.dataset.more!==undefined?'[data-more]':`[data-yr="${b.dataset.yr}"]`;
  if(b.dataset.yr!==undefined)MYV={y:b.dataset.yr,n:MY_FIRST};else MYV.n=MYV.n<MYL.length?MYV.n+MY_STEP:MY_FIRST;
  myDraw();document.querySelector('#myy '+k+',#mym '+k)?.focus()}
function myDraw(){const top=myBox('myy'),bot=myBox('mym',true),yrs=[...new Set(MYL.map(myY))],list=MYV.y?MYL.filter(x=>myY(x)===MYV.y):MYL.slice(0,MYV.n);
  $('#mys').innerHTML=list.map((x,i)=>(i&&myY(x)!==myY(list[i-1])?`<tr class="yr"><td colspan="4">${+myY(x)}년</td></tr>`:'')+myRow(x)).join('')||'<tr><td colspan="4" class="k em">아직 발송된 정산서가 없습니다. 정산 메일이 발송되면 이곳에서 확인하고 PDF로 저장하실 수 있습니다.</td></tr>';
  if(top){top.hidden=yrs.length<2;top.innerHTML=yrs.length<2?'':['',...yrs].map(y=>`<button type="button" class="ghost" data-yr="${y}" aria-pressed="${MYV.y===y}">${y?y+'년':'최근'}</button>`).join('')}
  if(bot){const on=!MYV.y&&MYL.length>MY_FIRST,rest=MYL.length-MYV.n;bot.hidden=!on;bot.innerHTML=on?`<button type="button" class="ghost" data-more>${rest>0?`더보기 (남은 ${rest}건)`:'접기'}</button>`:''}}
function myReset(){MYL=[];MYV={y:'',n:MY_FIRST};['myy','mym'].forEach(id=>{const d=document.getElementById(id);if(d){d.hidden=true;d.innerHTML=''}})}
async function loadMyStatements0(){myReset();const mq=c=>SB.from('settlements').select(c).eq('status','sent').order('period_month',{ascending:false});const{data,error}=await mq('id,period_month,payable_amount,author_total,snapshot');   /* 발송일 열은 작가 화면에서 뺌(2026-11-02) — index.html 이 갱신되지 않아도 표가 어긋나지 않게 머리글도 여기서 정리 */ const tb=$('#mys').closest('table');if(tb)tb.classList.add('mst');if(tb)tb.querySelectorAll('thead th').forEach(h=>{if(h.textContent.trim()==='발송일')h.remove()});MY={};(data||[]).forEach(x=>MY[x.id]=x);const tr0=(data||[]).map(x=>x.snapshot?.tax_rate).find(v=>typeof v==='number'&&v>=0&&v<=100);if(tr0!==undefined)TAXR=tr0;const sv=await fetchTaxRate();if(sv!==undefined)TAXR=sv;
  if(error){$('#mys').innerHTML=`<tr><td colspan="4" class="bad em">${failHtml('mys','정산서를 불러오지 못했습니다.')}</td></tr>`;return}
  MYL=data||[];myDraw()}
const loadMyStatements=guard('mys','#mys','<tr><td colspan="4" class="k em">불러오는 중…</td></tr>',h=>'<tr><td colspan="4" class="bad em">'+h+'</td></tr>','정산서를 불러오지 못했습니다.',loadMyStatements0);
$('#mys').onclick=e=>{const b=e.target.closest('[data-my],[data-pdf]');if(!b)return;const x=MY[b.dataset.my||b.dataset.pdf];if(!x||!x.snapshot)return;
  if(b.dataset.pdf)return savePdf(x.snapshot,b);
  openLay(stHtml(x.snapshot)+'<div class="row noprint" style="justify-content:flex-end;margin-top:14px"><button class="ghost" id="spr">인쇄</button><button class="ghost" id="spdf">PDF 저장</button></div>');$('#spr').onclick=()=>printSt(x.snapshot);$('#spdf').onclick=ev=>savePdf(x.snapshot,ev.currentTarget)};
