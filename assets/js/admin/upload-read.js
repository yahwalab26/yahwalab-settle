/* admin/upload-read.js — 파일 읽기(엑셀·CSV 해석)
   index.html 또는 core/loader.js의 순서대로 로드(앞 파일의 변수·함수를 뒤 파일이 전역으로 씀). 순서를 바꾸면 깨질 수 있음 */
/* ---------- 파일 읽기 ---------- */
function parseCSV(t){const R=[];let r=[],f='',i=0,n=t.length;
  while(i<n){
    if(t[i]=='"'){i++;f='';while(i<n){if(t[i]=='"'){if(t[i+1]=='"'){f+='"';i+=2}else{i++;break}}else f+=t[i++]}}
    else{f='';while(i<n&&t[i]!=','&&t[i]!='\n'&&t[i]!='\r')f+=t[i++]}
    r.push(f);
    if(t[i]==','){i++;if(i>=n||t[i]=='\n'||t[i]=='\r')r.push('');continue}
    if(t[i]=='\r')i++;if(t[i]=='\n')i++;R.push(r);r=[]}
  if(r.length)R.push(r);return R}
const decode=b=>{try{return new TextDecoder('utf-8',{fatal:true}).decode(b).replace(/^\uFEFF/,'')}catch{return new TextDecoder('euc-kr').decode(b)}};
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');

const hn=v=>c(v).replace(/\s+/g,'');   // 열 이름 비교용: 공백 제거(예: '전자책 ISBN' = '전자책ISBN') — 저장하는 raw의 열 이름은 원본 그대로
const HE={lt:'<',gt:'>',amp:'&',quot:'"',apos:"'",nbsp:' '};
/* 저자명 정리: HTML 기호(&lt;저&gt;) 풀기 → <저>·(저)·[글]·〈그림〉·끝의 ' 저' 같은 역할 표시 제거. 여러 명은 쉼표·세미콜론으로 나눠 ', '로 잇는다 */
const au=v=>{let s=c(v);for(let i=0;i<2&&/&(?:lt|gt|amp|quot|apos|nbsp|#\d+);/.test(s);i++)s=s.replace(/&(?:(lt|gt|amp|quot|apos|nbsp)|#(\d+));/g,(m,k,d)=>d?String.fromCharCode(+d):HE[k]);
  return s.split(/\s*[,;，；]\s*/).map(x=>x.replace(/\s*[<＜〈《(（\[［【]\s*(?:저자?|글|그림|글\s*[\/·]\s*그림|지음|옮김|역자?|공저|편저?|감수|엮음|원작|작가)\s*[>＞〉》)）\]］】]\s*/g,' ').replace(/\s+(?:저|지음)$/,'').trim()).filter(Boolean).join(', ')};

const num=v=>{const s=c(v).replace(/,/g,'');if(s==='')return null;const n=Number(s);if(isNaN(n))throw `숫자가 아님: ${s}`;return Math.round(n)};
const tt=v=>{const s=c(v),m=s.match(/^=T\("([\s\S]*)"\)$/);return m?m[1].replace(/""/g,'"'):s};   // 리디북스 파일의 =T("…") 텍스트 보호 표기 풀기
const isbn=v=>c(v).replace(/^=T\("?/,'').replace(/"?\)$/,'').replace(/\.0$/,'');
function dt(v){let y,mo,d,h=0,mi=0,s=0;
  if(typeof v==='number'){const D=new Date(Math.round((v-25569)*864e5));[y,mo,d,h,mi,s]=[D.getUTCFullYear(),D.getUTCMonth()+1,D.getUTCDate(),D.getUTCHours(),D.getUTCMinutes(),D.getUTCSeconds()]}
  else{const m=c(v).match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);if(!m)throw `날짜 형식 오류: ${c(v)}`;
    [y,mo,d]=[+m[1],+m[2],+m[3]];h=+(m[4]||0);mi=+(m[5]||0);s=+(m[6]||0)}
  const p=x=>String(x).padStart(2,'0'),date=`${y}-${p(mo)}-${p(d)}`;
  return{ts:`${date}T${p(h)}:${p(mi)}:${p(s)}+09:00`,date,month:`${y}-${p(mo)}-01`}}

function detect(rows){for(let i=0;i<Math.min(rows.length,10);i++){const h=rows[i].map(hn),H=k=>h.includes(hn(k));
  if(H('기준일')&&H('도서 ID')&&H('판매액')&&H('정산액'))return['ridi',i];     // 리디북스 판매내역조회(일·도서별 집계)
  if(H('판매/취소일시')&&H('ItemId'))return['aladin',i];
  if(H('출판사정산액')&&H('판매서점'))return['yes24',i];
  if(H('작품코드')&&H('권차')&&H('구매/환불')&&H('정산금액(원)'))return['joara',i];     // 조아라 정산 상세리스트(건별 구매·환불, 일 단위)
  if(H('정산대상금액')&&H('판매유형')&&H('판매처'))return['bookcube',i];
  if(H('판매기간')&&(H('판매금액')||H('정산대상판매가총액')))return['kyobo',i]}return[null,0]}

function parse(rows,p,hi){
  const h=rows[hi].map(c),hz=rows[hi].map(hn),g=(r,k)=>r[hz.indexOf(hn(k))],L=[],E=[],W=[];let total=null,rm=0,rx='';
  /* 필수 열이 없으면 빈 값이 0원으로 등록될 수 있으므로 여기서 멈춘다(열 이름은 공백 무시) */
  const kn=p==='kyobo'&&hz.includes('정산대상판매가총액'),kg=kn?'정산대상판매가총액':'판매금액';   // 교보 정산액 포함 양식
  const REQ={yes24:['서점판매가','출판사정산액','판매구분','판매일','전자책ISBN'],aladin:['판매가','정산액','판매형태','ISBN'],kyobo:kn?['판매수량','정산액','epubisbn']:['판매수량','판매금액']}[p]||[],miss=REQ.filter(k=>!hz.includes(hn(k)));
  if(miss.length)return{L:[],E:[`필수 열을 찾지 못했습니다: ${miss.join(', ')} — 판매처 파일 양식이 바뀌었는지 확인해 주세요.`],W,total:null};
  rows.slice(hi+1).forEach((r,n)=>{
    if(!r.some(x=>c(x)!==''))return;
    const raw={};h.forEach((k,i)=>{const v=c(r[i]);if(k&&v!=='')raw[k]=v});
    try{
      if(p==='bookcube'){const t=c(g(r,'제목')).replace(/\s+/g,' ');if(['합계','총계','계'].includes(t))return;if(!t)throw '제목 없음';
        const q=num(g(r,'부수')),gr=num(g(r,'판매액')),nt=num(g(r,'정산액'));if(q==null||gr==null||nt==null)throw '부수 · 판매액 · 정산액 중 빈 값이 있습니다';const rf=q<0||gr<0||nt<0;
        L.push({isbn:'t:'+t,title:t,author:au(g(r,'저자')),granularity:'transaction',line_type:rf?'refund':'sale',agg:true,channel:c(g(r,'판매처')),sale_method:c(g(r,'판매유형')),
          quantity:q,list_price:num(g(r,'정가')),sale_price:q?Math.round(Math.abs(gr)/Math.abs(q)):null,gross_amount:gr,net_amount:nt,raw});return}
      if(p==='joara'){if(['합계','총계','계'].includes(c(r[0])))return;const t=c(g(r,'작품명')).replace(/\s+/g,' ');if(['합계','총계','계'].includes(t))return;if(!t)throw '작품명 없음';
        const f=c(g(r,'구매/환불'));if(f!=='구매'&&!/환불|취소/.test(f))throw `알 수 없는 구매/환불: ${f}`;
        const rf=f!=='구매',gr=num(g(r,'판매금액(원)')),nt=num(g(r,'정산금액(원)'));if(gr==null||nt==null)throw '판매금액 · 정산금액 중 빈 값이 있습니다';
        if(!gr&&!nt)return;                                                                   // 0원(무료·이벤트) 행은 건너뜀
        if(Math.abs(nt)>Math.abs(gr)*1.01)throw `정산금액(${nt})이 판매금액(${gr})보다 큽니다 — 파일 양식을 확인하세요`;
        const day=dt(g(r,'판매일')),q=rf?-1:1,sp=Math.abs(gr);
        L.push({isbn:'t:'+t,title:t,author:au(g(r,'작가명')),granularity:'transaction',agg:true,line_type:rf?'refund':'sale',sold_at:day.ts,sale_date:day.date,sale_month:day.month,
          channel:'',sale_method:'',quantity:q,list_price:null,sale_price:sp,gross_amount:q*sp,net_amount:q*Math.abs(nt),raw});return}
      if(p==='ridi'){Object.keys(raw).forEach(k=>raw[k]=tt(raw[k]));const t=tt(g(r,'제목')).replace(/\s+/g,' ');
        if(!t){if(c(g(r,'도서 ID'))===''&&c(g(r,'판매액'))==='')return;throw '제목 없음'}
        const day=dt(g(r,'기준일')),sq=num(g(r,'판매권')),cq=num(g(r,'취소권')),sg=num(g(r,'판매액')),cg=num(g(r,'취소액')),nt=num(g(r,'정산액'));
        if(sq==null||sg==null||nt==null)throw '판매권 · 판매액 · 정산액 중 빈 값이 있습니다';
        if(!sq&&!cq&&!sg&&!cg&&!nt)return;                                                    // 실적 없는 행은 건너뜀
        const q=sq-Math.abs(cq||0),gr=sg-Math.abs(cg||0);                                     // 판매에서 취소를 뺀 순수 판매(취소는 절댓값으로 차감)
        if(gr>0&&nt>gr*1.01)throw `정산액(${nt})이 판매액(${gr})보다 큽니다 — 파일 양식을 확인하세요`;
        const iv=isbn(g(r,'전자책ISBN13'))||isbn(g(r,'종이책ISBN13')),rf=q<0||gr<0||nt<0;
        L.push({isbn:/^\d{13}$/.test(iv)?iv:'t:'+t,title:t,author:au(tt(g(r,'저자'))),pub:tt(g(r,'출판사')),granularity:'transaction',agg:true,line_type:rf?'refund':'sale',
          sold_at:day.ts,sale_date:day.date,sale_month:day.month,channel:c(g(r,'판매처')),sale_method:'',quantity:q,list_price:num(g(r,'전자책정가')),
          sale_price:q?Math.round(Math.abs(gr)/Math.abs(q)):null,gross_amount:gr,net_amount:nt,raw});return}
      if(p==='kyobo'){const rv=g(r,'판매기간'),per=c(rv);
        if(per==='합계'){total=num(g(r,kn?'정산액':'판매금액'));return}
        const day=typeof rv==='number'||/^\d{4}[-./]\d{1,2}[-./]\d{1,2}/.test(per)?dt(rv):null;       // 새 양식: 날짜(엑셀 날짜값) → 일 단위
        if(!day&&!/^\d{4}-\d{2}$/.test(per))throw `판매기간 형식 오류: ${per}`;                         // 예전 양식: 2026-09 → 월 단위
        const gr=num(g(r,kg)),nt=kn?num(g(r,'정산액')):null;if(num(g(r,'판매수량'))==null||gr==null||(kn&&nt==null))throw `판매수량 · ${kg}${kn?' · 정산액':''} 중 빈 값이 있습니다`;
        L.push({isbn:isbn(g(r,'epub isbn')),title:c(g(r,'상품명')),author:au(g(r,kn?'저자':'저자명')),pub:c(g(r,'출판사')),line_type:'sale',
          ...(day?{granularity:'transaction',agg:true,sold_at:day.ts,sale_date:day.date,sale_month:day.month}:{granularity:'monthly',sale_date:null,sale_month:per+'-01'}),
          channel:c(g(r,'판매채널')),sale_method:c(g(r,'판매방식')),quantity:num(g(r,'판매수량')),list_price:num(g(r,'정가')),
          sale_price:num(g(r,'판매가')),gross_amount:gr,net_amount:nt,raw});return}
      let refund,when,orig=null,list,sale,net,ik,title;
      if(p==='aladin'){const f=c(g(r,'판매형태'));if(f!=='판매'&&f!=='대여'&&f!=='취소')throw `알 수 없는 판매형태: ${f}`;   // 대여(이벤트 기간 등)는 판매와 같은 1건 판매로 처리
        refund=f==='취소';when=dt(g(r,'판매/취소일시'));if(c(g(r,'원주문일시'))!=='')orig=dt(g(r,'원주문일시')).ts;
        list=g(r,'정가');sale=g(r,'판매가');net=g(r,'정산액');ik=g(r,'ISBN');title=g(r,'제목')}
      else{const f=c(g(r,'판매구분')),rf=c(g(r,'환불일'));refund=rf!==''||/환불|취소/.test(f);
        if(!refund&&f!=='구매')throw `알 수 없는 판매구분: ${f}`;
        when=dt(refund&&rf!==''?g(r,'환불일'):g(r,'판매일'));if(refund&&c(g(r,'판매일'))!=='')orig=dt(g(r,'판매일')).ts;
        list=g(r,'출판사판매가');sale=g(r,'서점판매가');net=g(r,'출판사정산액');ik=g(r,'전자책ISBN');title=g(r,'도서명')}
      if(c(sale)==='')throw '판매가가 비어 있습니다';
      const q=refund?-1:1,sp=Math.abs(num(sale)),nt=num(net);if(nt==null)throw '정산액 없음';
      const rt=num(g(r,'원가율'));if(rt!=null&&sp>0&&Math.abs(Math.abs(nt)-sp*rt/100)>1){rm++;if(!rx)rx=`${c(title)} · 판매가 ${won(sp)} × 원가율 ${rt}% ≠ 정산액 ${won(Math.abs(nt))}`}
      L.push({isbn:isbn(ik),title:c(title),author:au(g(r,'저자명')),granularity:'transaction',line_type:refund?'refund':'sale',sold_at:when.ts,sale_date:when.date,
        sale_month:when.month,original_sold_at:orig,quantity:q,list_price:num(list),sale_price:sp,gross_amount:q*sp,net_amount:q*Math.abs(nt),raw});
    }catch(e){E.push(`${hi+n+2}행: ${e}`)}});
  if(p==='kyobo'&&total!=null){const s=L.reduce((a,l)=>a+(kn?l.net_amount:l.gross_amount),0);if(s!==total)E.push(`합계 불일치: 행 합 ${won(s)} ≠ 파일의 합계 ${won(total)}`)}
  L.forEach((l,i)=>{if(!/^\d{13}$/.test(l.isbn)&&!/^t:./.test(l.isbn))E.push(`ISBN 인식 실패: "${l.isbn}" (${l.title})`)});
  if(rm)W.push(`정산액이 '판매가 × 원가율'과 1원 넘게 다른 행이 ${rm}건 있습니다. 예: ${rx}`);
  return{L,E,W,total}}
