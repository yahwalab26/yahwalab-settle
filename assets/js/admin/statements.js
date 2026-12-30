/* admin/statements.js — 월 정산서
   index.html 또는 core/loader.js의 순서대로 로드(앞 파일의 변수·함수를 뒤 파일이 전역으로 씀). 순서를 바꾸면 깨질 수 있음 */
/* ---------- 월 정산서 (정산서_작가별_템플릿.xlsx 양식) ---------- */
let ST=[];
let SS={};
/* 25일 자동 발송 스위치(app_settings.auto_mail_enabled). 꺼짐이 기본값 */
const autoTxt=()=>{$('#ams').textContent=$('#amc').checked?'켜짐 — 매월 25일(주말·공휴일이면 직전 영업일) 확정된 정산서 중 미발송 건을 보냅니다.':'꺼짐 — 자동 발송하지 않습니다.'};
async function loadTaxRate(){if(!$('#sxw').hidden)return;const v=await fetchTaxRate();if(v===undefined||v===Number($('#sx').value))return;$('#sx').value=v;$('#sxv').textContent=v+'%';if(ST.length)drawSettle()}
async function saveTaxRate(v){const r=await SB.from('app_settings').upsert({key:'withholding_rate',value:v,updated_at:new Date().toISOString()});if(r.error)alert('원천징수율 저장에 실패했습니다. 이 화면에서만 적용되고 작가 화면에는 반영되지 않습니다. ('+r.error.message+')')}
async function loadAuto(){const c=$('#amc'),{data,error}=await SB.from('app_settings').select('value').eq('key','auto_mail_enabled').maybeSingle();
  if(error||!data){c.disabled=true;$('#ams').textContent=error?'설정을 불러오지 못했습니다: '+error.message:'설정 항목이 없습니다.';return}
  c.checked=data.value===true;c.disabled=false;autoTxt()}
/* 시험 발송 대상 선택칸: 확정된 작가만 나열(작품 수 표시). 비워 두면 확정된 첫 번째 작가. 다시 그려도 고른 작가는 유지 */
function fillAmp(L){const s=$('#amp'),cur=s.value,o=L.filter(p=>SS[p.id]&&SS[p.id].status!=='draft');
  s.innerHTML='<option value="">확정된 첫 번째 작가(자동)</option>'+o.map(p=>`<option value="${p.id}">${esc([...p.pens].join(' · '))} · 작품 ${p.W.length}개</option>`).join('');
  if(o.some(p=>p.id===cur))s.value=cur}
$('#amt').onclick=async()=>{const b=$('#amt'),sel=$('#amp').value,x=sel?SS[sel]:Object.values(SS).find(v=>v.status!=='draft'),m=monVal('#sm')+'-01';
  if(!x||x.status==='draft')return alert('이 달에 확정된 정산서가 없습니다. 먼저 정산서를 확정해 주세요.');
  b.disabled=true;const r=await call({action:'send_test_statement',person_id:x.person_id,month:m});b.disabled=false;
  if(r.error)return alert(r.error);const who=[...((buildSt().find(q=>q.id===x.person_id)||{pens:[]}).pens)].join(' · ')||'-';alert(`${r.data.to} 로 시험 발송했습니다. 대상 작가: ${who}. 이 작가의 확정 정산서로 만든 PDF이며, 작가에게는 발송되지 않았습니다.`)};
$('#amc').onchange=e=>{if(IS_B){e.target.checked=!e.target.checked;return alert(B_MSG)}const c=e.target,want=c.checked;c.checked=!want;
  const save=async()=>{const r=await SB.from('app_settings').upsert({key:'auto_mail_enabled',value:want,updated_at:new Date().toISOString()});closeLay();if(r.error)return alert('저장 실패: '+r.error.message);c.checked=want;autoTxt()};
  confirmLay(want?{title:'자동 발송 켜기',danger:false,body:'<p style="margin:0">매월 25일(주말·공휴일이면 직전 영업일)에 확정된 정산서 중 아직 발송하지 않은 건을 작가 메일로 자동 발송합니다.</p>',ok:'켜기',onOk:save}:{title:'자동 발송 끄기',danger:false,body:'<p style="margin:0">자동 발송을 중지합니다. 수동 메일 발송은 그대로 사용할 수 있습니다.</p>',ok:'끄기',onOk:save})};
async function loadSettle(){const m=$('#sm');monVal('#sm');loadAuto();loadTaxRate();$('#sl').innerHTML='<tr><td colspan="7" class="k em">불러오는 중…</td></tr>';
  const[a,b]=await Promise.all([SB.rpc('admin_statement',{p_month:m.value+'-01'}),SB.from('settlements').select('id,person_id,status,author_total,payable_amount,carry_in,carry_out,confirmed_at,sent_at').eq('period_month',m.value+'-01'),ensurePeople().catch(e=>dbg('작가 실명 불러오기',e))]);
  if(a.error){reportErr('정산서 조회',a.error.message);return $('#sl').innerHTML=`<tr><td colspan="7" class="bad em">${esc(a.error.message)}</td></tr>`}
  ST=a.data||[];SS={};(b.data||[]).forEach(x=>SS[x.person_id]=x);CARRY=await loadCarry(m.value+'-01');if(!PLOADED)await loadPeople();drawSettle()}
/* (다) 사람 합계를 소수까지 정확히 더한 뒤 한 번만 절사(정산월 >= FLOOR_FROM). 작품 행은 소수부 큰 순 1원 보정으로 합을 맞춤. 기준 구현·시험: 스킬 scripts/settle_math.js floorSum */
const FLOOR_FROM='2026-11';
/* 마이너스 이월 공제(M3). 작가 정산액 A 에서 전월까지 이월된 마이너스(cin)를 먼저 빼고, 남은 금액이 양수일 때만 원천징수·지급. 0 이하면 지급 0·차액은 다음 달로 이월(cout).
   cin = 같은 사람의 가장 최근 이전 달 확정·발송 행의 carry_out (과거 확정분은 다시 계산하지 않고 저장값만 읽음). 기준 구현·시험: 스킬 scripts/settle_math.js applyCarry */
let CARRY={cin:{},draft:{},later:{},gap:'',err:''};
const applyCarry=(A,ci,tf)=>{if(!Number.isSafeInteger(A)||!Number.isSafeInteger(ci)||ci<0)throw new Error('applyCarry: 정수 아님 또는 이월액<0');const b=A-ci;if(b<=0)return{base:b,tax:0,pay:0,carryOut:b<0?-b:0};const tax=tf(b),pay=b-tax;if(!Number.isSafeInteger(tax)||tax<0||pay<0)throw new Error('applyCarry: 세금 이상('+tax+')');return{base:b,tax,pay,carryOut:0}};
async function pageRows(q){const o=[];for(let i=0;;i+=1000){const r=await q(i,i+999);if(r.error)throw r.error;const d=r.data||[];o.push(...d);if(d.length<1000)return o}}
async function loadCarry(m){const C={cin:{},draft:{},later:{},gap:'',err:''};
  try{const E=await pageRows((a,b)=>SB.from('settlements').select('person_id,period_month,status,carry_out').lt('period_month',m).order('period_month').order('id').range(a,b)),
    Lt=await pageRows((a,b)=>SB.from('settlements').select('person_id').gt('period_month',m).in('status',['confirmed','sent']).order('id').range(a,b)),ms=new Set();
    E.forEach(r=>{const k=String(r.period_month).slice(0,7);ms.add(k);if(r.status==='confirmed'||r.status==='sent')C.cin[r.person_id]=Number(r.carry_out||0);else C.draft[r.person_id]=k});   /* 오름차순이라 마지막 값 = 가장 최근 이전 달 */
    Lt.forEach(r=>C.later[r.person_id]=1);
    if(ms.size){const f=[...ms].sort()[0],mm=m.slice(0,7);for(let y=+f.slice(0,4),mo=+f.slice(5,7);;){const k=y+'-'+String(mo).padStart(2,'0');if(k>=mm)break;if(!ms.has(k)){C.gap=k;break}mo++;if(mo>12){mo=1;y++}}}}   /* 첫 정산 달~전월 사이에 정산 행이 하나도 없는 달 = 건너뛴 달 */
  catch(e){C.err=String((e&&e.message)||e)}return C}
function floorSum(aus){const S=aus.map(x=>Math.round(Number(x)*1e6)),A=Math.floor(S.reduce((t,x)=>t+x,0)/1e6),R=S.map((s,i)=>({i,a:Math.floor(s/1e6),f:((s%1e6)+1e6)%1e6}));let d=A-R.reduce((t,r)=>t+r.a,0);R.slice().sort((x,y)=>y.f-x.f||y.i-x.i).forEach(r=>{if(d>0){R[r.i].a+=1;d--}});return{A,a:R.map(r=>r.a)}}
function buildSt(){const P={},seen={},FL=(($('#sm')||{}).value||'')>=FLOOR_FROM;
  ST.forEach(r=>{const p=P[r.person_id]??={id:r.person_id,pens:new Set(),pz:new Set(),W:{}};const hs=Number(r.gross)||Number(r.net)||Number(r.quantity)||Number(r.author_amt);(hs?p.pens:p.pz).add(r.pen_name);
    const w=p.W[r.work_id]??={id:r.work_id,t:r.title,rd:r.release_date,pl:{},gross:0,net:0,au:0,nr:0,pn:new Set()};if(hs)w.pn.add(r.pen_name);w.au+=Number(r.author_amt);w.nr+=Number(r.no_rate);
    const k=r.person_id+r.work_id+r.platform_code;if(seen[k])return;seen[k]=1;       // 같은 사람의 필명 여러 개가 한 작품에 연결된 경우 판매는 한 번만 집계
    w.pl[r.platform_code]={q:Number(r.quantity),lp:Number(r.list_price||0),g:Number(r.gross),n:Number(r.net)};w.gross+=Number(r.gross);w.net+=Number(r.net)});
  const tr=Number($('#sx').value||0)/100;
  return Object.values(P).map(p=>{if(!p.pens.size)p.pz.forEach(x=>p.pens.add(x));const W0=Object.values(p.W);W0.forEach(w=>{const k=Object.keys(w.pl),fl=()=>{const f=ORD.map(c=>w.pl[c]).concat(k.map(c=>w.pl[c])).find(x=>x&&x.lp>0);if(f)k.forEach(c=>{if(!(w.pl[c].lp>0))w.pl[c].lp=f.lp})};fl();k.forEach(c=>{const x=w.pl[c];if(!(x.lp>0)&&x.q>0&&x.g>0)x.lp=Math.round(x.g/x.q)});fl()});   /* 정가 칸이 없는 플랫폼 파일(조아라 등)은 같은 작품의 다른 플랫폼 정가로 표시 — 표시용, 금액 계산에 쓰지 않음 */
  const fa=FL?floorSum(W0.map(w=>w.au)).a:null,W=W0.map((w,i)=>{const a=fa?fa[i]:Math.round(w.au);return{...w,a,ded:w.net-a,rate:w.net?a/w.net:0}});
    const net=sum(W,'net'),A=sum(W,'a'),rt=Number($('#sx').value||0),ci=CARRY.cin[p.id]||0,c=Number.isSafeInteger(A)&&Number.isSafeInteger(ci)&&ci>=0?applyCarry(A,ci,x=>taxOf(x,rt)):{tax:taxOf(A,rt),pay:A-taxOf(A,rt),carryOut:0};return{...p,W,gross:sum(W,'gross'),net,A,ded:net-A,tax:c.tax,pay:c.pay,cin:ci,cout:c.carryOut,nr:sum(W,'nr'),name:((DEC[p.id]||{}).legal_name)||((PEOPLE.find(x=>x.id===p.id)||{}).name_masked)||''}}).sort((a,b)=>[...a.pens][0].localeCompare([...b.pens][0],'ko'))}
function drawSettle(){const L=buildSt();
  $('#sl').innerHTML=(L.some(p=>p.nr)?`<tr><td colspan="7" class="bad em">⚠ 정산율을 알 수 없는 판매가 있습니다(계약 비율 미설정 또는 교보문고 B2C·B2BC 외 채널). 해결 전에는 해당 정산서를 확정할 수 없습니다.</td></tr>`:'')+L.map(p=>{const x=SS[p.id],ok=x&&x.status!=='draft',chg=ok&&(Number(x.author_total)!==p.A||Number(x.payable_amount)!==p.pay);
    const sent=x&&x.status==='sent',stt=ok?`<span class="ok">${sent?'확정 · 메일 발송':'확정'}</span>${chg?' <span class="bad">확정 후 변경됨</span>':''}<br><span class="k">${(x.confirmed_at||'').slice(0,10)}${sent&&x.sent_at?' · 발송 '+x.sent_at.slice(0,10):''}</span>`:'<span class="k">미확정</span>';
    return `<tr><td><button class="lnk" data-sp="${p.id}">${esc([...p.pens].join(' · '))}</button>${p.nr?`<br><span class="bad" style="font-size:12px">정산율 확인 필요 ${p.nr}건</span>`:''}${crossCheck([p],Number($('#sx').value||0)).length?'<br><span class="bad" style="font-size:12px">금액 검증 불일치 — 확정할 수 없습니다</span>':''}${p.cin>0||p.cout>0?`<br><span class="k" style="font-size:12px">이월 공제${p.cin>0?' · 전월 이월 '+won1(p.cin)+' 차감':''}${p.cout>0?' · 다음 달로 이월 '+won1(p.cout):''}</span>`:''}</td><td class="r">${won1(p.net)}</td><td class="r">${won1(p.A)}</td><td class="r hm">${won1(p.tax)}</td><td class="r"><b>${won1(p.pay)}</b></td><td class="r hm">${won1(p.ded)}</td><td class="cc">${stt}<br><button class="ghost" data-sc="${p.id}">${ok?'재확정':'확정'}</button>${ok?`<button class="ghost" data-su="${p.id}">취소</button><button class="ghost" data-sm="${p.id}">${sent?'메일 재발송':'메일 발송'}</button>`:''}</td></tr>`}).join('')||'<tr><td colspan="7" class="k em">이 달에 정산할 판매 내역이 없습니다.</td></tr>';
  $('#slf').innerHTML=L.length?`<tr><td><b>합계 (${L.length}명)</b></td><td class="r"><b>${won1(sum(L,'net'))}</b></td><td class="r"><b>${won1(sum(L,'A'))}</b></td><td class="r hm"><b>${won1(sum(L,'tax'))}</b></td><td class="r"><b>${won1(sum(L,'pay'))}</b></td><td class="r hm"><b>${won1(sum(L,'ded'))}</b></td><td></td></tr>`:'';fillAmp(L)}
$('#sm').onchange=loadSettle;
$('#sx').oninput=()=>{if(ST.length)drawSettle()};
$('#sxe').onclick=()=>{const on=$('#sxw').hidden;$('#sxw').hidden=!on;$('#sxv').hidden=on;$('#sxe').textContent=on?'적용':'수정';if(!on){const v=Number($('#sx').value);if(!(v>=0&&v<=100)){$('#sx').value='3.3'}$('#sxv').textContent=Number($('#sx').value)+'%';drawSettle();saveTaxRate(Number($('#sx').value))}};
$('#sl').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.sp)openStatement(b.dataset.sp);if(b.dataset.sc)confirmSt([b.dataset.sc]);if(b.dataset.su)unconfirmSt(b.dataset.su);if(b.dataset.sm)mailSt(b.dataset.sm)};
$('#sca').onclick=()=>confirmSt(buildSt().map(p=>p.id));
/* ---------- 플래너용 복사: 플랫폼별 총 정산액·출판사 공제(=총 정산액 − 작가 정산액)를 플래너 '한 번에 붙여넣기' 형식으로 복사. 읽기 전용(DB 변경 없음) ---------- */
function plannerLines(rows,m){const P={},seen={};let nr=0;
  rows.forEach(r=>{const c=r.platform_code,p=P[c]??={net:0,au:0};p.au+=Number(r.author_amt||0);nr+=Number(r.no_rate||0);
    const k=r.person_id+r.work_id+c;if(seen[k])return;seen[k]=1;p.net+=Number(r.net||0)});   /* buildSt 와 같은 규칙: 판매는 사람·작품·플랫폼당 한 번만 */
  const o=c=>{const i=ORD.indexOf(c);return i<0?99:i},cs=Object.keys(P).sort((a,b)=>o(a)-o(b)),pub=c=>Math.round(P[c].net-P[c].au);
  return{lines:cs.filter(c=>P[c].net||P[c].au).map(c=>`${m} ${PN[c]||c} ${Math.round(P[c].net)} ${pub(c)}`),net:Math.round(cs.reduce((a,c)=>a+P[c].net,0)),pub:cs.reduce((a,c)=>a+pub(c),0),nr}}
$('#spl').onclick=async()=>{const m=monVal('#sm');if(!ST.length)return alert('이 달에 정산할 판매 내역이 없습니다.');
  const r=plannerLines(ST,m),txt=r.lines.join('\n'),L=buildSt(),sn=sum(L,'net'),sd=sum(L,'ded');
  const info=`${m} 플랫폼 ${r.lines.length}곳\n총 정산액 ${won1(r.net)} · 출판사 공제 ${won1(r.pub)}\n(정산 화면 합계: ${won1(sn)} · ${won1(sd)}${r.net===Math.round(sn)&&Math.abs(r.pub-sd)<=L.length+10?'':' — 차이가 있으니 확인하세요'})`+(r.nr?`\n⚠ 정산율 확인 필요 ${r.nr}건(계약 비율 또는 교보 채널): 출판사 공제가 실제보다 크게 나올 수 있습니다.`:'');
  let ok=false;try{await navigator.clipboard.writeText(txt);ok=true}catch(e){dbg('플래너용 복사',e)}
  if(ok)alert('복사했습니다. 플래너 매출 탭의 \'한 번에 붙여넣기\'에 붙여넣으세요.\n\n'+info);else prompt('자동 복사가 안 됩니다. 아래 내용을 직접 복사해 플래너에 붙여넣으세요.\n'+info,txt)};
