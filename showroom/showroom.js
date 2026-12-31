'use strict';
(() => {
const $=id=>document.getElementById(id), all=q=>[...document.querySelectorAll(q)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const list=window.showroomCatalog, index=new Map(list.map(x=>[x.id,x]));
const host='https://igan3w.github.io/oratech-3d-viewer/', source=x=>host+'#'+encodeURIComponent(x.id);
const featured=['PCW-3000LI','PCW-5000','PCW-3000','PCW-4000','DU-300A','CP-500'].map(id=>index.get(id)).filter(Boolean);
const options=['예비 부품','전원 구성','조작 방식','운반·보관','설치 상담'];
let product=featured[0], choices=[], photoURL='', messageTimer;
const fmt=n=>n.toLocaleString('ko-KR')+'원';
const spec=x=>[x.name===x.id?'':x.name,x.desc,x.spec].filter(Boolean).join(' · ');
const labels=()=>choices.map(i=>options[i]).join(' · ')||'선택 없음';
const normalize=s=>String(s).normalize('NFKC').toLowerCase().replace(/[^\p{Letter}\p{Number}]/gu,'');
const keys=list.map(x=>({x,code:normalize(x.id),text:normalize([x.id,x.brand,x.family,spec(x)].join(' '))}));
function search(term) {
 const query=term.trim().split(/\s+/).map(normalize).filter(Boolean);
 if(!query.length)return featured;
 const exact=keys.find(k=>k.code===query.join(''));
 if(exact)return [exact.x];
 return keys.filter(k=>query.every(w=>k.text.includes(w))).sort((a,b)=>Number(b.code.startsWith(query[0]))-Number(a.code.startsWith(query[0]))).map(k=>k.x);
}
function say(msg){$('toast').textContent=msg;clearTimeout(messageTimer);messageTimer=setTimeout(()=>$('toast').textContent='',3400)}
function showRow(x,detail=false){
 return `<div class="row"><button data-id="${esc(x.id)}"><b>${esc(x.id)}</b><span>${esc(x.desc||x.name)}</span></button>
 ${detail?`<p>${esc(x.spec||x.family+' · '+x.brand)}</p><a href="${source(x)}" rel="noopener noreferrer" target="_blank">자료 확인 ↗</a>`:''}</div>`
}
const empty='공개 자료에서 일치 항목을 찾지 못했습니다. 모델명이나 짧은 단어로 검색해 주세요.';
function hits(){
 const found=search($('search').value);
 $('hits').innerHTML=found.slice(0,18).map(x=>showRow(x)).join('')||`<p>${empty}</p>`;
 $('hits').hidden=false;
}
$('search').onfocus=$('search').oninput=hits;
$('search').onkeydown=e=>{if(e.key==='Escape')$('hits').hidden=true;if(e.key==='Enter')$('hits').querySelector('button')?.click()};
document.addEventListener('click',e=>{
 if(!e.target.closest('.find'))$('hits').hidden=true;
 const trigger=e.target.closest('[data-id]');
 if(trigger && index.has(trigger.dataset.id)){
  const href='#m='+encodeURIComponent(trigger.dataset.id);
  if(location.hash===href)route();else location.hash=href;
 }
});
let loadViewer;
async function startViewer(){
 const x=product, pane=$('pane');
 if(pane.querySelector('model-viewer'))return;
 $('load3d').disabled=true;
 $('load3d').textContent='3D 준비 중…';
 try{
  if(!loadViewer)loadViewer=new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src='viewer.js';
    script.onload=resolve;script.onerror=reject;document.head.append(script)
  });
  await loadViewer;
  if(!pane.isConnected)return;
  const v=document.createElement('model-viewer');
  const fail=()=>{
    if(!pane.isConnected)return;
    v.remove();$('load3d').disabled=false;$('load3d').textContent='다시 불러오기';
    say('3D를 불러오지 못했습니다. 공식 뷰어에서 확인해 주세요.')
  };
  v.addEventListener('error',fail,{once:true});
  v.addEventListener('load',()=>{
    if(!pane.isConnected)return;
    pane.classList.add('ready');
    $('tools').hidden=false;$('load3d').hidden=true;
  },{once:true});
  v.setAttribute('camera-controls','');v.setAttribute('touch-action','pan-y');
  v.setAttribute('shadow-intensity','0.7');v.setAttribute('exposure','1');
  v.setAttribute('alt',x.id+' 회전 가능한 외관');
  v.setAttribute('loading','eager');v.setAttribute('camera-orbit','38deg 67deg auto');
  v.src=host+x.path.split('/').map(encodeURIComponent).join('/');
  pane.append(v);
  $('tools').onclick=e=>{
   if(!e.target.dataset.view)return;
   v.cameraOrbit=e.target.dataset.view;
   v.fieldOfView='auto';v.cameraTarget='auto auto auto';
  };
 }catch{loadViewer=null;if(pane.isConnected){$('load3d').disabled=false;$('load3d').textContent='3D 다시 시도'}}
}
function configure(){
 const x=product;
 $('stage').innerHTML=`<div class="tag">ORATECH &nbsp; / &nbsp; ${esc(x.id)}</div>
 <div id="pane">${x.pic?`<img src="${esc(x.pic)}" alt="${esc(x.id)} 제품 사진">`:`<strong>${esc(x.id)}</strong>`}</div>
 <div class="controls"><button id="load3d">◈ &nbsp; 3D로 돌려보기 &nbsp; · &nbsp; ${esc(x.mb)} MB</button>
 <div id="tools" hidden><button data-view="0deg 90deg auto">정면</button><button data-view="90deg 90deg auto">측면</button><button data-view="38deg 67deg auto">처음</button></div>
 <a href="${source(x)}" rel="noopener noreferrer" target="_blank">공식 뷰어 ↗</a></div>`;
 if(x.live){
  $('load3d').onclick=startViewer;
 }else{
  $('load3d').replaceWith(Object.assign(document.createElement('span'),{textContent:'쇼룸에서는 제품 자료만 제공'}));
 }
 const family=featured.filter(f=>f.id.startsWith('PCW-'));
 const variant=family.includes(x)?`<div class="variants">${family.map(f=>`<button data-id="${f.id}" aria-pressed="${x===f}">${f.id.slice(4)}</button>`).join('')}</div>`:'';
 $('detail').innerHTML=`<small>${esc(x.brand)} &nbsp; / &nbsp; ${esc(x.family)}</small><h2>${esc(x.id)}</h2>
 <div class="sub">${esc(x.desc||x.name)}</div>${variant}
 <div class="facts"><b>카탈로그 표기</b><p>${esc(x.spec||(x.name!==x.id?x.name:'상세 제원은 별도 확인이 필요합니다.'))}</p></div>
 <b>추가 문의 옵션</b>
 <div class="chips">${options.map((name,i)=>`<button data-opt="${i}" aria-pressed="${choices.includes(i)}">${name}</button>`).join('')}</div>
 <p>옵션은 상담 요청입니다. 기본 구성과 호환 여부는 별도 확인하며 3D에는 본체 외관만 표시됩니다.</p>
 <div class="actions"><a class="primary" href="#quote">견적 구성 <span id="n"></span> →</a><a href="#service">고장 접수</a></div>`;
 $('n').textContent=choices.length?`(${choices.length})`:'';
 const consultLink=document.createElement('button');
 consultLink.className='consultLink';consultLink.textContent=x.id+' 자료로 질문하기 →';
 consultLink.onclick=()=>{remember(x);$('question').value='';location.hash='help'};
 $('detail').append(consultLink);
 $('featured').innerHTML=featured.map(f=>`<button data-id="${f.id}" aria-pressed="${x===f}"><img alt="" src="${esc(f.pic)}">${esc(f.id)}</button>`).join('');
 all('[data-opt]').forEach(btn=>btn.onclick=()=>{
  const i=Number(btn.dataset.opt);
  choices=choices.includes(i)?choices.filter(j=>j!==i):[...choices,i];
  btn.setAttribute('aria-pressed',choices.includes(i));
  $('n').textContent=choices.length?`(${choices.length})`:'';
  resetApproval();
 });
}
function field(){
 const type=$('job').value,power=$('power').value,site=$('site').selectedIndex;
 const tests={pull:/견인|캡스턴/,vehicle:/차량용/,cable:/케이블.*(포설|플러|윈치)|지중선/,lift:/체인호이스트|체인 호이스트|화물 인양/,manual:/핸드 파렛트|핸드파레트|수동 운반|핸드카/};
 const pause=type==='person'||site===2;
 const found=pause?[]:list.filter(x=>{
  const s=spec(x)+' '+x.family;
  const motor=power==='엔진'?/엔진|가솔린/.test(spec(x))&&!/배터리/.test(s):!power||spec(x).includes(power);
  return motor&&tests[type].test(s)&&!(type==='lift'&&/견인 전용/.test(s))&&!(site===1&&/엔진|가솔린/.test(spec(x)));
 });
 $('matches').innerHTML=`<h2>${pause?'담당자 검토 필요':'비교 후보 '+found.length+'개'}</h2><p>${pause?'선택하신 조건에서는 자동 추천을 제공하지 않습니다.':found.length?'작업·동력 키워드 기준 상위 8개까지 표시합니다. 환경 적합성은 판단하지 않습니다.':'일치하는 자료가 없습니다. 조건을 임의로 완화하지 않았습니다.'}</p>
 ${found.slice(0,8).map(x=>showRow(x,true)).join('')}<a class="route" href="#help">카탈로그에서 다시 찾기 →</a>`;
}
['job','power','site'].forEach(id=>$(id).onchange=field);
let retrieve, prior=null;
function remember(x){
 prior=x;
 $('context').innerHTML=x?`<div class="contextLine"><b>선택 모델 · ${esc(x.id)}</b><button id="forget">선택 해제</button></div>`:'';
 if(x)$('forget').onclick=()=>{remember(null);$('question').value='';answer()};
}
function answer(){
 let q=$('question').value.trim().slice(0,100), el=$('answer');
 if(!q){el.textContent=prior?'선택한 모델에서 확인할 내용을 입력하세요. 예를 들어 전원, 속도, 제원을 물어볼 수 있습니다.':'모델명이나 작업 종류를 입력하세요.';return}
 if(/고장|수리|이상|고쳐|냄새|제동|브레이크|오류|불량|소음|진동|발열|파손|작동.*않|안\s*돼|안\s*됨|분해|자가\s*정비|에러|타는\s*냄새|누전|단선\s*수리|끊어|멈춰|멈춤|연기/.test(q)){el.innerHTML='<p>기기 상태와 수리 방법은 담당자의 점검이 필요합니다. 증상과 사진을 정리해 주세요.</p><a class="route" href="#service">고장 접수 초안 작성 →</a>';return}
 if(/하중|안전|설치|사용해|가능|괜찮|들어|들\s*수|사람|몇\s*톤|버티|견디|들면|인양해|올려|매달|써도|해도|고정|결선|호환|선정|위험|허용|견인력|몇\s*키로|몇\s*킬로|[0-9]\s*(?:kg|톤|킬로|키로)/i.test(q)){el.textContent='제품 자료만으로 작업 가능 여부를 판단할 수 없습니다. 현장 조건과 모델명을 담당자에게 확인하세요.';return}
 if(/가격|단가|재고|납기|얼마/.test(q)){el.textContent='실시간 가격·재고·납기는 담당자 확인이 필요합니다.';return}
 retrieve ||= window.oraLocalConsult(list);
 const {hits,ask,next}=retrieve(q,prior);
 if(next)remember(next);
 el.innerHTML=(ask?`<p class="questionHint">${esc(ask)}</p>`:'')+hits.map(({x,why,missing})=>`<div class="support">
 <small>${esc(why)}</small><h3>${esc(x.id)} · ${esc(x.brand)}</h3>
 <p>${esc(x.name===x.id?x.desc:x.name+' · '+x.desc)}</p>
 <p><b>공개 사양</b> &nbsp; ${esc(x.spec||'별도 사양이 등록되지 않았습니다.')}</p>
 ${missing.length?`<p class="warn">${esc(missing.join('·'))} 항목은 해당 모델의 자료에서 확인되지 않습니다.</p>`:''}
 <button data-follow="${esc(x.id)}">이 모델로 질문</button>
 <button data-id="${esc(x.id)}">${x.live?'3D 제품 보기':'제품 보기'}</button>
 <a target="_blank" rel="noreferrer noopener" href="${source(x)}">공식 자료 ↗</a>
 </div>`).join('');
}
$('question').oninput=answer;
all('#help .chips button').forEach(btn=>btn.onclick=()=>{$('question').value=btn.textContent;answer()});
$('answer').onclick=e=>{
 const target=e.target.closest('[data-follow]');
 if(!target)return;
 remember(index.get(target.dataset.follow));
 $('question').value='';answer();$('question').focus();
};
function draft(){
 $('draft').textContent=['오라테크 서비스 문의','모델  '+product.id,'증상  '+$('symptom').value,'상황  '+($('memo').value.trim()||'추가 설명 예정'),photoURL?'사진  1장 별도 첨부 예정':'사진 없음'].join('\n');
}
$('symptom').onchange=$('memo').oninput=draft;
function resetPhoto(){
 const img=$('preview');img.onload=img.onerror=null;img.hidden=true;img.removeAttribute('src');
 if(photoURL)URL.revokeObjectURL(photoURL);
 photoURL='';$('photoStatus').textContent='';draft();
}
$('photo').onchange=()=>{
 resetPhoto();
 const f=$('photo').files[0];if(!f)return;
 const bad=()=>{resetPhoto();$('photo').value='';$('photoStatus').textContent='8MB 이하 JPG, PNG, WebP 사진을 확인하세요.'};
 if(!['image/png','image/webp','image/jpeg'].includes(f.type)||f.size>8388608)return bad();
 const img=$('preview');
 img.onload=()=>{img.hidden=false;draft()};
 img.onerror=bad;
 photoURL=URL.createObjectURL(f);img.src=photoURL;
};
function clearDraft(){$('photo').value=$('memo').value='';$('symptom').selectedIndex=0;resetPhoto()}
$('clear').onclick=clearDraft;
$('printDraft').onclick=()=>window.print();
async function copy(s){
 try{await navigator.clipboard.writeText(s);say('복사했습니다.')}
 catch{say('브라우저에서 복사를 허용하지 않았습니다. 직접 선택해 복사하세요.')}
}
$('copyDraft').onclick=()=>copy($('draft').textContent);
$('copyLink').onclick=()=>{$('link').select();copy($('link').value)};
function resetApproval(){
 $('approve').checked=false;$('share').disabled=true;$('link').value='';$('result').hidden=true;
}
const valid=(q,p)=>Number.isInteger(q)&&q>=1&&q<=999&&Number.isInteger(p)&&p>=1&&p<=999999999;
function cost(q,p){
 return `<h2>${fmt(q*p)}</h2><p>${esc(product.id)} · ${fmt(p)} × ${q}개 · 부가세 포함</p>
 <p>문의 옵션 &nbsp; ${esc(labels())}</p><p>추가 옵션 비용은 별도 확인이 필요합니다.</p>`
}
function review(){
 resetApproval();
 $('summary').innerHTML=`<h2>${esc(product.id)}</h2><p>${esc(labels())}</p><a href="#model">제품과 옵션 변경 ↗</a>`;
 $('share').textContent=product.live?'3D 견적 링크 만들기':'제품 자료 견적 링크 만들기';
 const q=$('qty').valueAsNumber,p=$('price').valueAsNumber;
 $('approve').disabled=!valid(q,p);
 $('review').innerHTML=valid(q,p)?cost(q,p):'<p>수량 1~999개와 1~999,999,999원 사이의 정수 단가를 입력해 주세요.</p>';
}
$('qty').oninput=$('price').oninput=review;
$('approve').onchange=()=>{if(!$('approve').checked)resetApproval();else $('share').disabled=false};
$('share').onclick=()=>{
 const q=$('qty').valueAsNumber,p=$('price').valueAsNumber;
 if(!$('approve').checked||!valid(q,p))return;
 if(!/^https?:$/.test(location.protocol)){say('웹 주소에서 열어야 공유할 수 있습니다.');return}
 const base=new URL('./',location.href);
 base.hash='v1='+encodeURIComponent(JSON.stringify([product.id,choices,q,p]));
 $('link').value=base.href;$('result').hidden=false;
};
function route(){
 const hash=location.hash.slice(1);
 let tab=['field','help','service','quote'].includes(hash)?hash:'model';
 $('notice').textContent='';
 $('hits').hidden=true;$('search').value='';
 if(hash.startsWith('m=')||hash.startsWith('v1=')){
  try{
   if(hash.length>500)throw Error();
   const shared=hash.startsWith('v1=');
   const data=shared?JSON.parse(decodeURIComponent(hash.slice(3))):[decodeURIComponent(hash.slice(2)),[],1,1];
   if(!Array.isArray(data)||data.length!==4)throw Error();
   const [id,opts,q,p]=data;
   if(!index.has(id)||!Array.isArray(opts)||opts.length>options.length||new Set(opts).size!==opts.length||!opts.every(i=>Number.isInteger(i)&&i>=0&&i<options.length)||!valid(q,p))throw Error();
   if(product.id!==id||shared){clearDraft();$('price').value='';$('qty').value=1}
   product=index.get(id);choices=opts;remember(product);$('question').value='';
   if(shared)$('notice').innerHTML=`<article><small>공유받은 견적 · 참고용</small>${cost(q,p)}<b>누구나 수정 가능한 링크입니다. 주문 전 발신자에게 금액과 조건을 확인하세요.</b></article>`;
  }catch{$('notice').textContent='링크 정보가 올바르지 않습니다. 견적 없이 제품 화면을 표시합니다.'}
 }
 resetApproval();
 all('main section').forEach(s=>s.hidden=s.id!==tab);
 all('nav a').forEach(a=>a.setAttribute('aria-current',a.hash==='#'+tab?'page':'false'));
 if(tab==='model')configure();
 if(tab==='field')field();
 if(tab==='quote')review();
 if(tab==='service')draft();
 if(tab==='help')answer();
 window.scrollTo(0,0);
}
window.addEventListener('hashchange',route);route();
})();
