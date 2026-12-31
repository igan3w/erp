
'use strict'
window.modules=Object.create(null)
window.actions=Object.create(null)
window.O=(()=>{
const $=id=>document.getElementById(id),prefix='ora.office.1.',cache=new Map()
let temporary=false
const today=new Date(Date.now()+9*36e5).toISOString().slice(0,10)
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const num=v=>Number.isFinite(+v)?Math.round(+v).toLocaleString('ko-KR'):'—'
const won=v=>v===null||v===undefined||v===''?'미확인':num(v)+'원'
function read(k,fallback){
 try{
 const s=cache.has(k)?cache.get(k):localStorage.getItem(prefix+k)
 if(s!=null)return JSON.parse(s)
 }catch{}
 return fallback
}
function save(k,v){
 let s=JSON.stringify(v)
 try{localStorage.setItem(prefix+k,s);cache.delete(k)}
 catch{cache.set(k,s);temporary=true;setTimeout(()=>toast('저장 공간을 사용할 수 없어 현재 창에서만 유지합니다.'),340)}
}
function clear(){
 for(let k of Object.keys(localStorage))if(k.startsWith(prefix))localStorage.removeItem(k)
 cache.clear()
}
function icon(name,size=18){
 return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${window.glyphs[name]||window.glyphs.circle}</svg>`
}
const btn=(label,a,id='',kind='')=>`<button type="button" class="btn ${esc(kind)}" data-act="${esc(a)}" data-id="${esc(id)}">${esc(label)}</button>`
const action=(a,id,content,c='')=>`<button type="button" class="${c}" data-act="${esc(a)}" data-id="${esc(id)}">${content}</button>`
const ib=(a,id,ico,label,c='')=>`<button type="button" class="iconbtn ${c}" data-act="${esc(a)}" data-id="${esc(id)}" aria-label="${esc(label)}" title="${esc(label)}">${icon(ico,21)}</button>`
const card=(title,body,extra='')=>`<section class="panel">${title||extra?`<div class="between panel-title"><h2>${esc(title)}</h2>${extra}</div>`:''}${body}</section>`
const field=(name,input)=>`<label class="field"><span>${esc(name)}</span>${input}</label>`
function tabs(page,items,active){
 return `<nav class="tabs" aria-label="세부 메뉴">${items.map(([id,label])=>`<a href="#/${page}/${id}" class="${id===active?'active':''}" ${id===active?'aria-current="page"':''}>${esc(label)}</a>`).join('')}</nav>`
}
function toast(msg){
 const bar=$('toast');bar.textContent=msg;bar.classList.add('open')
 if($('modal').open){$('modal-status').textContent=msg}
 clearTimeout(toast.timer);toast.timer=setTimeout(()=>bar.classList.remove('open'),3100)
}
function close(){if($('modal').open)$('modal').close()}
function modal(title,body){
 const d=$('modal')
 d.innerHTML=`<div class="between dialog-top"><h2 id="dialog-title">${esc(title)}</h2>${ib('dismiss','','x','닫기')}</div><div class="dialog-body">${body}<div id="modal-status" role="status"></div></div>`
 if(!d.open)d.showModal()
 d.scrollTop=0
}
const leads=[
 {id:'l1',name:'한빛산림조합',model:'PCW-5000',amount:1960000,days:7,repeat:false},
 {id:'l2',name:'대경산업',model:'DU-300A',amount:1690000,days:4,repeat:false},
 {id:'l3',name:'이든테크',model:'LK-DA-1T',amount:1280000,days:65,repeat:true},
 {id:'l4',name:'청솔전력',model:'CP-500',amount:1650000,days:8,repeat:false},
 {id:'l5',name:'서진물류',model:'PCW-3000LI',amount:2110000,days:3,repeat:false},
 {id:'l6',name:'태림산업',model:'PCA-1260',amount:720000,days:91,repeat:true}]
return {esc,won,num,icon,btn,card,field,modal,close,toast,go:(...a)=>window.go(...a),draw:()=>window.draw(),read,save,today,tabs,$,action,ib,leads,clear,temporary:()=>temporary}
})()
