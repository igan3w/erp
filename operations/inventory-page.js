
'use strict'
;(()=>{
const {$,btn:B,toast,esc:e,close}=O
let db,month='',links=new Map()
function saveAlias(raw,alias){if(!raw||!alias||alias.length>120||raw.length>1500)return false;if(links.has(raw)&&links.get(raw)!==alias&&!confirm('기존 연결을 교체할까요?'))return false;links.set(raw,alias);return true}
function launch(ledger,m=''){
 db=oraData.init(ledger)
 month=db.months.includes(month)?month:db.months.includes(m)?m:db.months[0]||O.today.slice(0,7)
 draw()
}
const file=(k,t)=>`<label class="w-file btn small">${e(t)}<input type="file" accept="${k==='ledger'?'.xlsx':'.json'}" data-warehouse="${k}"></label>`
window.draw=()=>{
 const body=oraStock.render({db,rs:db?db.sorted.filter(r=>r.date.startsWith(month)):[],month,plans:{},ad:null,confirmed:()=>0,locked:()=>false,file,redraw:()=>draw(),saveAlias})
 $('app').innerHTML=`<main class="w-desk stack" style="width:100%;max-width:1140px;margin:0 auto;padding:16px 14px 100px"><div class="between"><div><h1 style="font-size:22px">입출고 관리</h1><span class="small muted">${db?'매출 '+db.ledger.sales.length+'건 · 매입 '+db.ledger.buy.length+'건 · 품목 '+db.ledger.items.length+'개':'원장 연결 전'}</span></div><div class="row">${db?`<select id="ops-month" aria-label="매출 월" style="width:auto">${db.months.map(m=>`<option${m===month?' selected':''}>${e(m)}</option>`).join('')}</select>`:file('ledger','원장 열기')}${B('작업 파일 저장','ops-save','','primary small')}${file('load','작업 파일 열기')}</div></div>${body}<p class="small muted">원장 원본에는 영향을 주지 않습니다. 이 창의 기록을 JSON으로 보관하고 대표실의 작업 파일 관리에서도 열 수 있습니다. 장부 질문의 이익은 원가 확정 후 대표실에서 확인하세요.</p></main>`
}
Object.assign(actions,{'ops-save':()=>{if(confirm('사내 검토 기록을 이 기기에 저장할까요?'))oraExport('오라테크_입출고_'+O.today+'.json',JSON.stringify({format:'ora-stock-1',stock:oraStock.dump(),links:[...links]}))},dismiss:close})
document.addEventListener('click',async ev=>{
 const a=ev.target.closest('[data-act]');if(!a)return
 try{await actions[a.dataset.act](a.dataset.id||'',a)}catch{toast('입력 조건을 다시 확인해 주세요.')}
})
document.addEventListener('change',async ev=>{
 const t=ev.target
 if(t.id==='ops-month'){month=t.value;draw();return}
 if(!t.dataset.warehouse||!t.files?.[0])return
 const f=t.files[0];t.value=''
 try{
  if(f.size>40*1024*1024)throw Error()
  if(t.dataset.warehouse==='ledger')launch(oraData.readBook(await f.arrayBuffer(),'ledger'))
  else{
   const v=JSON.parse(await f.text())
   if(!['ora-stock-1','ora-desk-3'].includes(v.format)||!Array.isArray(v.links)||v.links.some(x=>!Array.isArray(x)||x.length!==2||x.some(y=>typeof y!=='string'||y.length>1500)))throw Error()
   if(!confirm('이 창의 입출고 검토 결과를 파일의 내용으로 바꿀까요?'))return
   oraStock.restore(v.stock);links=new Map(v.links);draw()
  }
 }catch{toast('파일을 열지 못했습니다. 형식과 원장을 확인해 주세요.')}
})
window.oraInventoryOpen=launch
draw()
})()
