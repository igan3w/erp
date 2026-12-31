'use strict'
;(()=>{

const {esc:e,num,won:w,btn:B,card:C,field:F,modal,toast,$,today}=window.O
const {norm,single,group,sum}=window.oraData, A=window.actions
const pages={merge:'품목 통합',paper:'매입 명세서',out:'QR 출고',kit:'세트 원가',serial:'시리얼 이력',ask:'장부 질문'}
const stack=(...s)=>`<div class="stack">${s.join('')}</div>`, row=(...s)=>`<div class="row">${s.join('')}</div>`, note=s=>`<p class="small muted">${e(s)}</p>`,box=s=>`<div class="callout">${e(s)}</div>`,item=(t,s,a='')=>`<div class="item between"><div><strong>${e(t)}</strong>${note(s)}</div>${a}</div>`
const input=(id,title,val='',hint='',type='text')=>F(title,`<input id="st-${id}" type="${type}" value="${e(val)}" placeholder="${e(hint)}" maxlength="200">`)
const select=(id,title,options,val)=>F(title,`<select id="st-${id}">${options.map(([k,s])=>`<option value="${e(k)}"${String(val)===String(k)?' selected':''}>${e(s)}</option>`).join('')}</select>`)
const V=id=>$('st-'+id)?.value.trim()||'',button=(label,act,id='',cls='small')=>B(label,'st-'+act,id,cls),main=(t,a,id)=>button(t,a,id,'primary')
const fresh=()=>({version:1,reviews:[],paper:[],moves:[],kits:[],events:[],text:''})
let data=fresh(),ctx={},page='merge',query='',offset=0,ask='',key='',serial='',pick='',model='',day=today,sets=[],kitName='',kitDay=today,parsed='',qr='',busy=false,epoch=0,seen=null,groups=[],matches=[],sales=new Map()
const draw=()=>ctx.redraw(),clone=x=>JSON.parse(JSON.stringify(x))
const valid=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d)
const money=s=>Number(String(s??'').replace(/,/g,'').trim()),good=n=>Number.isFinite(n)&&n>0&&n<=1e12
const saleSig=s=>JSON.stringify([s.line,s.date,s.name,s.item,s.net])
function index(db){
 seen=db;groups=[];sales=new Map();offset=0;pick='';matches=[]
 if(!db)return
 sales=new Map(db.sorted.map(r=>[String(r.line),r]))
 const list=db.ledger.items.filter(r=>r.name)
 // A single model token is a discovery signal only. Every link needs a specific source and target.
 const code=r=>{
  const m=r.name.normalize('NFKC').toUpperCase().match(/[A-Z]{2,10}[-‐‑–— ]?\d{2,8}[A-Z0-9]*/g)
  return m?.length===1?'M:'+norm(m[0]):'N:'+norm(r.name)
 }
 const conflicts=new Set()
 for(const [name,rows] of group(list,x=>x.name))if(rows.length>1&&new Set(rows.map(r=>norm(r.spec))).size>1)conflicts.add(name)
 for(const [k,rows] of group(list,code)){
  if(rows.length<2)continue
  const specs=new Set(rows.map(r=>norm(r.spec)))
  const risk=specs.size>1?'규격 차이':new Set(rows.map(r=>norm(r.name))).size>1?'모델 일치 · 명칭 차이':'동일 표기 후보'
  const id=JSON.stringify(rows.map(r=>[r.line,r.name,r.spec]))
  groups.push({k,rows,id,risk,conflict:specs.size>1||rows.some(r=>conflicts.has(r.name)),search:norm(rows.map(x=>x.name+' '+x.spec).join('|'))})
 }
}
function merge(){
 const reviews=new Map(data.reviews.map(r=>[r.id,r]))
 matches=groups.filter(r=>r.search.includes(norm(query)))
 offset=Math.min(offset,Math.max(0,Math.floor((matches.length-1)/12)*12))
 return C('표기가 비슷한 품목',stack(note('영문 모델과 숫자, 공백·하이픈, 규격을 대조합니다. 규격이 다르면 보류만 가능합니다. 승인 시 선택한 한 쌍만 검토용 연결표에 추가합니다. 기존 품목과 재고는 유지됩니다.'),
 row(input('filter','품목·모델·규격',query),button('검색','filter'),button('전체','filter','all')),
 row(box(`품목 ${num(ctx.db.ledger.items.length)}행 · 후보 ${num(groups.length)}그룹 · 검토 ${num(groups.filter(g=>reviews.has(g.id)).length)}그룹`)),
 ...matches.slice(offset,offset+12).map((g,i)=>{
 const rev=reviews.get(g.id),j=i+offset
 return `<details class="item"><summary>${e(g.rows[0].name)} 외 ${num(g.rows.length-1)}행 · ${e(g.risk)} · ${e(rev?.state||'대기')}</summary>${stack(
 ...g.rows.slice(0,50).map(r=>item(`${r.line}행 · ${r.name}`,`규격 ${r.spec||'미기재'} · 기준가 ${w(r.base||null)}`)),
 g.rows.length>50?note('처음 50행만 표시합니다.'):'' ,rev?box(rev.state+' · '+rev.detail):'',
 !g.conflict&&g.rows.length<=50?row(...['원문','매입 기준명'].map((label,n)=>select('r'+n+'-'+j,label,g.rows.map(r=>[r.line,r.line+'행 '+r.name]),g.rows[n].line)),button('선택 승인','approve',j)):'',
 rev?.state==='승인'?note('이미 반영한 매입 명칭은 연결표에서 관리하세요.'):button('검토 보류','hold',j)
 )}</details>`}),
 !matches.length?note('해당 후보가 없습니다.'):'',
 row(offset?button('이전','pg',-12):'',note(`${matches.length?offset+1:0}–${Math.min(offset+12,matches.length)} / ${matches.length}`),offset+12<matches.length?button('다음','pg',12):'')))
}
function review(i,yes){
 const g=matches[i];if(!g)return
 let detail=g.risk
 if(yes){
 const [a,b]=[0,1].map(n=>g.rows.find(r=>String(r.line)===V('r'+n+'-'+i)))
 if(g.conflict||!a||!b||a.line===b.line)return toast('같은 규격의 다른 두 행을 선택하세요.')
 if(!confirm(`${a.name} → ${b.name}\n모델·규격·단위를 대조했고 이 표기를 승인할까요?`))return
 if(a.name!==b.name&&ctx.saveAlias(a.name,b.name)===false)return toast('연결표를 확인하세요.')
 detail=`${a.line}행 ${a.name} → ${b.line}행 ${b.name}`+(a.name===b.name?' · 동일 이름 검토만 완료':'')
 }
 data.reviews=data.reviews.filter(r=>r.id!==g.id)
 data.reviews.push({id:g.id,state:yes?'승인':'보류',detail})
 draw()
}
const blank=()=>({name:'',qty:'',unit:'',total:'',ok:false})
function parseText(text){
 return text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean).map(l=>{
  const p=l.normalize('NFKC').replace(/(\d)[ \t]*(?:개|EA|원)(?=\s|$)/gi,'$1').replace(/[₩￦]/g,'').split(/\s+|\s*[|×]\s*/).filter(Boolean)
  const number=s=>/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(s)
  let count=0
  while(count<3&&count+1<p.length&&number(p[p.length-1-count]))count++
  if(count<2)return {...blank(),name:l}
  const [qty,unit,total='']=p.splice(-count)
  return {...blank(),name:p.join(' '),qty,unit,total}
 })
}
const amount=r=>money(r.qty)*money(r.unit)
function ok(r){return r.name.trim()&&good(money(r.qty))&&good(money(r.unit))&&good(amount(r))&&Number.isSafeInteger(amount(r))&&(!r.total||money(r.total)===amount(r))}
function paper(){
 const ready=data.paper.filter(x=>x.ok&&ok(x))
 return stack(C('사진에서 매입 내역 읽기',stack(note('사진을 고르거나 아래 칸에 이미지를 붙여넣으세요. 글자를 직접 붙여넣어도 됩니다. 한 줄에 품목, 수량, 단가, 선택으로 공급가액을 적으세요.'),
 row(`<label class="w-file btn">사진 선택<input id="st-img" type="file" accept="image/*"></label>`,busy?box('사진 읽는 중…'):''),F('원문',`<textarea id="st-text" rows="5" maxlength="80000" placeholder="PCW-5000 2 32,000 64,000">${e(data.text)}</textarea>`),
 row(main('표로 옮기기','parse'),button('빈 행 추가','add'),button('명세서 비우기','reset')))),
 C('명세서 대조',stack(box(`${ready.length} / ${data.paper.length}행 확인 · 확인 공급가액 ${w(ready.reduce((s,r)=>s+amount(r),0))}`),
 note('원문과 각 행을 대조하세요. 수량 × 단가가 공급가액과 달라도 원문의 숫자는 유지됩니다. 수정한 행은 다시 확인하세요.'),
 ...data.paper.map((r,i)=>`<div class="item">${stack(row(...['name','qty','unit','total'].map((k,n)=>input(k+i,['품목','수량','단가 (원)','원문 공급가액 (선택)'][n],r[k]))),row(note(ok(r)?'계산액 '+w(amount(r)):'수량·단가와 계산액 확인 필요'),button(r.ok?'확인 취소':'행 확인','check',i),button('삭제','remove',i)))}</div>`),
 data.paper.length?main('확인한 표 엑셀 저장','export'):''))
 )
}
function capturePaper(){
 if(!$('st-text'))return
 data.text=$('st-text').value
 data.paper.forEach((r,i)=>{for(const k of ['name','qty','unit','total'])if(V(k+i)!==r[k]){r[k]=V(k+i);r.ok=false}})
}
async function image(file){
 if(!file||busy)return
 if(!file.type.startsWith('image/')||file.size>20*1024*1024)return toast('20MB 이하의 사진을 선택하세요.')
 if(!window.oraReadImage)return toast('사진 인식기를 사용할 수 없습니다. 원문을 붙여넣으세요.')
 capturePaper()
 const run=++epoch
 busy=true;draw()
 try{
  const result=String(await window.oraReadImage(file)||'').trim()
  if(epoch!==run)return
  if(!result||result.length>80000)throw Error()
  capturePaper()
  if(!data.text||confirm('기존 원문을 사진 인식 결과로 교체할까요? 검토 중인 표는 유지됩니다.'))data.text=result
 }catch{if(run===epoch)toast('인식하지 못했습니다. 밝은 사진을 다시 선택하거나 글자를 직접 붙여넣으세요.')}
 finally{if(epoch===run){busy=false;draw()}}
}
function exportRows(){
 capturePaper()
 if(!data.paper.length||data.paper.some(r=>!ok(r)||!r.ok))return toast('수량과 단가를 검토하고 모든 행을 확인하세요.')
 const ws=XLSX.utils.aoa_to_sheet([['품목','수량','단가','공급가액'],...data.paper.map(r=>[r.name,money(r.qty),money(r.unit),amount(r)])]),wb=XLSX.utils.book_new()
 XLSX.utils.book_append_sheet(wb,ws,'매입 검토')
 XLSX.writeFile(wb,'매입명세서_검토.xlsx')
}
document.addEventListener('paste',ev=>{
 if(ev.target.id!=='st-text')return
 const img=Array.from(ev.clipboardData?.files||[]).find(f=>f.type.startsWith('image/'))
 if(img){ev.preventDefault();image(img)}
})
document.addEventListener('change',ev=>{if(ev.target.id==='st-img')image(ev.target.files[0])})

const sid=s=>String(s||'').trim().normalize('NFKC').toUpperCase()
const history=s=>data.events.filter(r=>sid(r.serial)===sid(s))
const current=s=>history(s).at(-1)
const transitions={
 '입고':['수리 접수'], '출고':['반품 입고','수리 접수'], '반품 입고':['수리 접수'],
 '수리 접수':['수리 완료'], '수리 완료':['고객 인도','수리 접수'], '고객 인도':['반품 입고','수리 접수']
}
const available=s=>['입고','반품 입고','수리 완료'].includes(s)
function log(serial,model,date,action,proof,state=action){
 data.events.push({serial,model,date,action,proof,state})
}
function readForm(){
 if($('st-serial')){serial=V('serial');model=V('model');day=V('day')}
}
function labelFields(){
 return stack(row(input('serial','시리얼 번호',serial,'예) SN-001'),input('model','품목·모델',model,'예) PCW-5000'),input('day','처리일',day,'','date')),
 row(button('이력 조회','find'),button('QR 라벨','label'),button('카메라 스캔','scan'),button('새 번호','new')))
}
const labelText=()=>JSON.stringify(['ORA-SN1',serial,model])
async function showQR(){
 readForm()
 if(!serial||!model||serial.length>100||model.length>120)return toast('시리얼과 모델을 입력하세요.')
 const h=current(serial)
 if(h&&sid(h.model)!==sid(model))return toast('등록 모델과 다릅니다. 이력을 먼저 확인하세요.')
 const run=epoch
 try{
 const svg=await window.QRCode.toString(labelText(),{type:'svg',margin:4,errorCorrectionLevel:'M',width:228})
 if(run!==epoch||!/^<svg\b/.test(svg))throw Error()
 qr=svg
 modal('시리얼 QR 라벨',stack(row(svg),item(model,serial),note('모델·시리얼만 담은 라벨입니다. 입고는 별도로 등록하세요.'),button('SVG 저장','saveqr')))
 }catch{if(run===epoch)toast('QR 발급에 실패했습니다. 모델과 번호를 확인하세요.')}
}
function downloadQR(){
 if(!qr)return
 const url=URL.createObjectURL(new Blob([qr],{type:'image/svg+xml'}))
 const a=document.createElement('a');a.href=url;a.download='오라테크_QR.svg';a.click()
 setTimeout(()=>URL.revokeObjectURL(url),10000)
}
function find(){
 readForm();const last=current(serial)
 model=last?.model||model;pick=''
 draw()
}
async function scan(){
 const run=epoch
 try{
 const s=(await window.oraScan())?.trim()
 if(!s||run!==epoch)return
 let found=s,product=''
 if(s.startsWith('[')){
  const [v,a,b]=JSON.parse(s)
  if(v!=='ORA-SN1'||typeof a!=='string'||typeof b!=='string'||!b.trim()||b.length>120)throw Error()
  found=a.trim();product=b.trim()
 }
 if(!found||found.length>100||/[\x00-\x1F]|:\/\//.test(found))throw Error()
 const last=current(found)
 if(product&&last&&sid(product)!==sid(last.model))return toast('라벨과 등록 모델이 다릅니다.')
 serial=found;model=last?.model||product;pick='';day=today
 draw();toast('스캔 완료. 번호와 모델을 대조하세요.')
 }catch{if(run===epoch)toast('스캔에 실패했습니다. 번호를 입력해 조회하세요.')}
}
function trace(){
 const h=history(serial),last=h.at(-1)
 return stack(C('시리얼 등록 · 이동 이력',stack(labelFields(),last?box(`${last.model} · ${last.state} · ${last.date}`):note('처음 등록하는 번호는 입고 근거를 남기세요. 이미 있는 번호는 먼저 조회하세요.'),
 row(select('event','작업',(last?transitions[last.state]||[]:['입고']).map(s=>[s,s])),input('proof','처리 근거','','입고 전표, 반품 사유, 수리 내용')),
 row(main('이력 등록','event'),button('매출과 연결해 출고','tab','out')),
 ...h.slice(-100).reverse().map(r=>item(`${r.date} · ${r.action}`,r.proof)))),
 C('최근 처리',stack(...data.events.slice(-12).reverse().map(r=>item(`${r.serial} · ${r.model}`,`${r.date} · ${r.action}`,button('조회','trace',r.serial))),!data.events.length?note('등록한 이력이 없습니다.'):'')))
}
function record(){
 readForm()
 const a=V('event'),proof=V('proof'),last=current(serial)
 if(!serial||!model||!valid(day)||!proof||serial.length>100||model.length>120)return toast('시리얼·모델·처리일·근거를 모두 확인하세요.')
 if(last&&(sid(model)!==sid(last.model)||day<last.date))return toast('등록 모델과 최근 처리일을 확인하세요.')
 if(!(last?transitions[last.state]:['입고'])?.includes(a))return toast('시리얼을 다시 조회하고 현재 상태를 확인하세요.')
 log(serial,model,day,a,proof);draw()
}
function eligible(b){return b&&/^(?:KRW|원|₩|원화)$/i.test(b.currency)&&good(b.unit)&&good(b.qty)}
function choices(name,asOf){
 return (ctx.db?.byName.get(norm(name))||[]).filter(b=>eligible(b)&&b.date<=asOf)
}
const refLabel=b=>`매입 ${b.line}행 · ${b.date} · ${b.raw} · ${w(b.unit)} / 개`
function buySelect(id,bs,value){
 return select(id,'근거 전표',[['','매입행 선택'],...bs.map(b=>[b.line,refLabel(b)])],value)
}
function used(m){return !m.cancelled}
function outgoing(){
 const last=current(serial),sale=sales.get(pick),part=sale&&single(sale.item)
 const options=(ctx.rs||[]).filter(r=>r.net>0&&single(r.item)&&(!model||single(r.item).key===norm(model)))
 const bs=part?choices(part.raw,sale.date):[]
 return stack(C('한 대씩 출고 대조',stack(labelFields(),row(last?box(`${last.model} · ${last.state}`):note('먼저 시리얼 번호를 입고 등록하세요.'),button('입고·이력','tab','serial')),
 note('출고 1건에 매출 한 행과 매입 한 행을 선택합니다. 매출일 이내의 같은 모델 원화 전표만 표시합니다. 사양과 단위, 취소·반품 여부를 확인하세요.'),
 !ctx.db?ctx.file('ledger','전체원장 열기'):stack(
 row(select('sale',(ctx.month||'')+' 매출',[['','매출행 선택'],...options.map(r=>[r.line,`${r.line}행 · ${r.date} · ${r.name} · ${r.item}`])],pick),button('매입 찾기','pick')),
 part?stack(box(`매출 ${sale.line}행 · ${sale.item} · 공급가액 ${w(sale.net)} · 출고 ${data.moves.filter(m=>used(m)&&m.sale===saleSig(sale)).length}/${part.qty}개`),
 bs.length?buySelect('buy',bs):note('출고에 연결 가능한 매입이 없습니다.'),
 bs.length?main('1개 출고 검토','out'):''):''
 ))),C('출고 내역',stack(...data.moves.slice(-50).reverse().map(m=>item(`${m.date} · ${m.serial} · ${m.model} · ${m.cancelled?'취소':'출고'}`,`매출 ${m.line}행 · ${m.client} · 매입 ${m.buy}행 · 단가 ${w(m.unit)}`,!m.cancelled?button('출고 취소','cancel',m.id):'')),!data.moves.length?note('출고 내역이 없습니다.'):'')))
}
function dispatch(){
 readForm()
 const last=current(serial),sale=sales.get(pick),part=sale&&single(sale.item)
 if(!last||!available(last.state)||sid(model)!==sid(last.model)||!valid(day)||day<last.date)return toast('출고 가능한 입고 이력, 모델과 날짜를 확인하세요.')
 if(!part||sale.net<=0||part.key!==norm(model)||sale.date>day||V('sale')!==pick||!ctx.rs.includes(sale))return toast('모델과 매출일을 대조한 뒤 매입 찾기를 누르세요.')
 const b=choices(part.raw,sale.date).find(b=>String(b.line)===V('buy'))
 if(!b)return toast('실제 매입 전표를 선택하세요.')
 const signature=saleSig(sale),source=JSON.stringify([b.line,b.date,b.item,b.cost])
 let ns=0,nb=0
 for(const m of data.moves)if(used(m)){if(m.sale===signature)ns++;if(m.source===source)nb++}
 if(ns+1>part.qty||nb+1>b.qty)return toast('매출 또는 매입 전표 수량을 초과합니다.')
 if(!confirm(`${serial} · ${model}\n매출 ${sale.line}행 · ${sale.name}\n${refLabel(b)}\n규격과 실제 매입 근거를 확인하고 1개 출고를 기록할까요?`))return
 const id=data.moves.length+1
 data.moves.push({id,serial,model,date:day,sale:signature,source,line:sale.line,client:sale.name,buy:b.line,unit:b.unit,before:last.state,event:data.events.length,cancelled:false})
 log(serial,model,day,'출고',`출고 ${id} · 매출 ${sale.line}행 · ${sale.name} · ${refLabel(b)}`)
 pick='';draw()
}
function cancel(id){
 const m=data.moves.find(m=>String(m.id)===String(id))
 if(!m||m.cancelled||data.events[m.event]!==current(m.serial))return toast('후속 이력이 있는 출고는 취소할 수 없습니다. 반품 입고를 기록하세요.')
 if(!confirm(`${m.serial} 출고 연결을 취소하고 이전 상태로 되돌릴까요?`))return
 m.cancelled=true
 log(m.serial,m.model,m.date,'출고 취소',`출고 ${id} 취소 · ${m.before} 상태 복구`,m.before);draw()
}
function captureKit(){
 if(!$('st-kit'))return
 kitName=V('kit');kitDay=V('asof')
 sets.forEach((r,i)=>{
 const name=V('part'+i)
 r.buy=name===r.name?V('ref'+i):''
 r.name=name;r.qty=V('count'+i)
 })
}
function costParts(){
 return sets.map(r=>{
 const b=choices(r.name,kitDay).find(b=>String(b.line)===r.buy)
 const qty=money(r.qty),amount=b&&good(qty)?qty*b.unit:0
 return {name:r.name,qty,amount,buy:b?.line,date:b?.date,unit:b?.unit}
 })
}
function kit(){
 const parts=costParts(),ok=parts.length&&parts.every(p=>good(p.amount)),total=sum(parts,'amount')
 return stack(C('세트 한 개의 구성 원가',stack(note('기준일 이전 및 당일의 원화 매입을 직접 대조하세요. 선택한 단가로 구성 원가를 계산합니다. 부대비와 재고 수불은 별도입니다.'),
 row(input('kit','세트명',kitName),input('asof','기준일',kitDay,'','date')),
 !ctx.db?ctx.file('ledger','전체원장 열기'):'',
 ...sets.map((r,i)=>{
 const bs=choices(r.name,kitDay)
 return `<div class="item">${stack(row(input('part'+i,'구성품 '+(i+1),r.name,'매입 품목 이름'),input('count'+i,'필요 수량',r.qty),button('빼기','delpart',i)),bs.length?buySelect('ref'+i,bs,r.buy):note('품목명 입력 후 매입 조회를 누르세요. 같은 모델의 원화 매입만 표시합니다.'),note(parts[i].amount?'구성 원가 '+w(parts[i].amount):'근거 미선택'))}</div>`
 }),
 row(button('구성품 추가','part'),button('매입 조회 · 재계산','recalc'),button('새 세트','newkit')),
 box(ok?`세트 구성 원가 ${w(total)}`:'모든 구성품의 원가를 확인하면 합계를 표시합니다.'),main('계산표 저장','savekit'))),
 C('저장한 구성표',stack(...data.kits.slice(-30).reverse().map(k=>`<details class="item"><summary>${e(k.name)} · ${e(k.date)} · ${w(k.total)}</summary>${k.parts.map(p=>item(`${p.name} × ${p.qty} · ${w(p.amount)}`,`매입 ${p.buy}행 · ${p.date} · 단가 ${w(p.unit)}`)).join('')}</details>`),!data.kits.length?note('저장한 구성표가 없습니다.'):'')))
}
function saveKit(){
 captureKit();const parts=costParts()
 if(!kitName||!valid(kitDay)||!parts.length||parts.some(p=>!good(p.amount)))return toast('세트명과 날짜, 수량 및 모든 매입 근거를 선택하세요.')
 const k={name:kitName,date:kitDay,parts,total:sum(parts,'amount')}
 if(!confirm(`${k.name} · 구성 원가 ${w(k.total)}\n거래 내역과 수량을 확인하고 저장할까요?`))return
 data.kits.push(k);draw()
}

const examples=['가장 많이 팔면서 이익 적었던 제품','거래처별 매출 순위','모델별 매출 매입 요약','매출','미수','원가 미확인','매출총이익','최근 매입 단가']
// Character n-gram TF-IDF on a small fixed local corpus. Similarity only offers choices.
function suggestionIndex(){
 const examplesByIntent=[
 ['회전은 빠른데 남는 게 없는 물건','많이 나가는데 수익성이 낮은 상품','베스트셀러 중 남는 돈 적은 것','잘 팔리는데 남는 게 없는 품목','수량은 많은데 수익이 낮은 모델'],
 ['고객사별로 큰 곳부터 나열해','어느 업체가 제일 큰손인가요','돈을 많이 쓴 고객은 어디야','누가 제일 많이 사 갔어','구매처 큰손 순서대로 정리'],
 ['물건별로 들어오고 나간 내역','기종마다 얼마나 사고 팔았지','품목별로 사온 것과 판 것 비교','종류별 입출고 금액 정리'],
 ['총 얼마어치 팔았어','장사 얼마나 했니','이번에 판 금액','얼마나 벌어들였나'],
 ['아직 입금 안 된 곳','돈 못 받은 업체','돈 안 준 곳','덜 받은 금액','아직 못 받은 돈 얼마지'],
 ['비용 근거가 부족한 건','사 온 가격을 모르는 물건','매입가 빠진 건'],
 ['팔고 남은 돈','얼마 남겼어','원가 빼면 얼마지'],
 ['얼마에 들여왔지','사온 가격','마지막으로 얼마 주고 샀어']
 ]
 const grams=s=>{
 const a=norm(s).replace(/[^가-힣A-Z0-9]/g,''),v=new Map()
 for(const n of [2,3])for(let i=0;i+n<=a.length;i++){const k=a.slice(i,i+n);v.set(k,(v.get(k)||0)+1)}
 return v
 }
 const docs=examplesByIntent.flatMap((xs,i)=>[examples[i],...xs].map(s=>({i,v:grams(s)}))),df=new Map()
 for(const d of docs)for(const k of d.v.keys())df.set(k,(df.get(k)||0)+1)
 function unit(v){
 let size=0
 for(const [k,n] of v){const w=(1+Math.log(n))*(1+Math.log((docs.length+1)/(1+(df.get(k)||0))));size+=w*w;v.set(k,w)}
 for(const [k,w] of v)v.set(k,w/Math.sqrt(size))
 return v
 }
 docs.forEach(d=>unit(d.v))
 return text=>{
 const q=unit(grams(text)),scores=examples.map(()=>0)
 for(const {v,i} of docs){
 let score=0;for(const [k,n] of v)score+=n*(q.get(k)||0)
 scores[i]=Math.max(scores[i],score)
 }
 return examples.map((s,i)=>({s,score:scores[i]})).filter(x=>x.score>=0.18).sort((a,b)=>b.score-a.score).slice(0,3)
 }
}
const near=suggestionIndex()
function clarify(a,when=''){
 const matches=near(a)
 return stack(box('질문이 모호해 금액 판단을 보류했습니다. 기간과 기준을 지정해 주세요.'),
 matches.length?note('비슷한 질문을 골라 다시 조회하세요.'):note('예시에서 조회할 항목을 선택하세요.'),
 row(...matches.map(r=>button(r.s,'ask',(when+' '+r.s).trim()))))
}
function periodOf(a){
 const y=Number(today.slice(0,4)),base=ctx.month
 const dates=a.match(/(?:19|20)\d{2}-\d\d-\d\d/g)||[]
 if(dates.length===2){
 const [from,to]=dates
 if(!valid(from)||!valid(to)||from>to||!/(~|부터|까지|–|—|\s-\s)/.test(a))return null
 return {label:from+' ~ '+to,test:d=>d>=from&&d<=to,rest:a.replace(from,'').replace(to,'').replace(/부터|까지|~|–|—|\s-\s/g,' ')}
 }
 if(dates.length||/분기|반기|개월|주일|이번\s*주|지난\s*주|오늘|어제|내년|재작년|전년\s*대비/.test(a))return null
 const time=/(?:작년|지난\s*해|전년|올해|금년|(?:19|20)\d{2}\s*년)(?:\s*\d{1,2}\s*월)?|(?:19|20)\d{2}[./-](?:0[1-9]|1[0-2])(?=\D|$)|\d{1,2}\s*월|이번\s*달|당월|지난\s*달|전월|전체|전기간/g
 const tokens=a.match(time)||[]
 const strong=tokens.filter(t=>t!=='전체')
 if(strong.length>1||/\d\s*일|\d\s*(?:~|부터)\s*\d/.test(a))return null
 const s=(strong[0]||tokens[0]||'').replace(/\s/g,''),rest=a.replace(time,' ').trim()
 let label=base
 if(s==='전체'||s==='전기간')label=''
 else if(s==='지난달'||s==='전월'){const d=new Date(base+'-01');d.setUTCMonth(d.getUTCMonth()-1);label=d.toISOString().slice(0,7)}
 else if(s&&!/이번달|당월/.test(s)){
 const m=s.match(/(\d{1,2})월$/)
 let year=/작년|지난해|전년/.test(s)?String(y-1):/올해|금년/.test(s)?String(y):s.match(/^\d{4}/)?.[0]
 if(m&&!(+m[1]>=1&&+m[1]<=12))return null
 label=m?(year||base.slice(0,4))+'-'+m[1].padStart(2,'0'):s.includes('년')||/올해|지난해/.test(s)?year:s.replace(/[./]/,'-')
 }
 return {label:label||'전체',test:d=>d.startsWith(label),rest}
}
const refs=(rs,label)=>rs.length?`${label} ${rs.length}건 · ${rs.slice(0,5).map(r=>r.line).join(', ')}행${rs.length>5?' 외':''}`:`${label} 없음`
function clients(period){
 const rs=ctx.db.sorted.filter(r=>period.test(r.date)),groups=group(rs.filter(r=>r.name),r=>r.name)
 const list=[...groups].map(([name,rs])=>({name,rs,net:sum(rs,'net')})).sort((a,b)=>b.net-a.net)
 return stack(box(`${period.label} · 거래처별 매출 순위 · ${list.length}곳 · 공급가액 합계 ${w(sum(list,'net'))}`),
 note(`동일 상호로 묶고 취소·반품을 포함한 공급가액 순으로 최대 20곳을 표시합니다. 상호 없음 ${rs.length-sum(list.map(x=>({n:x.rs.length})),'n')}행 제외. 근거 번호는 그룹당 최대 5개입니다.`),
 ...list.slice(0,20).map((r,i)=>item(`${i+1}. ${r.name} · ${w(r.net)}`,refs(r.rs,'매출'))))
}
function modelReport(period,rank,needle){
 const models=new Map(),excluded=[0,0]
 function add(r,isBuy){
 if(!period.test(r.date))return
 const amount=isBuy?r.cost:r.net,sign=amount<0?-1:1
 const p=single(sign<0?r.item.replace(/\(-([\d.]+)\)$/,'($1)'):r.item)
 if(!p||!amount){excluded[+isBuy]++;return}
 if(needle&&!p.key.includes(needle))return
 let x=models.get(p.key)
 if(!x){
 x={name:p.raw,key:p.key,rs:[],bs:[],qty:0,bqty:0,net:0,cost:0,unknown:0,ambiguous:(ctx.db.items.get(p.key)||[]).length>1}
 models.set(p.key,x)
 }
 if(isBuy){
 x.bs.push(r)
 if(!/^(?:KRW|원|₩|원화)$/i.test(r.currency)){x.unknown++;return}
 x.bqty+=sign*p.qty;x.cost+=r.cost
 }else{x.rs.push(r);x.qty+=sign*p.qty;x.net+=amount}
 }
 for(const r of ctx.db.sorted)add(r,false)
 if(!rank)for(const r of ctx.db.ledger.buy)add(r,true)
 const all=[...models.values()],list=all.filter(x=>!rank||x.qty>0&&x.net>0).sort((a,b)=>rank?b.qty-a.qty||b.net-a.net:b.net-a.net||b.cost-a.cost)
 const header=`${period.label} · ${rank?'판매량 상위와 매출총이익률':'모델별 매출·매입'}${needle?' · 검색어 '+needle:''} · ${list.length}개 모델`
 const rules=`단일 품목만 집계하고 공백·하이픈·대소문자를 통일했습니다. 취소·반품은 금액 부호로 수량도 차감합니다. 복수·기타·수량 불명·0원 매출 ${excluded[0]}행${rank?'':' / 매입 '+excluded[1]+'행'} 제외. 근거 번호는 자료별 최대 5개입니다.`
 if(!list.length)return stack(box(header+' · 조건에 맞는 근거가 없습니다.'),note(rules))
 const top=list.slice(0,rank?10:20)
 const qty=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:6})
 if(!rank)return stack(box(header),note(rules),note('매출 공급가액 순 최대 20개 · 매입은 해당 기간 원화 전표 총원가입니다. 판매된 물건의 원가와 구분하세요.'),
 ...top.map(x=>item(`${x.name} · 판매 ${qty(x.qty)}개 ${w(x.net)} · 원화 매입 ${qty(x.bqty)}개 ${w(x.cost)}`,`${refs(x.rs,'매출')} / ${refs(x.bs,'매입')}${x.unknown?' · 통화 미확인·외화 '+x.unknown+'행 제외':''}${x.ambiguous?' · 품목 중복, 규격 확인 필요':''}`)))
 let pending=0
 for(const x of top){
 const left=x.rs.filter(r=>!ctx.locked(r)).length
 if(left||x.ambiguous){pending++;x.hold=[x.ambiguous?'품목·규격 중복':'',left?'원가 미확인 '+left+'건':''].filter(Boolean).join(' · ');continue}
 x.confirmed=ctx.confirmed(x.rs);x.profit=x.net-x.confirmed;x.margin=x.profit/x.net
 }
 const pct=n=>(n*100).toFixed(2)+'%'
 const mean=pending?null:sum(top,'profit')/sum(top,'net')
 const message=pending?`${pending}개 모델의 원가 또는 규격 확인이 남아 저마진 비교 판단 보류`:top.length<2?'비교할 다른 모델이 없어 저마진 판단 보류':`상위 ${top.length}개 전체 매출총이익률 ${pct(mean)} 미만 ${top.filter(x=>x.margin<mean).length}개`
 return stack(box(header),note(rules),note(`순판매량·공급가액 양수 모델 중 판매량 순 최대 10개입니다. 동률은 공급가액 순입니다. 잔여 ${all.length-list.length}개 모델은 순판매량 또는 공급가액이 0 이하입니다. 매출총이익률은 (공급가액 − 확인 원가) ÷ 공급가액이며 경비 차감 전입니다.`),box(message),
 ...top.map((x,i)=>item(`${i+1}. ${x.name} · 판매 ${qty(x.qty)}개 · ${x.hold?'판단 보류':`매출총이익 ${w(x.profit)} · ${pct(x.margin)}${mean!==null&&x.margin<mean?' · 저마진':''}`}`,
 `${refs(x.rs,'매출')} · 공급가액 ${w(x.net)} · ${x.hold||'확인 원가 '+w(x.confirmed)}`)))
}
function answer(){
 if(!ask)return note('월, 거래처나 모델, 보고 싶은 항목을 함께 입력하세요.')

 const a=ask.normalize('NFKC').trim(),range=periodOf(a)
 if(!range)return box('기간을 하나만 지정하세요. 연도, 월 또는 2026-01-01 ~ 2026-12-31 형식으로 조회할 수 있습니다.')
 const period=range.label,q=range.rest
 if(/예측|예상|순익|순이익|순수익|영업이익|세금|부가세|재고|얼마나\s*남/.test(a))return box('이 질문은 원장만으로 답을 확정할 수 없습니다. 매출, 매입 단가, 미수, 원가 미확인, 매출총이익을 조회하세요.')
 const client=/거래처|고객|업체/.test(q),model=/제품|모델|품목|상품|기종/.test(q),sales=/매출|판매|공급가|팔[리렸았면서고]/.test(q),buy=/매입|단가/.test(q)
 const rank=/상위|순위|많이|많은|잘\s*팔|판매량|베스트|제일|가장|TOP/i.test(q),low=/이익|마진|수익|남는/.test(q)
 if(/전년대비|증감|추이|추세|변화|증가|감소|제외하고|말고|\d+\s*%/.test(q)||client&&model)return clarify(q,period)
 if(sales&&low&&rank&&!client&&!buy){
 if(/([a-z]{2,}[- ]?\d{2,})|미수|원가\s*미확인/i.test(q))return clarify(q,period)
 return modelReport(range,true,'')
 }
 if(client&&sales&&(rank||/별/.test(q))&&!low&&!buy&&!/미수|외상/.test(q))return clients(range)
 if((model&&/별/.test(q)||buy&&sales)&&!low&&!client&&!rank&&!/미수/.test(q)){
 const needle=norm(q.replace(/(?:품목|제품|모델|기종|상품)별|판매액?|매출액?|매입액?|요약|공급가액?|및|알려\s*줘|현황|비교|내역|합계|정리|보여\s*줘|기간|[·/,+?？!]/g,' ').replace(/^\s*(?:과|와|이랑|하고)\s*$/,''))
 return modelReport(range,false,needle)
 }
 if(rank||/마진율|수익률|별로|판매량|판매\s*수량/.test(q)||sales&&buy||/미수|외상/.test(q)&&(sales||buy||low))return clarify(q,period)
 const mode=/미수|외상|받을\s*돈/.test(a)?'미수':/미확인|미정|모르는/.test(a)?'원가 미확인':/이익|마진/.test(a)?'매출총이익':/매입|단가/.test(a)?'매입 단가':/매출|판매|공급가/.test(a)?'매출':''
 if(!mode)return clarify(q,period)
 const search=norm(q.replace(/전체|전기간|이번\s*달|당월|지난\s*달|전월|매출총이익|매출액?|공급가액?|판매액?|원가|매입가?|단가|미수금?|외상|받을\s*돈|미확인|미정|모르는|마진|이익|최근|최신|합계|총액|내역|목록|얼마(?:야|인가요)?|알려\s*줘|보여\s*줘|조회|건수|[?？!]/g,' ').trim().replace(/(?:의|은|는|을|를|이|가)$/,'').trim())
 const purchase=mode==='매입 단가'
 let rs=(purchase?ctx.db.buys:ctx.db.sorted).filter(r=>range.test(r.date)&&(!search||norm(r.name).includes(search)||norm(r.item).includes(search)))
 const open=r=>Math.max(0,r.total-r.paid)
 if(mode==='미수')rs=rs.filter(r=>r.net>0&&open(r)>0)
 if(mode==='원가 미확인')rs=rs.filter(r=>!ctx.locked(r))
 const title=`${period||'전체 기간'} · ${mode} · ${search?'검색어 '+search+' · ':''}${num(rs.length)}건`
 if(!rs.length)return box(title+' · 조건에 맞는 근거가 없습니다.')
 let result=''
 if(purchase)result=`최근 단일 품목 매입 ${rs[0].date} · ${rs[0].raw} · ${eligible(rs[0])?w(rs[0].unit):'원화 단가 미확인'}`
 else if(mode==='미수')result=`전표별 미수 합계 ${w(rs.reduce((n,r)=>n+open(r),0))} · 반품·상계 전 양수 잔액`
 else if(mode==='원가 미확인')result=`미확인 전표 공급가액 ${w(sum(rs,'net'))}`
 else if(mode==='매출총이익'){
 const left=rs.filter(r=>!ctx.locked(r)).length
 result=left?`원가 미확인 ${left}건으로 계산 보류`:`공급가액 ${w(sum(rs,'net'))} − 확인 원가 ${w(ctx.confirmed(rs))} = ${w(sum(rs,'net')-ctx.confirmed(rs))} · 경비 차감 전`
 }else result=`공급가액 ${w(sum(rs,'net'))} · 부가세 포함 ${w(sum(rs,'total'))}`
 return stack(note(title),box(result),note('근거 중 최근 '+Math.min(20,rs.length)+'행을 표시합니다.'),
 ...rs.slice(0,20).map(r=>purchase?item(`${r.date} · 매입 ${r.line}행 · ${r.item}`,eligible(r)?'단가 '+w(r.unit):'통화 확인 필요'):item(`${r.date} · 매출 ${r.line}행 · ${r.name}`,`${r.item} · 공급가액 ${w(r.net)}`+(mode==='미수'?' · 미수 '+w(open(r)):mode==='매출총이익'&&ctx.locked(r)?' · 원가 '+w(ctx.plans[r.line].cost):''))))
}
function assistant(){
 return C('원장에 물어보기',stack(note('기간이 없으면 선택한 월을 사용합니다. 작년과 올해는 한국 날짜 기준입니다. 비슷한 표현은 이 기기에서 분석해 조회 후보를 제안합니다.'),row(input('ask','질문',ask,'예) 12월 PCW-5000 매출 얼마야?'),main('조회','ask')),
 row(...['작년 '+examples[0],examples[1],examples[2],'이번 달 매출','전체 미수','원가 미확인','매출총이익','최근 매입 단가'].map(s=>button(s,'ask',s))),answer()))
}
function capture(){
 capturePaper();readForm();captureKit()
 if($('st-ask'))ask=V('ask')
}
function reset(){
 ++epoch;busy=false;data=fresh();page='merge';sets=[];kitName='';kitDay=today;serial=model=pick=query=ask=qr='';day=today;seen=null;groups=[];matches=[];sales=new Map();ctx={}
}
function restore(x){
 if(!x){reset();return}
 const t=clone(x),str=v=>typeof v==='string',n=v=>Number.isSafeInteger(v)&&v>0
 if(t.version!==1||!str(t.text)||t.text.length>80000||!['reviews','paper','events','moves','kits'].every(k=>Array.isArray(t[k])&&t[k].length<=60000)
 ||t.reviews.some(r=>!str(r.id)||!['승인','보류'].includes(r.state)||!str(r.detail))
 ||t.paper.some(r=>!['name','qty','unit','total'].every(k=>str(r[k]))||typeof r.ok!=='boolean'||r.ok&&!ok(r))
 ||t.events.some(r=>!['serial','model','date','action','proof','state'].every(k=>str(r[k]))||!r.serial||!r.model||!valid(r.date)||!Object.hasOwn(transitions,r.state))
 ||t.moves.some((r,i)=>r.id!==i+1||!['serial','model','sale','source','client','date','before'].every(k=>str(r[k]))||!valid(r.date)||!n(r.line)||!n(r.buy)||!good(r.unit)||!available(r.before)||typeof r.cancelled!=='boolean'||t.events[r.event]?.serial!==r.serial||t.events[r.event]?.action!=='출고')
 ||t.kits.some(k=>!str(k.name)||!valid(k.date)||!Array.isArray(k.parts)||!k.parts.length||k.parts.some(p=>!str(p.name)||!n(p.buy)||!good(p.qty)||!good(p.unit)||!valid(p.date)||p.date>k.date||p.amount!==p.qty*p.unit)||sum(k.parts,'amount')!==k.total))throw Error('품목 검토 백업의 형식을 확인하세요.')
 reset();data=t
}
Object.assign(A,{
 'st-tab':s=>{if(!Object.hasOwn(pages,s))return;capture();page=s;draw()},
 'st-filter':s=>{query=s?'':V('filter');offset=0;draw()},
 'st-approve':i=>review(i,true),'st-hold':i=>review(i,false),'st-pg':n=>{offset+=Number(n);draw()},
 'st-parse':()=>{capturePaper();const rs=parseText(data.text);if(!rs.length||rs.length>500)return toast('1~500줄의 원문을 입력하세요.');if(!data.paper.length||confirm('검토표를 원문으로 다시 만들까요?')){data.paper=rs;draw()}},
 'st-add':()=>{capturePaper();if(data.paper.length>=500)return toast('한 번에 500행까지 검토하세요.');data.paper.push(blank());draw()},
 'st-remove':i=>{capturePaper();data.paper.splice(+i,1);draw()},
 'st-check':i=>{capturePaper();const r=data.paper[i];if(!r)return;if(ok(r))r.ok=!r.ok;else toast('품목, 수량과 단가, 공급가액을 확인하세요.');draw()},
 'st-export':exportRows,'st-reset':()=>{if(confirm('원문과 현재 명세서 검토표를 비울까요?')){++epoch;busy=false;data.text='';data.paper=[];draw()}},
 'st-label':showQR,'st-saveqr':downloadQR,'st-find':find,'st-scan':scan,
 'st-new':()=>{serial=model=pick='';day=today;draw()},
 'st-event':record,'st-trace':s=>{serial=s;model=current(s)?.model||'';pick='';draw()},
 'st-pick':()=>{readForm();pick=V('sale');draw()},'st-out':dispatch,'st-cancel':cancel,
 'st-part':()=>{captureKit();sets.push({name:'',qty:'1',buy:''});draw()},
 'st-delpart':i=>{captureKit();sets.splice(+i,1);draw()},'st-recalc':()=>{captureKit();draw()},
 'st-newkit':()=>{sets=[];kitName='';kitDay=today;draw()},'st-savekit':saveKit,
 'st-ask':s=>{ask=s||V('ask');draw()}
})
document.addEventListener('input',ev=>{
 const id=ev.target.id||''
 if(id==='st-text')data.text=ev.target.value
 const m=/^st-(name|qty|unit|total)(\d+)$/.exec(id)
 if(m&&data.paper[m[2]]){
  const r=data.paper[m[2]];r[m[1]]=ev.target.value.trim();r.ok=false
  const section=ev.target.closest('section'),button=ev.target.closest('.item')?.querySelector('[data-act="st-check"]')
  if(button)button.textContent='행 확인'
  const summary=section?.querySelector('.callout')
  if(summary)summary.textContent='변경된 행을 확인하면 합계를 다시 계산합니다.'
  const amountLabel=ev.target.closest('.item')?.querySelector('.muted')
  if(amountLabel)amountLabel.textContent=ok(r)?'계산액 '+w(amount(r)):'수량·단가와 계산액 확인 필요'
 }
 if(/^st-(part\d+|count\d+|ref\d+|asof)$/.test(id)){
  const summary=ev.target.closest('section')?.querySelector('.callout')
  if(summary)summary.textContent='수정한 내용은 매입 조회 · 재계산을 눌러 확인하세요.'
 }
})
document.addEventListener('keydown',ev=>{
 if(ev.key==='Enter'&&!ev.isComposing&&['st-filter','st-ask'].includes(ev.target.id)){ev.preventDefault();A[ev.target.id]('')}
})
function render(c){
 ctx=c;if(seen!==c.db)index(c.db)
 const fn={merge,paper,out:outgoing,kit,serial:trace,ask:assistant}[page]
 return stack(row(...Object.keys(pages).map(k=>button(pages[k],'tab',k,k===page?'primary':'small'))),
 note('이 창의 검토 기록입니다. ERP 원본·재고·매출은 변경되지 않습니다. 창을 닫기 전에 백업하세요.'),
 !c.db&&['merge','ask'].includes(page)?C(pages[page],stack(note('전체원장 엑셀을 열면 이 기기에서 분석합니다. 명세서와 시리얼은 원장 없이도 시작할 수 있습니다.'),row(c.file('ledger','전체원장 열기'),button('매입 명세서','tab','paper'),button('시리얼 입고','tab','serial')))):fn())
}
window.oraStock={render,dump:()=>clone(data),restore,clear:reset}

})()
