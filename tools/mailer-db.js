/* 메일 작성기: 첫인사 이후 탭에서 작가명·작품명을 DB 등록 목록에서 고를 수 있게 함(직접 입력도 그대로).
   관리자 로그인 상태에서만 읽기 전용으로 불러온다. 실패하면 조용히 직접 입력만 사용. */
(function(){
  if(!window.supabase)return;
  var SB=supabase.createClient('https://wddixxdrndgvjgicwunu.supabase.co','sb_publishable_fIrxIqOmX_-BFpSELdmvXQ_kkYSkaCx');
  var TABS=['intro','plan','seoji','proof','promo2'],D=null,at=0,busy=false,auto='';
  var A=document.getElementById('author'),T=document.getElementById('title');
  function list(id){var l=document.createElement('datalist');l.id=id;document.body.appendChild(l);return l}
  var AL=list('dbAuthors'),TL=list('dbTitles');
  function options(el,arr){
    el.textContent='';
    Array.from(new Set(arr.filter(Boolean))).sort(function(a,b){return a.localeCompare(b,'ko')}).forEach(function(v){
      var o=document.createElement('option');o.value=v;el.appendChild(o)});
  }
  /* 작품에 연결된 필명들 */
  function pens(title){
    var ids=D.w.filter(function(w){return w.title===title}).map(function(w){return w.id});
    return D.a.filter(function(a){return D.wa.some(function(x){return x.author_id===a.id&&ids.indexOf(x.work_id)>-1})}).map(function(a){return a.pen_name});
  }
  function refresh(){
    var on=!!D&&TABS.indexOf(cur)>-1;
    [[A,'dbAuthors'],[T,'dbTitles']].forEach(function(p){
      if(on){p[0].setAttribute('list',p[1]);p[0].placeholder='입력하거나 목록에서 선택'}
      else{p[0].removeAttribute('list');p[0].placeholder=''}});
    if(!on)return;
    options(AL,D.a.map(function(a){return a.pen_name}));
    /* 작가명이 등록된 필명이면 그 작가의 작품만 */
    var who=A.value.trim(),ids=D.a.filter(function(a){return a.pen_name===who}).map(function(a){return a.id});
    var mine=D.w.filter(function(w){return D.wa.some(function(x){return x.work_id===w.id&&ids.indexOf(x.author_id)>-1})});
    /* 자동으로 채운 작가명일 때는 작품을 다시 고를 수 있게 전체를 보여 줌 */
    options(TL,(mine.length&&who!==auto?mine:D.w).map(function(w){return w.title}));
  }
  async function load(){
    if(busy||Date.now()-at<30000)return;busy=true;
    try{
      var s=(await SB.auth.getSession()).data.session;if(!s){D=null;return}
      var pf=await SB.from('profiles').select('role').eq('id',s.user.id).maybeSingle();
      if(pf.error||!pf.data||pf.data.role==='author'){D=null;return}
      var r=await Promise.all([SB.from('authors').select('id,pen_name'),SB.from('works').select('id,title'),SB.from('work_authors').select('work_id,author_id')]);
      if(r.some(function(x){return x.error}))return;
      D={a:r[0].data||[],w:r[1].data||[],wa:r[2].data||[]};at=Date.now();
    }catch(e){}finally{busy=false;refresh()}
  }
  A.addEventListener('input',function(){auto='';refresh()});
  /* 작품을 고르면 빈 작가명(또는 앞서 자동으로 채운 작가명)만 채움. 직접 적은 작가명은 건드리지 않음 */
  T.addEventListener('input',function(){
    if(!D||TABS.indexOf(cur)<0)return;
    var p=pens(T.value.trim()),next=p.length===1?p[0]:'';
    if(A.value===''||A.value===auto){if(A.value!==next){A.value=next;render()}auto=next;refresh()}
  });
  A.addEventListener('focus',load);T.addEventListener('focus',load);
  /* 탭 전환·초기화 뒤 목록 상태 갱신 */
  document.addEventListener('click',function(e){if(e.target.closest('#types .sw,[data-act="clear"]')){auto='';refresh();load()}});
  load();
})();
