/* core/enter.js — 로그인 후 역할 판별·진입(enter)·로그인 기록
   index.html 또는 core/loader.js의 순서대로 로드(앞 파일의 변수·함수를 뒤 파일이 전역으로 씀). 순서를 바꾸면 깨질 수 있음 */

/* 로그인 기록: 로그인 성공 직후 서버 함수(log_login) 호출. 실패해도 화면 동작에는 영향 없음 */
let LOGID='',LOGAT=0;
function uaShort(){const u=navigator.userAgent||'',os=/iPhone|iPad|iPod/.test(u)?'iOS':/Android/.test(u)?'Android':/Windows/.test(u)?'Windows':/Mac OS X/.test(u)?'macOS':/Linux/.test(u)?'Linux':'',br=/Edg\//.test(u)?'Edge':/OPR\//.test(u)?'Opera':/SamsungBrowser/.test(u)?'Samsung':/CriOS|Chrome\//.test(u)?'Chrome':/FxiOS|Firefox\//.test(u)?'Firefox':/Safari\//.test(u)?'Safari':'',mo=/Mobi/.test(u)?' 모바일':'';return (br+(os?' · '+os:'')+mo).trim()||'알 수 없음'}
function logLogin(){try{if(!ME||(LOGID===ME.id&&Date.now()-LOGAT<6e5))return;LOGID=ME.id;LOGAT=Date.now();SB.rpc('log_login',{p_ua:uaShort()}).then(()=>{},e=>dbg('로그인 기록',e))}catch(e){dbg('로그인 기록',e)}}
/* C3 조용한 실패 제거: 프로필 조회가 일시적으로 실패(네트워크·서버 오류)해도 '접근 권한 없음'으로 보내지 않는다.
   오류(응답 error·예외)면 0.6초 뒤 1회 재시도 → 그래도 실패하면 '다시 시도' 화면(#enterr). 조회가 성공했는데 행이 없거나 작가·관리자가 아닐 때만 denied(기존 그대로) */
async function getProfile(id){for(let k=0;k<2;k++){try{const r=await SB.from('profiles').select('role,must_change_password').eq('id',id).maybeSingle();if(!r.error)return{ok:true,data:r.data};dbg('프로필 조회',r.error)}catch(e){dbg('프로필 조회',e)}if(!k)await new Promise(r=>setTimeout(r,600))}return{ok:false,data:null}}
function enterFail(again){stopIdle();if(!$('#enterr')){view('login');$('#le').textContent='정보를 불러오지 못했습니다. 잠시 후 다시 로그인해 주세요.';return}   /* 옛 HTML(#enterr 없음)과 새 JS가 섞인 경우의 안전장치 */
  view('enterr');const m=$('#ere'),b=$('#ert');if(m)m.textContent=again?'아직 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.':'';if(b){b.disabled=false;b.textContent='다시 시도'}}
{const b=$('#ert');if(b)b.onclick=async()=>{b.disabled=true;b.textContent='불러오는 중…';try{await enter(ME,1)}catch(e){dbg('다시 시도',e);enterFail(1)}}}
async function enter(u,again){ME=u;const pr=await getProfile(u.id);if(!pr.ok)return enterFail(again);const data=pr.data;
  if(data?.must_change_password)return askPw(true);
  if(data?.role==='author'&&stale()){await SB.auth.signOut();view('login');$('#le').textContent='1시간 이상 사용이 없어 자동 로그아웃되었습니다. 다시 로그인해 주세요.';return}
  if(data?.role==='author'){if(!await needBundle('author'))return;$('#awho').textContent=u.email;view('author');drawSchedule();loadRates();loadStats();initSearch();loadMyStatements();showNotice(u);startIdle();logLogin();return}
  stopIdle();
  if(data?.role!=='admin')return view('denied');
  if(!await needBundle('admin'))return;
  if(!await mfaGate())return;
  $('#who').textContent=u.email;$('#ver').textContent=VER;view('app');route();ensureRefs();setTimeout(()=>ensurePeople().catch(e=>dbg('작가 목록 사전 로드',e)),2500);logLogin();
  try{document.cookie='yw_nt=1;domain=.yahwalab.xyz;path=/;max-age=31536000;SameSite=Lax;Secure'}catch(e){dbg('관리자 제외 쿠키',e)} /* 홈페이지 버튼 클릭 집계에서 관리자 본인 제외 */}
try{const se=localStorage.getItem('yw_email');if(se){$('#em').value=se;$('#rm').checked=true}}catch(e){dbg('아이디 불러오기',e)}
