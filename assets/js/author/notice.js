/* author/notice.js — 작가 공지(2027 원천징수세율). 2027-01-31(한국 시간)까지 표시.
   한 번 직접 닫으면 다시 자동으로 뜨지 않음: 계정 정보(user_metadata, 다른 기기에도 적용) + 이 브라우저에 기록. 공지 줄을 누르면 언제든 다시 열림 */
const NT_KEY='tax2027',NT_END='2027-01-31';
const NT_HTML=`<h3 id="lt">2027년 1월 1일부터 원천징수세율 변경 안내</h3>
<div class="ntb"><p>2027년 1월 1일부터 사업소득의 원천징수세율이 <b>3.3%에서 2.2%</b>로 변경됩니다.</p>
<h4>적용 시점</h4>
<ul><li>2027년 1월 1일 이후 지급하는 소득분부터 적용합니다.</li><li>2026년에 제공한 용역이라도 2027년에 지급하면 2.2%를 적용합니다.</li><li>2026년 12월 31일까지 지급하는 소득은 3.3%를 적용합니다.</li></ul>
<h4>적용 제외 (3.3% 유지)</h4>
<ul><li>대통령령으로 정하는 의료보건 용역</li><li>보험모집, 방문판매·후원방문판매, 음료품 계약배달 판매에 해당하는 사업소득</li></ul></div>`;
function showNotice(u){
  const b=$('#nt27');if(!b)return;
  if(iso(kst())>NT_END){b.hidden=true;return}
  b.hidden=false;
  const ls='yw_nt_'+NT_KEY+'_'+u.id;
  let seen=!!(u.user_metadata&&u.user_metadata[NT_KEY]);
  try{seen=seen||localStorage.getItem(ls)==='1'}catch(e){dbg('공지 확인 기록',e)}
  const done=()=>{if(seen)return;seen=true;
    try{localStorage.setItem(ls,'1')}catch(e){dbg('공지 확인 저장',e)}
    SB.auth.updateUser({data:{[NT_KEY]:true}}).then(r=>{if(r.error)dbg('공지 확인 저장',r.error)},e=>dbg('공지 확인 저장',e))};
  const open=()=>{openLay(NT_HTML);LAYDONE=done};
  b.onclick=open;
  if(!seen)open();
}
