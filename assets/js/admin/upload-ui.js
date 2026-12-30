/* admin/upload-ui.js — 업로드 화면
   index.html 또는 core/loader.js의 순서대로 로드(앞 파일의 변수·함수를 뒤 파일이 전역으로 씀). 순서를 바꾸면 깨질 수 있음 */
/* ---------- 업로드 화면 ---------- */
const dz=$('#dz'),fi=$('#file');
let QUE=[],QRES=[],QTOT=0;
function startQ(files){QUE=[...files];QRES=[];QTOT=QUE.length;nextFile()}
function nextFile(){const f=QUE.shift();if(f)return handle(f);fi.value='';$('#prev').innerHTML=QRES.length?`<div class="card ok" style="text-align:left"><b>업로드 처리 결과</b><br>${QRES.map(esc).join('<br>')}</div>`:''}
fi.onchange=()=>fi.files.length&&startQ(fi.files);
dz.ondragover=e=>{e.preventDefault();dz.classList.add('on')};dz.ondragleave=()=>dz.classList.remove('on');
dz.ondrop=e=>{e.preventDefault();dz.classList.remove('on');e.dataTransfer.files.length&&startQ(e.dataTransfer.files)};

async function handle(f){
  $('#prev').innerHTML='<p class="k">파일을 읽는 중…</p>';
  try{const buf=await f.arrayBuffer(),sha=hex(await crypto.subtle.digest('SHA-256',buf));
    if(!/\.csv$/i.test(f.name))await needXLSX();
    const rows=/\.csv$/i.test(f.name)?parseCSV(decode(buf)):(()=>{const wb=XLSX.read(buf,{type:'array'});return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:true,defval:''})})();
    const[p,hi]=detect(rows);if(!p)return await startInfer(rows,f.name,sha);
    const{L,E,W}=parse(rows,p,hi);
    if(p==='bookcube'){S={p,name:f.name,sha,raw:L,lines:[],errs:E,pw:W||[],ps:'',pe:'',dup:0,needDate:true,bc:{mode:'day',val:iso(addD(kst(),-1))}};return await applyBc()}
    const lines=await withKeys(L,p),D=lines.map(l=>l.sale_date||l.sale_month).sort();
    S={p,name:f.name,sha,lines,errs:E,pw:W||[],ps:D[0],pe:D[D.length-1],dup:0};
    if(!E.length&&lines.length)await markDup();
    render()}
  catch(e){QRES.push(`${f.name}: 읽지 못했습니다 (${e.message||e})`);nextFile()}}

const h256=async t=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)));
async function withKeys(L,p){const seen={},out=[],agg={};   // 행 지문: 건별은 "같은 내용의 n번째 행", 월 집계는 (작품·월·채널·방식)
  for(const l of L){
    if(l.granularity==='monthly'||l.agg){const k=l.granularity==='monthly'?[p,l.isbn,l.sale_month,l.channel,l.sale_method].join('|'):[p,l.isbn,l.sale_date,l.channel||'',l.sale_method||'',l.line_type].join('|');
      if(agg[k]){const a=agg[k];a.quantity+=l.quantity;a.gross_amount+=l.gross_amount;if(l.net_amount!=null)a.net_amount=(a.net_amount||0)+l.net_amount}else{agg[k]={...l,_k:k};out.push(agg[k])}}
    else{const b=[p,l.isbn,l.line_type,l.sold_at,l.channel||'',l.sale_method||'',l.sale_price,l.net_amount,l.quantity].join('|');seen[b]=(seen[b]||0)+1;out.push({...l,_k:b+'|'+seen[b]})}}
  for(const l of out){l.row_key=await h256(l._k);delete l._k}return out}
async function markDup(){const s0=S,{data}=await SB.rpc('existing_keys',{p_platform:S.p,p_keys:S.lines.map(l=>l.row_key)});S.have=new Set(data||[]);S.dup=S.lines.filter(l=>S.have.has(l.row_key)).length;
  S.ov=[];S.ovErr=false;try{const o=await findOverlap(s0);if(S===s0)S.ov=o}catch(e){if(S===s0)S.ovErr=true;dbg('겹침 확인',e)}}
/* 같은 판매를 다른 양식으로 다시 올려 행 지문이 달라지면 중복 등록될 수 있다 → 새로 들어갈 행과 같은 플랫폼·날짜(월 단위는 같은 달)에 이미 데이터가 있으면 경고한다(읽기 전용 조회 admin_sales_rows) */
async function findOverlap(s){const NEW=s.lines.filter(l=>!s.have.has(l.row_key));if(!NEW.length)return[];
  const mo=l=>(l.sale_date||l.sale_month||'').slice(0,7),ms=[...new Set(NEW.map(mo))].filter(Boolean);if(ms.length>36)throw new Error('조회할 달이 너무 많습니다');
  const rs=await Promise.all(ms.map(m=>SB.rpc('admin_sales_rows',{p_month:m+'-01'})));const bad=rs.find(r=>r.error);if(bad)throw bad.error;
  const EX=rs.flatMap(r=>r.data||[]).filter(r=>r.platform_code===s.p),out={};
  NEW.forEach(l=>{const d=l.sale_date,m=mo(l);let ex,kind;if(!m)return;
    if(d){ex=EX.filter(r=>r.sale_date===d||(!r.sale_date&&(r.sale_month||'').slice(0,7)===m));kind=d}
    else{ex=EX.filter(r=>(r.sale_date||r.sale_month||'').slice(0,7)===m);kind=m+' (월 단위)'}
    if(!ex.length)return;const o=out[kind]??={k:kind,eN:ex.length,eQ:ex.reduce((a,r)=>a+Number(r.quantity),0),eG:ex.reduce((a,r)=>a+Number(r.gross),0),nN:0,nQ:0,nG:0};o.nN++;o.nQ+=l.quantity;o.nG+=l.gross_amount});
  return Object.values(out).sort((a,b)=>a.k<b.k?-1:1)}
/* 등록 전에 사람이 확인해야 하는 내용(체크해야 등록 단추가 켜진다) */
function warnList(){const s=S,W=[...(s.pw||[])];
  if(s.ovErr)W.push('같은 날짜에 이미 등록된 데이터가 있는지 확인하지 못했습니다. 이미 올린 내용이 아닌지 직접 확인해 주세요.');
  (s.ov||[]).slice(0,8).forEach(o=>W.push(`${o.k}: 이미 등록된 판매 ${o.eN}건(수량 ${o.eQ}, 판매액 ${won(o.eG)})이 있는데, 이번 파일의 새 행 ${o.nN}건(수량 ${o.nQ}, 판매액 ${won(o.nG)})이 추가됩니다. 같은 판매를 다른 양식으로 다시 올린 것이면 등록하지 마세요.`));
  if((s.ov||[]).length>8)W.push(`그 밖에 겹치는 날짜가 ${s.ov.length-8}곳 더 있습니다.`);
  if(s.inf){W.push(`열 이름으로 추정한 양식입니다. 플랫폼(${PN[s.p]||'미선택'})과 연결된 열이 맞는지, 위 미리보기의 날짜·수량·금액을 원본 파일과 대조해 주세요.`);if(s.map.net===undefined)W.push('정산액 열이 없어 플랫폼 정산율로 계산합니다.')}
  const kx=s.p==='kyobo'?s.lines.filter(l=>l.net_amount==null&&l.channel!=='B2C'&&l.channel!=='B2BC'):[];
  if(kx.length)W.push(`⚠ 교보문고 판매 ${kx.length}건의 채널(${[...new Set(kx.map(l=>l.channel||'빈칸'))].join(', ')})은 정산율이 정해져 있지 않습니다. 등록하면 정산액이 비고, 해당 정산서는 확정할 수 없습니다.`);
  return W}
function rowPrev(){if(!S.lines.length)return '';const dk=l=>(l.sale_date||l.sale_month||'')+'|'+(l.sold_at||''),L=[...S.lines].sort((x,y)=>{const a=dk(x),b=dk(y);return a<b?1:a>b?-1:0});   /* 보이는 순서만 최신 날짜순 — 원본 S.lines(등록 데이터·행 지문)는 그대로 */const pn=Math.min(S.pn||10,L.length);   /* 처음 10행만, 더보기로 20행씩 추가 */const sta=l=>S.have?.has(l.row_key)?(l.granularity==='monthly'||l.agg?'갱신':'중복'):'신규';
  return `<div id="rpv"><div class="card" style="text-align:left"><b>등록될 데이터 미리보기</b> <span class="k">(${L.length}행 중 ${pn}행 표시 · 내용을 확인한 뒤 아래 버튼을 눌러야 등록됩니다)</span><div class="tw" style="margin-top:10px"><table><caption class="sr-only">등록될 데이터</caption><thead><tr><th>일자</th><th>작품</th><th class="hm">작가</th><th class="hm">구분</th><th class="r">수량</th><th class="r hm">판매금액</th><th class="r">정산액</th><th>상태</th></tr></thead><tbody>${L.slice(0,pn).map(l=>{const st=sta(l);return `<tr${st==='중복'?' style="color:var(--mute)"':''}><td>${l.sale_date||(l.sale_month||'').slice(0,7)+' 월'}</td><td>${esc(l.title)}</td><td class="hm">${esc(l.author||'-')}</td><td class="hm">${l.line_type==='refund'?'취소':'판매'}${l.sale_method?' · '+esc(l.sale_method):''}</td><td class="r">${l.quantity}</td><td class="r hm">${won(l.gross_amount)}</td><td class="r">${l.net_amount==null?'(계산)':won(l.net_amount)}</td><td>${st==='신규'?'<span class="ok">신규</span>':st==='갱신'?'갱신':'<span class="k">중복 · 건너뜀</span>'}</td></tr>`}).join('')}</tbody></table></div>${pn<L.length?`<div style="text-align:center;margin-top:10px"><button type="button" class="chp" data-pmore>더보기 (${pn}/${L.length})</button></div>`:''}</div></div>`}
const unmatched=()=>{const m={};S.lines.forEach(l=>{if((/^\d{13}$/.test(l.isbn)||/^t:./.test(l.isbn))&&!ISBN[l.isbn])m[l.isbn]??=l.title});return m};
