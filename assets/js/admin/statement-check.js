/* admin/statement-check.js — 정산 금액 교차검증(관리자 전용). 화면 금액은 바꾸지 않고, 어긋나면 확정·메일 발송을 막는다.
   index.html 또는 core/loader.js의 순서대로 로드(앞 파일의 변수·함수를 뒤 파일이 전역으로 씀). 순서를 바꾸면 깨질 수 있음
   기준 구현·시험: 스킬 scripts/settle_math.js (taxIndep 는 core/statement-calc.js taxOf 와 별도로 BigInt 로 다시 쓴 식. LOCAL_MIN 정책 상수는 공유) */
const taxIndep=(A,r)=>{if(A>0&&isStd(r)){const i=(BigInt(A)*BigInt(Math.round(r/1.1))/1000n)*10n,l=(i/100n)*10n;return Number(i+(Number(l)<LOCAL_MIN?0n:l))}return Math.floor(A*r/100)},
/* 이월 공제 독립 계산(BigInt): A−이월 > 0 이면 그 금액에 원천징수, 아니면 지급 0·부족분 이월 */
carryIndep=(A,ci,r)=>{const b=BigInt(A)-BigInt(ci);if(b<=0n)return{tax:0,pay:0,cout:Number(-b)};const t=taxIndep(Number(b),r);return{tax:t,pay:Number(b)-t,cout:0}},
crossCheck=(L,rate)=>{const bad=[],ok=Number.isSafeInteger;
  L.forEach(p=>{const nm=p.name||[...(p.pens||[])].join('·')||'?';
    p.W.forEach(w=>{if(![w.net,w.a,w.gross].every(ok))bad.push(`${nm}/${w.t}: 금액이 정수가 아님`);
      if(w.net-w.a!==w.ded)bad.push(`${nm}/${w.t}: 공제액≠총 정산액−작가 정산액`);
      if(w.net>=0?(w.a<0||w.a>w.net):(w.a>0||w.a<w.net))bad.push(`${nm}/${w.t}: 작가 정산액 범위 이상`);
      if(w.segs&&w.segs.length){const s=k=>w.segs.reduce((t,x)=>t+x[k],0);
        if(s('a')!==w.a)bad.push(`${nm}/${w.t}: 기간별 합(${s('a')})≠작품 합(${w.a})`);if(s('net')!==w.net)bad.push(`${nm}/${w.t}: 기간별 총 정산액 합 불일치`);
        w.segs.forEach(x=>{if(x.a+x.ded!==x.net)bad.push(`${nm}/${w.t}: 기간 조각 a+공제≠총 정산액`)})}});
    const sA=p.W.reduce((t,w)=>t+w.a,0),sN=p.W.reduce((t,w)=>t+w.net,0);
    if(sA!==p.A)bad.push(`${nm}: 작품 작가 정산액 합≠작가 정산액`);if(sN!==p.net)bad.push(`${nm}: 작품 총 정산액 합≠총 정산액`);if(p.net-p.A!==p.ded)bad.push(`${nm}: 공제액 합 불일치`);
    const ci=p.cin||0,co=p.cout||0;if(!ok(p.A)||!ok(ci)||ci<0||!ok(co)||co<0){bad.push(`${nm}: 작가 정산액·이월액이 정수가 아니거나 음수`);return}
    const ex=carryIndep(p.A,ci,rate);if(ex.tax!==p.tax)bad.push(`${nm}: 원천징수 독립 계산(${ex.tax})≠화면(${p.tax})`);
    if(ex.pay!==p.pay)bad.push(`${nm}: 실 지급액 독립 계산(${ex.pay})≠화면(${p.pay})`);if(ex.cout!==co)bad.push(`${nm}: 이월액 독립 계산(${ex.cout})≠화면(${co})`);
    if(p.A-ci!==p.tax+p.pay-co)bad.push(`${nm}: 이월 보존(작가 정산액−전월 이월 = 세금+지급−다음 달 이월) 불일치`);if(!ok(p.pay)||p.pay<0)bad.push(`${nm}: 실 지급액 이상(${p.pay})`)});
  const t=k=>L.reduce((a,p)=>a+p[k],0);if(t('net')-t('A')!==t('ded'))bad.push('전체 합계 불일치');return bad},
/* 확정돼 저장된 snapshot 자체가 앞뒤가 맞는지(메일 발송 직전) */
snapCheck=S=>{if(!S||!S.totals||!Array.isArray(S.works))return['정산서 내용이 비어 있음'];const T=S.totals;
  return crossCheck([{name:(S.pens||[]).join('·'),pens:S.pens,W:S.works.map(w=>({t:w.t,gross:w.gross,net:w.net,a:w.a,ded:w.ded,segs:w.segs})),gross:T.gross,net:T.net,A:T.A,ded:T.ded,tax:T.tax,pay:T.pay,cin:Number(T.cin||0),cout:Number(T.cout||0)}],Number(S.tax_rate))};
