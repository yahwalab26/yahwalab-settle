/* core/statement-calc.js — 정산서 계산 공용(taxOf·won1·rateFor)
   index.html 또는 core/loader.js의 순서대로 로드(앞 파일의 변수·함수를 뒤 파일이 전역으로 씀). 순서를 바꾸면 깨질 수 있음 */
const ORD=['ridi','kyobo','aladin','yes24','bookcube','joara'],ORDN=ORD.map(c=>PN[c]),ordDet=D=>{const g=[];D.forEach(r=>{if(r[0]!==''||!g.length)g.push([]);g[g.length-1].push(r)});const rk=n=>{const i=ORDN.indexOf(n);return i<0?99:i};return g.flatMap(rows=>{const h=rows[0].slice(0,3);return rows.slice().sort((a,b)=>rk(a[3])-rk(b[3])).map((r,i)=>[i?'':h[0],i?'':h[1],i?'':h[2],...r.slice(3)])})},fl=n=>Math.floor(n),LOCAL_MIN=0,isStd=r=>Math.abs(r-3.3)<1e-9||Math.abs(r-2.2)<1e-9,taxOf=(A,r)=>{if(A>0&&isStd(r)){const i=Math.floor(A*Math.round(r/1.1)/1000)*10,l=Math.floor(i/100)*10;return i+(l<LOCAL_MIN?0:l)}return Math.floor(A*r/100)},won1=n=>w0(n)+'원';
/* 원천징수율(지방소득세 포함 %)은 판매월로 정함: 지급월 = 판매월 + 2개월, 2027-01 지급분부터 2.2% (법률 제22151호). 즉 2026-11 판매분부터 */
const payLabel=m=>{const d=new Date(Date.UTC(+String(m).slice(0,4),+String(m).slice(5,7)+1,1));return d.getUTCFullYear()+'년 '+(d.getUTCMonth()+1)+'월 지급'};
const rateFor=m=>String(m).slice(0,7)>='2026-11'?2.2:3.3;
