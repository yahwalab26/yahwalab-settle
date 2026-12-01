/* admin/confirm.js — 확인 창(confirmLay) — 관리자 전용
   index.html 또는 core/loader.js의 순서대로 로드(앞 파일의 변수·함수를 뒤 파일이 전역으로 씀). 순서를 바꾸면 깨질 수 있음 */

function confirmLay({title,body,phrase,ok,onOk,danger,onNo,detail}){   // detail: [[라벨,값],...] 무엇을 처리하는지 한눈에 보여 주는 표(선택)
  openLay(`<h3 id="lt">${title}</h3><div class="cfb">${body}</div>${detail&&detail.length?`<dl class="cfs">${detail.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`:''}${phrase?`<input id="cph" type="text" autocomplete="off" placeholder="“${phrase}”를 입력하세요" style="margin-top:18px">`:''}<div class="cfa"><button class="ghost" id="cno">취소</button><button id="cok" ${phrase?'disabled':''}${danger===false?'':' style="background:var(--bad);border-color:var(--bad)"'}>${ok}</button></div>`);
  $('#lay').firstElementChild.classList.add('cf');   // 확인 창은 좁은 폭(openLay가 다음 호출 때 자동 해제)
  if(phrase){$('#cph').oninput=e=>{$('#cok').disabled=e.target.value.trim()!==phrase};$('#cph').focus()}else $('#cno').focus();   // 위험 동작이라 기본 포커스는 취소
  $('#cno').onclick=onNo||closeLay;$('#cok').onclick=async()=>{$('#cok').disabled=true;await onOk()}}
