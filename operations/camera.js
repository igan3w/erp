
'use strict'
;(()=>{
let engine,job=false
function crop(file,limit,upscale=false){
 if(!file||file.size>20*1024*1024||!/^image\/(jpe?g|png|bmp|webp)$/i.test(file.type))throw Error('20MB 이하 JPG, PNG, WEBP, BMP 이미지를 선택하세요.')
 return createImageBitmap(file).then(im=>{
  const c=document.createElement('canvas'),ratio=Math.min(upscale?2:1,limit/Math.max(im.width,im.height))
  c.width=Math.ceil(im.width*ratio);c.height=Math.ceil(im.height*ratio)
  const g=c.getContext('2d',{willReadFrequently:true})
  g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);im.close()
  return c
 })
}
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
async function worker(){
 if(!window.oraVisionData)await new Promise((resolve,reject)=>{
   const t=document.createElement('script')
   t.src='vision-data.js';t.onload=resolve;t.onerror=()=>reject(Error('문자 인식 파일을 불러오지 못했습니다.'))
   document.head.appendChild(t)
 })
 const {core,script,kor,eng}=window.oraVisionData
 // Tesseract 7 expects the language IDs for Init, even with in-memory traineddata.
 const initLang=";self.addEventListener('message',e=>{const d=e.data;if(d?.action==='initialize'&&Array.isArray(d.payload?.langs))d.payload.langs=d.payload.langs.map(l=>typeof l==='string'?l:l.code).join('+')},true);\n"
 const u=URL.createObjectURL(new Blob([bytes(core),initLang,bytes(script)],{type:'text/javascript'}))
 try{
  const w=await Tesseract.createWorker([{code:'kor',data:bytes(kor)},{code:'eng',data:bytes(eng)}],1,{workerPath:u,workerBlobURL:false,corePath:'./ocr-core.js',langPath:'./ocr-data',cacheMethod:'none',gzip:true,errorHandler:()=>{}})
  await w.setParameters({preserve_interword_spaces:'1',tessedit_pageseg_mode:'6'})
  return w
 }finally{URL.revokeObjectURL(u)}
}
window.oraReadImage=async file=>{
 if(job)throw Error('진행 중인 인식이 끝날 때까지 기다려 주세요.')
 let timer
 job=true
 try{
  const canvas=await crop(file,2300,true)
  const timeout=new Promise((_,r)=>{timer=setTimeout(()=>r(Error('문자 인식 시간이 초과되었습니다. 표 부분만 잘라서 다시 시도하세요.')),100000)})
  engine=worker()
  const w=await Promise.race([engine,timeout])
  const result=await Promise.race([w.recognize(canvas),timeout])
  return result.data.text.trim()
 }finally{job=false;clearTimeout(timer);if(engine)engine.then(x=>x.terminate()).catch(()=>{});engine=null}
}
window.oraReadQR=async file=>{
 const c=await crop(file,1800),v=c.getContext('2d').getImageData(0,0,c.width,c.height)
 const answer=jsQR(v.data,v.width,v.height)
 if(!answer?.data)throw Error('QR을 찾지 못했습니다. 가까이 찍거나 일련번호를 직접 입력하세요.')
 return answer.data
}
window.oraScan=()=>new Promise((ok,fail)=>{
 const t=document.createElement('input');t.type='file';t.accept='image/*'
 t.onchange=()=>{if(t.files[0])oraReadQR(t.files[0]).then(ok,fail);else ok('')}
 t.oncancel=()=>ok('');t.click()
})
window.oraExport=(name,content,mime='application/json')=>{
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([content],{type:mime}))
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)
}
})()
