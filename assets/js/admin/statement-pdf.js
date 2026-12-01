/* admin/statement-pdf.js — 정산서 PDF 생성
   index.html 또는 core/loader.js의 순서대로 로드(앞 파일의 변수·함수를 뒤 파일이 전역으로 씀). 순서를 바꾸면 깨질 수 있음 */
/* ---------- 정산서 PDF 생성(브라우저): 정산서를 이미지로 그려 A4 PDF로 만든 뒤 메일에 첨부 ---------- */
async function mailPdf(pid,m,S){const pdf=await makePdf(S);return call({action:'send_statement_mail',person_id:pid,month:m,pdf,filename:fname(S)+'.pdf'})}
function mailSt(pid){const p=buildSt().find(x=>x.id===pid),x=SS[pid],m=monVal('#sm')+'-01';if(!p||!x||x.status==='draft')return alert('확정된 정산서만 메일을 보낼 수 있습니다.');
  if(Number(x.author_total)!==p.A||Number(x.payable_amount)!==p.pay)return alert('확정 후 금액이 변경되었습니다. 먼저 재확정한 뒤 메일을 발송해 주세요.');
  const sent=x.status==='sent';
  confirmLay({title:sent?'정산 메일 재발송':'정산 메일 발송',danger:false,body:`<p style="margin:0"><b>${esc([...p.pens].join(' · '))}</b> 작가님께 ${m.slice(0,7)} 정산서 확정 안내 메일을 ${sent?'다시 ':''}발송합니다.<br>정산서 PDF를 첨부해 발송합니다(PDF에는 정산 금액이 포함됩니다).${sent?`<br><span class="bad">${(x.sent_at||'').slice(0,10)}에 이미 발송했습니다.</span>`:''}</p>`,ok:sent?'재발송':'발송',onOk:async()=>{
    openLay('<p class="k">정산서 PDF 생성·메일 발송 중…</p>');let r;try{const{data:sn,error:se}=await SB.from('settlements').select('snapshot').eq('id',x.id).single();if(se||!sn?.snapshot)throw '확정된 정산서를 불러오지 못했습니다.';const sc=snapCheck(sn.snapshot);if(sc.length)throw '확정된 정산서의 금액 검증이 맞지 않아 발송을 중단했습니다.\n'+sc.slice(0,5).join('\n');r=await mailPdf(pid,m,sn.snapshot)}catch(e){closeLay();return alert(String(e.message||e))}
    closeLay();if(r.error)return alert(r.error);alert(`${r.data.to} 로 발송했습니다.`);loadSettle()}})}
function confirmSt(ids){const L=buildSt().filter(p=>ids.includes(p.id)),m=monVal('#sm')+'-01',bad=L.filter(p=>p.nr);
  if(!L.length)return alert('확정할 정산서가 없습니다.');
  const ck=crossCheck(L,Number($('#sx').value||0));if(ck.length)return alert('금액 검증에서 서로 맞지 않는 값이 있어 확정할 수 없습니다. 아래 내용을 개발 담당에게 알려 주세요.\n'+ck.slice(0,8).join('\n'));
  if(bad.length)return alert(`계약 비율이 설정되지 않은 판매가 있어 확정할 수 없습니다.\\n${bad.map(p=>[...p.pens][0]+' ('+p.nr+'건)').join(', ')}\\n작품 상세에서 계약 비율을 먼저 입력하세요.`);
  if(CARRY.err)return alert('이월 정보를 불러오지 못해 확정할 수 없습니다. 정산 화면을 새로 열어 다시 시도해 주세요. ('+CARRY.err+')');
  if(CARRY.gap)return alert(CARRY.gap+' 정산이 없는 달이 있어 이월 공제를 계산할 수 없습니다. 이전 달부터 순서대로 확정해 주세요.');
  const dr=L.filter(p=>CARRY.draft[p.id]);if(dr.length)return alert('이전 달 정산이 미확정(확정 취소) 상태인 작가가 있어 확정할 수 없습니다. 이전 달을 먼저 다시 확정해 주세요. / '+dr.map(p=>[...p.pens][0]+' ('+CARRY.draft[p.id]+')').join(', '));
  const lt=L.filter(p=>CARRY.later[p.id]&&p.cout!==Number((SS[p.id]||{}).carry_out||0));if(lt.length)return alert('이미 확정된 다음 달 정산이 있어, 다음 달로 넘기는 이월액이 달라지는 확정은 할 수 없습니다. / '+lt.map(p=>[...p.pens][0]).join(', '));
  const cv=L.filter(p=>p.cin>0||p.cout>0);if(cv.length)return alert('이월 공제가 걸린 작가는 정산서에 이월 공제 내역을 표시하는 기능(M4)이 반영되기 전에는 확정하지 마세요. / '+cv.map(p=>[...p.pens][0]+' (전월 이월 '+won1(p.cin)+' · 다음 달 이월 '+won1(p.cout)+')').join(', '));
  const over=L.some(p=>SS[p.id]&&SS[p.id].status!=='draft');
  confirmLay({title:'정산서 확정',danger:false,body:`<p style="margin:0">${m.slice(0,7)} 정산서 <b>${L.length}명</b>을 확정합니다.<br>확정만 하며 <b>메일은 발송되지 않습니다</b>. 작가 화면에는 <b>정산 메일을 발송한 뒤부터</b> 정산서가 보입니다(정산 화면의 '메일 발송' 버튼 또는 25일 자동 발송).<br>원천징수율 <b>${$('#sx').value}%</b> 기준으로 저장됩니다.${over?'<br><span class="bad">이미 확정된 정산서는 현재 값으로 덮어씁니다.</span>':''}${L.some(p=>SS[p.id]&&SS[p.id].status==='sent')?'<br><span class="bad">메일을 이미 발송한 정산서는 재확정하면 작가 화면에서 숨겨지며, 메일을 다시 발송해야 다시 보입니다.</span>':''}</p>`,ok:'확정',onOk:async()=>{
    for(const p of L){const row={person_id:p.id,period_month:m,status:'confirmed',gross_total:p.gross,net_total:p.net,author_total:p.A,deduction:p.ded,tax_amount:p.tax,payable_amount:p.pay,carry_in:p.cin||0,carry_out:p.cout||0,tax_rate:Number($('#sx').value),snapshot:mkSnap(p),confirmed_at:new Date().toISOString()},x=SS[p.id];
      const r=x?await SB.from('settlements').update(row).eq('id',x.id):await SB.from('settlements').insert(row);if(r.error){alert('확정 실패: '+r.error.message);break}}
    closeLay();loadSettle()}})}
function unconfirmSt(pid){const x=SS[pid];confirmLay({title:'확정 취소',body:'<p style="margin:0">작가 화면에서 이 정산서가 보이지 않게 됩니다. 확정한 내용은 유지되지 않고 미확정 상태로 돌아갑니다.</p>',ok:'확정 취소',onOk:async()=>{const r=await SB.from('settlements').update({status:'draft',confirmed_at:null,snapshot:null}).eq('id',x.id);closeLay();if(r.error)alert(r.error.message);loadSettle()}})}
function stRows(p){const m=monVal('#sm');let n=0;const det=[];
  p.W.forEach(w=>{n++;ORD.forEach((c,i)=>{const x=w.pl[c]||{q:0,lp:w.pl[Object.keys(w.pl)[0]]?.lp||0,g:0,n:0};det.push([i?'':n,i?'':w.t,i?'':(w.rd||'').replace(/-/g,'.'),PN[c],x.q,x.lp,x.g,x.n])})});return det}
const mkSnap=p=>({month:monVal('#sm'),tax_rate:Number($('#sx').value||0),tax_rule:Math.abs(Number($('#sx').value||0)-3.3)<1e-9?(LOCAL_MIN>0?'A2':'A'):'',pens:[...p.pens],totals:{gross:p.gross,net:p.net,A:p.A,ded:p.ded,tax:p.tax,pay:p.pay,cin:p.cin||0,cout:p.cout||0},
  works:p.W.map(w=>({t:w.t,gross:w.gross,net:w.net,a:w.a,ded:w.ded,rate:w.rate,pen:[...(w.pn||[])]})),detail:stRows(p),nr:p.nr});
function openStatement(pid){const p=buildSt().find(x=>x.id===pid);if(!p)return;const S=mkSnap(p),[Y,M]=S.month.split('-'),T=S.totals;
  openLay(stHtml(S)+(p.nr?`<p class="bad" style="font-size:13px">계약 비율이 설정되지 않은 판매 ${p.nr}건은 작가 정산액이 0원으로 계산되었습니다. 작품 상세에서 계약 비율을 입력하세요.</p>`:'')+`<div class="row noprint" style="justify-content:flex-end;margin-top:14px"><button class="ghost" id="sxl">엑셀로 저장</button><button class="ghost" id="spr">인쇄 / PDF</button></div>`);
  $('#spr').onclick=()=>printSt(S);
  needXLSX().catch(()=>{});$('#sxl').onclick=async()=>{const a=[[`${Y}년 ${+M}월 정산서`],['작가명',S.pens.join(' · ')],['판매보고 기준',S.month+'-01 ~ '+S.month+'-'+String(new Date(Date.UTC(+Y,+M,0)).getUTCDate()).padStart(2,'0')],['총 정산액',T.net],['출판사 공제액',T.ded],['작가 정산액',T.A],['원천징수율',S.tax_rate/100],['원천징수액',T.tax],['실 지급액',T.pay],[],['작품별 정산'],['번호','작품명','판매금액','총 정산액','작가 비율','공제 비율','작가 정산액','출판사 공제액'],
    ...S.works.map((w,i)=>[i+1,w.t,w.gross,w.net,w.rate,1-w.rate,w.a,w.ded]),['','합계',T.gross,T.net,'','',T.A,T.ded],[],['판매 상세'],['번호','제목','1차 출간일','판매처','판매수량','정가','판매금액','정산액'],...ordDet(S.detail),[],['상세 합계','','','','','',T.gross,T.net]];
    try{await needXLSX()}catch(e){alert(e.message);return}
    const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(a),'정산서');XLSX.writeFile(wb,fname(S)+'.xlsx')}}
