/* core/invite.js — 메일 링크로 들어온 경우 계정 활성화
   index.html 또는 core/loader.js의 순서대로 로드(앞 파일의 변수·함수를 뒤 파일이 전역으로 씀). 순서를 바꾸면 깨질 수 있음 */
/* ---------- 메일 링크로 들어온 경우: 버튼을 눌러야 계정 활성화 ---------- */
const QP=new URLSearchParams(location.search);
/* 이미 로그인한 브라우저(관리자 등)에서 작가용 링크를 열면 그 계정으로 바뀌므로 먼저 알리고 한 번 더 확인한다 */
let HAD='';
if(QP.get('th'))SB.auth.getSession().then(({data})=>{HAD=data.session?.user?.email||'';if(HAD)$('#ae2').textContent=`지금 ${HAD} 계정으로 로그인되어 있습니다. 계속하면 링크 주인의 계정으로 바뀝니다.`}).catch(e=>dbg('로그인 상태 확인',e));
$('#ax').onclick=()=>location.replace(location.pathname);
$('#ab').onclick=async e=>{if(HAD&&!confirm(`${HAD} 계정에서 로그아웃되고 링크 주인의 계정으로 바뀝니다. 작가에게 보낼 링크라면 취소해 주세요. 계속할까요?`))return;e.target.disabled=true;$('#ae2').textContent='';
  const{data,error}=await SB.auth.verifyOtp({token_hash:QP.get('th'),type:QP.get('t')==='recovery'?'recovery':'invite'});
  if(error){e.target.disabled=false;return $('#ae2').textContent='링크가 만료되었거나 이미 사용되었습니다. 담당자에게 재발급을 요청해 주세요.'}
  history.replaceState(null,'',location.pathname+'#/home');stamp();enter(data.user)};
/* 로그인 상태 확인: 8초 안에 답이 없거나 실패해도 빈 화면으로 두지 않고 로그인 화면을 보여 준다(늦게 답이 오면 입력 전일 때만 이어서 입장) */
(async()=>{if(QP.get('th'))return view('accept');let done=false;
  const slow=setTimeout(()=>{if(done)return;done=true;view('login');$('#le').textContent='연결이 원활하지 않아 로그인 상태를 확인하지 못했습니다. 다시 로그인하거나 새로고침해 주세요.'},8000);
  try{const{data:{session}}=await SB.auth.getSession();clearTimeout(slow);
    if(done){if(session&&!ME&&!$('#login').hidden&&!$('#pw').value){$('#le').textContent='';enter(session.user)}return}
    done=true;session?enter(session.user):view('login')}
  catch(e){clearTimeout(slow);dbg('로그인 상태 확인',e);if(!done){done=true;view('login');$('#le').textContent='로그인 상태를 확인하지 못했습니다. 다시 로그인해 주세요.'}}})();
