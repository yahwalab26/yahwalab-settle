/* core/loader.js — 역할별 코드 불러오기: 로그인 후 역할(작가/관리자)에 맞는 파일만 받는다(작가는 관리자 코드를 받지 않음)
   BUNDLES 배열의 순서가 곧 실행 순서(앞 파일의 전역을 뒤 파일이 씀). 파일을 추가·이름 변경하면 여기도 고칠 것(scripts/check_split.py가 점검) */
const BUNDLES={
author:["core/pdf.js","author/home.js","author/rates.js","author/statements.js","author/notice.js"],
admin:["core/pdf.js","admin/month.js","admin/totp.js","admin/password.js","admin/shell.js","admin/docs.js","admin/works-publish.js","admin/tools.js","admin/stats.js","admin/confirm.js","admin/work-detail.js","admin/statements.js","admin/statement-check.js","admin/statement-pdf.js","admin/uploads.js","admin/authors.js","admin/refs.js","admin/upload-read.js","admin/upload-ui.js","admin/upload-infer.js","admin/flow.js","admin/overview.js","admin/today.js"]},BUNDLE_P={};
/* C4 번들 로드 실패 복구: 파일 하나가 실패·무응답이면(네트워크·캐시) 같은 자리에서 다시 붙이지 않는다 — 이미 실행된 파일의 const/let이 다시 선언돼 더 망가지므로.
   대신 깨끗한 상태로 주소에 ?r=새값을 붙여 한 번만 다시 연다(sessionStorage 'yw_bf'=VER 가 1회 가드, 초대 링크 ?th= 일 때·저장 불가일 때는 이동 안 함). 다시 연 뒤에는 번들 주소에도 &r= 을 붙여 캐시를 우회.
   성공하면 가드를 지운다. 15초 안에 다 못 받으면 실패로 본다. 정상 경로의 주소·순서(async=false)는 그대로 */
const BF='yw_bf',bfSet=()=>{try{return sessionStorage.getItem(BF)===VER}catch(e){return false}},
  retryQ=()=>{try{const r=bfSet()&&new URLSearchParams(location.search).get('r');return r?'&r='+encodeURIComponent(r):''}catch(e){return ''}};
function recoverNav(){try{if(bfSet()||new URLSearchParams(location.search).get('th'))return false;sessionStorage.setItem(BF,VER);const u=new URL(location.href);u.searchParams.set('r','b'+Date.now().toString(36));location.replace(u.href);return true}catch(e){dbg('코드 다시 열기',e);return false}}
function loadBundle(n){return BUNDLE_P[n]??=new Promise((ok,ko)=>{const L=BUNDLES[n],rq=retryQ(),tm=setTimeout(()=>ko(new Error('시간 초과')),15000);let k=0;   /* 동시에 내려받고 순서대로 실행(async=false) */
  L.forEach(f=>{const s=document.createElement('script');s.src='assets/js/'+f+'?v='+VER.slice(1)+rq;s.async=false;
    s.onload=()=>{if(++k===L.length){clearTimeout(tm);ok()}};s.onerror=()=>{clearTimeout(tm);ko(new Error(f))};document.head.appendChild(s)})})}
async function needBundle(n){try{await loadBundle(n);try{sessionStorage.removeItem(BF)}catch(e){}return true}catch(e){dbg('코드 불러오기',e);const re=recoverNav();view('login');$('#le').textContent=re?'화면을 다시 불러오는 중입니다…':'화면을 불러오지 못했습니다. 새로고침한 뒤 다시 시도해 주세요.';return false}}
