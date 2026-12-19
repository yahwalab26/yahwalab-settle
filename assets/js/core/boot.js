/* core/boot.js — 시작 준비: 로고 오류 처리 · VER · Supabase 클라이언트 · 공통 함수($·esc·won·dbg·monVal) · 전역 상태
   index.html 또는 core/loader.js의 순서대로 로드(앞 파일의 변수·함수를 뒤 파일이 전역으로 씀). 순서를 바꾸면 깨질 수 있음 */

document.querySelectorAll('.logo').forEach(i=>i.onerror=()=>{i.outerHTML='<b class="wm">야화랩 YAHWA LAB</b>'});
const VER='v2.33.11'; /* 새 기능=minor, 수정·문구=patch, 구조 개편=major */
const SB=supabase.createClient('https://wddixxdrndgvjgicwunu.supabase.co','sb_publishable_fIrxIqOmX_-BFpSELdmvXQ_kkYSkaCx');
const $=s=>document.querySelector(s),won=n=>n==null?'-':Number(n).toLocaleString('ko-KR')+'원';
const esc=s=>String(s??'').replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
const DBGS={},dbg=(w,e)=>{if(DBGS[w])return;DBGS[w]=1;try{console.warn('[정산]',w,(e&&e.message)||e)}catch(_){return}}; /* 월 입력이 비어 있으면(미방문·삭제·미지원 브라우저) 이번 달로 보정 */ const PN={aladin:'알라딘',yes24:'예스24',kyobo:'교보문고',bookcube:'북큐브',joara:'조아라',ridi:'리디북스'},pnm=n=>n==='리디'?'리디북스':n,c=v=>String(v??'').trim();
let S=null,WORKS=[],ISBN={},AUTHORS=[],WA={};

/* ---------- 새 버전 확인: 배포 직후 옛 HTML·새 JS 불일치로 화면이 깨지는 것을 복구 (v2.33.0) ----------
   GitHub Pages는 파일을 약 10분 캐시해 옛 index.html 이 새 JS 를 받을 수 있다. version.json 을 캐시 없이 읽어 실행 중 VER 와 다르면,
   사용 중이 아닐 때(입력·로그인 전)만 주소에 ?r= 을 붙여 1회 자동으로 새로 열고(같은 주소·해시·초대 링크 값 유지), 사용 중이면 상단 배너만 띄운다.
   ?r= 은 지우지 않는다(지우면 일반 접속이 옛 캐시로 돌아갈 수 있음). 확인 실패(오프라인 등)는 조용히 무시. 금액·인증과 무관. */
(()=>{let LC=0,BN=null;
  const busy=()=>['app','author','chpw','mfa'].some(v=>{const e=$('#'+v);return e&&!e.hidden})||!!($('#pw')&&$('#pw').value);
  const go=(nv,manual)=>{try{const u=new URL(location.href);u.searchParams.set('r',manual?nv+'.'+Date.now().toString(36):nv);location.replace(u.href)}catch(e){dbg('새로 열기',e);try{location.reload()}catch(_){return}}};
  const banner=nv=>{if(BN)return;BN=document.createElement('div');BN.setAttribute('role','status');
    BN.style.cssText='position:fixed;left:0;right:0;top:0;z-index:9999;background:#111;color:#fff;font-size:13px;line-height:1.5;text-align:center;padding:calc(8px + env(safe-area-inset-top,0px)) 12px 8px';
    const t=document.createElement('span');t.textContent='새 버전(v'+nv+')이 있습니다.';
    const b=document.createElement('button');b.type='button';b.textContent='새로고침';b.style.cssText='margin-left:10px;min-height:44px;min-width:88px;padding:0 14px;border:1px solid #fff;border-radius:8px;background:#fff;color:#111;font:inherit;cursor:pointer';b.onclick=()=>go(nv,true);
    BN.append(t,b);document.body.appendChild(BN)};
  const check=async()=>{if(Date.now()-LC<3e4)return;LC=Date.now();
    try{const r=await fetch('version.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)return;const j=await r.json(),nv=String((j&&j.v)||'');
      if(!/^\d+\.\d+\.\d+$/.test(nv)||nv===VER.slice(1))return;
      let seen='';try{seen=sessionStorage.getItem('yw_fr')||''}catch(e){dbg('버전 표시 읽기',e)}
      if(!busy()&&seen!==nv){let can=false;try{sessionStorage.setItem('yw_fr',nv);can=true}catch(e){dbg('버전 표시 쓰기',e)}   /* 저장이 안 되면 반복 새로고침을 막을 수 없으므로 자동 이동 대신 배너 */
        if(can)return go(nv)}
      banner(nv)}catch(e){dbg('새 버전 확인',e)}};
  addEventListener('pageshow',e=>{if(e.persisted)check()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
  check()})();

/* 시작 안내(#boot)의 "다시 시도" 링크: 매번 새 값(?r=)으로 열어 캐시된 옛 HTML을 우회(JS가 안 뜨면 index.html 의 고정 링크 ./?r=1 이 대신 동작) */
(()=>{const a=$('#bootr');if(!a)return;try{const u=new URL(location.href);u.searchParams.set('r','b'+Date.now().toString(36));a.href=u.href}catch(e){dbg('다시 시도 링크',e)}})();
