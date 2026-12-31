/* Read-only local retrieval. Membership and citations always use the bundled public catalog. */
'use strict';
window.oraLocalConsult=function(rows){
 const clean=s=>String(s||'').normalize('NFKC').toLowerCase();
 const norm=s=>clean(s).replace(/[^\p{Letter}\p{Number}]/gu,'');
 const groups=[
  ['배터리','밧데리','밧테리','배터리식','충전식'],
  ['호이스트','호이스트용','호이스트기'],
  ['리모컨','리모콘','원격조종','무선조종'],
  ['차량','차량용','자동차','트럭'],
  ['로프','와이어','와이어로프'],
  ['견인','당기기','끌기','당기는','당길','끌어','끌고'],
  ['수동','손으로','핸드'],
  ['전동','전기','전기식'],
  ['케이블','전선'],['포설','풀링','포설용'],
  ['엔진','가솔린','휘발유'],['캡스턴','캡스탄'],['윈치','윈찌','윈치용']
 ];
 const fields=[
  ['전원',/전원|전압|볼트|전기|전력|몇\s*v\b|밧데리|배터리/i,/전원|전압|단상|삼상|3상|가솔린|배터리|밧데리|엔진|\d\s*[vV]\b|[aA][cC]\s*\d|[dD][cC]\s*\d/],
  ['속도',/속도|분당|빠르|빠른/,/속도|분당|m\s*\/\s*(min|분|s)\b/i],
  ['중량',/무게|중량|몇\s*킬로/,/중량|무게|자중/],
  ['치수',/크기|치수|가로|세로|사이즈|높이/,/외형|치수|크기|가로|세로|높이|×/],
  ['길이',/길이|몇\s*미터|양정/,/길이|양정|와이어.{0,15}\d\s*m\b|로프.{0,15}\d\s*m\b/i],
  ['드럼',/드럼/,/드럼/],['인증',/인증|방수|방진|등급/,/인증|방수|방진|IP\d\d/i]
 ];
 const words=s=>clean(s).match(/[a-z0-9]+|[가-힣]+/g)||[];
 const grams=w=>w.length<=2?[w]:[w,...Array.from({length:w.length-1},(_,i)=>w.slice(i,i+2))];
 const df=new Map(), docs=rows.map(x=>{
  const parts=[x.id,x.name,x.desc,x.brand,x.family,x.spec].filter(Boolean);
  const tf=new Map();
  let length=0;
  for(const part of new Set(parts))for(const w of words(part))for(const token of grams(w)){
   length++;tf.set(token,(tf.get(token)||0)+1)
  }
  for(const token of tf.keys())df.set(token,(df.get(token)||0)+1);
  return {x,tf,length,id:norm(x.id),all:norm(parts.join(' ')),details:[x.name!==x.id?x.name:'',x.desc,x.spec].filter(Boolean).join(' · ')}
 });
 const avg=docs.reduce((s,d)=>s+d.length,0)/docs.length;
 // BM25 k1=1.2, b=0.75, with extra weight for exact terms and contiguous model identifiers.
 function bm(doc,t){
  const f=doc.tf.get(t)||0;
  if(!f)return 0;
  const n=df.get(t);
  return Math.log(1+(docs.length-n+.5)/(n+.5))*f*2.2/(f+1.2*(.25+.75*doc.length/avg))
 }
 function detect(q){
  const raw=clean(q).replace(/([a-z])\s+(?=\d)/g,'$1').replace(/[-_.]/g,'');
  return docs.filter(d=>{
   if(d.id.length<3)return false;
   const at=raw.indexOf(d.id);
   if(at<0)return false;
   return !/[a-z0-9]/.test(raw[at-1]||'')&&!/[a-z0-9]/.test(raw[at+d.id.length]||'')
  }).filter((d,_,a)=>!a.some(other=>other!==d&&other.id.length>d.id.length&&other.id.includes(d.id)));
 }
 return function query(q,context){
  const explicit=detect(q);
  const requested=fields.filter(([,pattern])=>pattern.test(q));
  const onlyFollow=/이거|이건|그건|그거|해당|이\s*모델|이\s*제품|그\s*모델|아까|위\s*제품/.test(q);
  const stripped=clean(q).replace(/추천해\s*주세요|알려\s*주세요|알려줘|추천|찾고|싶어요|주세요|있어요|있나요|어떤|어떻게|무엇|모델명|모델|제품|사양|제원|규격|비교|원해요|필요해요|얼마나|어느|대해서|용도|궁금해요|인가요|어때요|문의|무엇인가요|몇인가요/g,' ');
  const terms=words(stripped).map(s=>groups.some(g=>g.includes(s))?s:s.replace(/(에서|으로|하고|이랑|이나|가요|나요|은요|는요|이요|요|을|를|이|가|은|는|에|도|와|과|로)$/,'')).filter(w=>w.length>1);
  const unknownCode=/(?:[a-z]{2,}[\s-]?\d{2,}|[a-z]+-\d+)/i.test(q)&&!explicit.length;
  const general=/윈치|호이스트|포설|차량|견인|리모컨|수동|장비|추천|다른|종류|비교|제품군/.test(q);
  const follow=!!context&&!unknownCode&&!general&&(onlyFollow||requested.length||/사양|제원|규격|구성|부품|용도/.test(q));
  const direct=explicit.length?explicit:follow?docs.filter(d=>d.x===context):[];
  function result(d,why){
   const missing=requested.filter(([,question,rx])=>!rx.test(d.details)).map(([name])=>name);
   return {x:d.x,why,missing}
  }
  if(direct.length)return {
   hits:direct.slice(0,4).map(d=>result(d,explicit.length?'모델 코드 일치':'직전에 선택한 모델')),
   next:direct.length===1?direct[0].x:null,
   ask:direct.length>1?'각 모델에 기재된 항목을 비교하세요.':''
  };
  if(unknownCode)return {hits:[],ask:'일치하는 모델 번호가 없습니다. 명판의 영문과 숫자를 함께 확인해 주세요.'};
  if(!terms.length)return {hits:[],ask:'모델명이나 작업 종류를 알려주세요. 예를 들어 케이블 포설이나 차량 견인처럼 입력할 수 있습니다.'};
  const clauses=Array.from(new Set(terms)).map(term=>{
   const aliases=groups.find(g=>g.includes(term))||[term];
   return {term,aliases:aliases.map(t=>({t,grams:grams(t)}))}
  });
  const ranked=[];
  for(const d of docs){
   if(/윈치|윈찌/.test(q)&&!/윈치|윈찌/.test(d.all))continue;
   if(/손으로|수동/.test(q)&&!/핸드|수동|매뉴얼/.test(d.all))continue;
   if(/배터리|밧데리|밧테리/.test(q)&&!/배터리|밧데리|밧테리/.test(d.all))continue;
   let score=0;const why=[];
   for(const c of clauses){
    let best=0,match='';
    for(const {t,grams:tokens} of c.aliases){
     const exact=d.all.includes(t);
     const parts=tokens.filter(token=>d.tf.has(token));
     if(!exact&&(t.length<4||parts.length<Math.max(2,Math.ceil((tokens.length-1)*.66))))continue;
     const value=(parts.reduce((v,k)=>v+bm(d,k),0)+(exact?4:0))*(t===c.term?1:.66);
     if(value>best){best=value;match=exact?t:parts[0]}
    }
    if(match){score+=best;why.push(match)}
   }
   if(score>0)ranked.push({d,score:score*(1+why.length/clauses.length),why});
  }
  ranked.sort((a,b)=>b.score-a.score);
  if(!ranked.length)return {hits:[],ask:'일치하는 자료가 없습니다. 작업명이나 모델 코드를 확인해 주세요.'};
  const top=ranked[0],near=ranked.filter(r=>r.score>=top.score*.67);
  const ambiguous=near.length>1||top.why.length<clauses.length;
  const ask=ambiguous?'비슷한 제품이 있습니다. 어떤 모델을 찾으시나요? 아래에서 한 모델을 선택하거나 동력과 작업 종류를 함께 입력하세요.':'';
  return {ask,hits:near.slice(0,5).map(({d,why})=>result(d,'자료에서 일치한 단어 · '+[...new Set(why)].join(' / ')))}
 }
};
