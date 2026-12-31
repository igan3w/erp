
'use strict'
;(()=>{
 const clean=s=>String(s??'').replace(/[\u0000-\u001f]+/g,' ').trim(), norm=s=>clean(s).normalize('NFKC').toUpperCase().replace(/[\s\-‐‑–—]/g,'')
 const amount=x=>{if(x==null||x==='')return 0;const n=Number(String(x).replaceAll(',',''));if(!Number.isFinite(n)||Math.abs(n)>1e14)throw Error('금액 열을 확인하세요.');return n}
 const iso=x=>{const s=clean(x).replace(/[./ -]/g,'');if(!/^20\d{6}$/.test(s))throw Error('일자 형식이 다른 행이 있습니다.');const t=s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(-2);if(new Date(t+'T12:00Z').toISOString().slice(0,10)!==t)throw Error('일자를 확인하세요.');return t}
 const sum=(list,k)=>list.reduce((s,r)=>s+(Number(r[k])||0),0)
 const generic=s=>!s||/외\s*\d+\s*[종건]|품목[1-9]?$|전자세금|미확인|세트|SET|일괄|설치|수리|운반|운송|택배|출장|공임|제작|가공|기타|부품|잡자재|^상품$|^물품$|^자재$/i.test(s)
 const single=s=>{const m=/^(.+)\((-?[\d.]+)\)$/.exec(clean(s));if(!m||/\(-?[\d.]+\)\s*,/.test(m[1])||!(+m[2]>0)||!Number.isFinite(+m[2])||generic(m[1]))return null;return {raw:m[1].trim(),key:norm(m[1]),qty:+m[2]}}
 function group(rows,key){const m=new Map();for(const r of rows){let k=key(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return m}
 function readBook(buf,kind){
  if(buf.byteLength>40*1024*1024)throw Error('40MB 이하 파일을 사용하세요.')
  const wb=XLSX.read(buf,{dense:true,type:'array',cellHTML:false,cellFormula:false,cellStyles:false,bookVBA:false,sheetRows:60002,sheets:kind==='ledger'?['매출전표','매입전표','품목목록']:kind==='ad'?[0,3]:[0]})
  function sheet(id){const x=wb.Sheets[typeof id==='string'?id:wb.SheetNames[id]]
   if(!x||!x['!ref']||x['!fullref']&&x['!fullref']!==x['!ref'])throw Error('시트 또는 행 수를 확인하세요.')
   const z=XLSX.utils.decode_range(x['!ref']).e
   if(z.c>110||z.r>=60000)throw Error('시트가 너무 큽니다.')
   return XLSX.utils.sheet_to_json(x,{header:1,raw:true,defval:'',blankrows:true})
  }
  if(kind==='ad'){
   const p=sheet(0)[5],r=sheet(3)
   if(!p||r[3]?.[0]!=='등록 키워드'||r[3]?.[5]!=='광고비')throw Error('네이버 주간 광고 분석 엑셀을 선택하세요.')
   return {period:clean(p[0]),imp:amount(p[1]),click:amount(p[2]),spend:amount(p[4]),rows:r.slice(4).filter(a=>a[0]&&typeof a[3]==='number'&&!/합계|총계/.test(a[0])).map(x=>({name:clean(x[0]),click:amount(x[3]),spend:amount(x[5]),acts:amount(x[9])+amount(x[10])+amount(x[11]),quotes:amount(x[11])}))}
  }
  if(kind==='tax'){
   const all=sheet(0),i=all.findIndex(r=>r.includes('작성일자')&&r.includes('승인번호')&&r.includes('공급가액')&&r.includes('세액'))
   if(i<0)throw Error('홈택스 매출전자세금계산서목록을 선택하세요.')
   const h=all[i],c=h.lastIndexOf('상호');if(c<=h.indexOf('상호')||!h.includes('공급받는자사업자등록번호'))throw Error('공급받는자 정보가 필요합니다.')
   const seen=new Set(),out=[]
   all.slice(i+1).forEach((r,j)=>{if(r.every(a=>a===''))return
    const v=k=>r[h.indexOf(k)],id=clean(v('승인번호'))
    if(!id||seen.has(id))throw Error('승인번호가 빈 행이나 중복된 행이 있습니다.');seen.add(id)
    const net=amount(v('공급가액')),vat=amount(v('세액'))
    if(net+vat!==amount(v('합계금액')))throw Error('합계금액을 확인하세요.')
    out.push({line:i+j+2,date:iso(v('작성일자')),name:clean(r[c]),net,vat,total:net+vat,item:clean(v('품목명'))})
   })
   if(!out.length||new Set(out.map(x=>x.date.slice(0,7))).size!==1)throw Error('작성일 기준 한 달치 매출 목록만 선택하세요.')
   return out
  }
  const extract=(name,fields,convert)=>{
   const [h,...rs]=sheet(name),cols=fields.map(k=>h.indexOf(k))
   if(cols.includes(-1))throw Error(name+'의 열 이름을 확인하세요.')
   return rs.flatMap((r,i)=>{if(r.every(x=>x===''))return [];return [convert(cols.map(k=>r[k]),i+2)]})
  }
  const sales=extract('매출전표',['일자','거래처','품목','공급가액','부가세','합계','수금액','순이익'],([d,c,it,s,v,t,p,f],line)=>{
   const net=amount(s),vat=amount(v);if(amount(t)!==net+vat)throw Error('매출 합계가 일치하지 않습니다. '+line+'행')
   return {date:iso(d),name:clean(c),item:clean(it),net,vat,total:net+vat,paid:amount(p),profit:amount(f),line}
  })
  const buy=extract('매입전표',['일자','품목','총원가','통화'],([d,it,v,cur],line)=>({date:iso(d),item:clean(it),cost:amount(v),currency:clean(cur),line}))
  const items=extract('품목목록',['name','spec','buyPrice','sellPrice'],([nm,sp,price,ret],line)=>({name:clean(nm),spec:clean(sp),base:amount(price),retail:amount(ret),line}))
  if(!sales.length)throw Error('매출전표가 비었습니다.')
  return {sales,buy,items}
 }
 function reconcile(ledger,tax){
  const month=tax[0].date.slice(0,7),rows=ledger.sales.filter(x=>x.date.startsWith(month))
  const key=r=>JSON.stringify([r.date,norm(r.name).replace(/주식회사|\(주\)|㈜/g,''),r.net,r.vat])
  const pool=group(rows,key),left=[],pairs=[]
  for(const n of tax){const list=pool.get(key(n));if(list?.length)pairs.push([n,list.shift()]);else left.push(n)}
  return {month,rows,pairs,left,right:[...pool.values()].flat(),delta:sum(rows,'total')-sum(tax,'total')}
 }
 function init(ledger){
  const order=(a,b)=>b.date.localeCompare(a.date)||a.line-b.line
  const sorted=[...ledger.sales].sort(order)
  const months=Array.from(new Set(sorted.map(x=>x.date.slice(0,7))))
  const items=group(ledger.items.filter(x=>x.name),r=>norm(r.name))
  const ambiguous=[...items.values()].filter(rs=>rs.length>1)
  const spent=group(ledger.buy,r=>JSON.stringify([norm(r.item),Math.abs(r.cost)]))
  const buys=ledger.buy.flatMap(x=>{const info=single(x.item)
   if(!info||!x.cost||x.cost<0||spent.get(JSON.stringify([norm(x.item),Math.abs(x.cost)]))?.some(y=>y.cost<0))return []
   return [{...x,...info,unit:x.cost/info.qty}]}).sort(order)
  const byName=group(buys,x=>x.key)
  function ref(sale,alias=''){
   const part=single(sale.item)
   if(!part||sale.net<=0)return {reason:sale.net<=0?'취소·조정':'복수·기타 품목',choices:[]}
   const k=alias?norm(alias):part.key
   const variants=items.get(k)||[],history=(byName.get(k)||[]).filter(x=>x.date<=sale.date)
   const dd=history[0]?.date,choices=history.slice(0,6)
   let reason=''
   if(variants.length>1)reason='품목·규격 중복'
   else if(!dd)reason='이전 매입 근거 없음'
   else if(new Set(history.filter(r=>r.date===dd).map(r=>r.unit)).size!==1)reason='같은 날 단가 상이'
   else reason='매입전표 검토'
   return {...part,choices,reason,master:variants.length===1?variants[0]:null,latest:reason==='매입전표 검토'?history[0]:null}
  }
  const byClient=group(sorted.filter(x=>x.name&&x.net>0&&!/일회성|1회성|미확인|현금판매|^기타$/.test(x.name)),s=>s.name)
  return {ledger,months,sorted,items,ambiguous,buys,byName,ref,byClient}
 }
 window.oraData={clean,norm,amount,single,group,sum,readBook,reconcile,init}
})()
