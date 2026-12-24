import {prepare,exportData,norm,core} from './catalog.mjs'
import {compile,search,compareQuery,closestReplacements} from './search.mjs'
import {icon,settings,esc,opts,filters,filterHTML,card,fits,filterValueLabel,tableHTML,notes} from './ui.mjs'
import {buildPdf,buildXlsx} from './export.mjs'

const $=id=>document.getElementById(id)
const dialog=$('modal')
const keys=Object.keys(settings)
const initial=()=>({q:'',sel:new Set(),filters:new Map(),openGroups:new Set(),sort:'',disc:false,cmd:null,replacementKey:null,replacementManual:false})
const states=Object.fromEntries(keys.map(k=>[k,initial()]))
let key,cat,state,all,version,visible=[],pending=null,stale=false,detail=null
let only=false,hide=false,timer,query,changed=false
const today=s=>new Date(s).toLocaleDateString('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Asia/Ho_Chi_Minh'})
function message(s) {
  $('toast').textContent=s
  $('toast').hidden=false
  clearTimeout(timer)
  timer=setTimeout(()=>$('toast').hidden=true,3800)
}
function banner(s='') {
  $('notice').hidden=!s
  $('notice').innerHTML=esc(s)+(s?' <button data-act="refresh">Kiểm tra lại</button>':'')
}
function drawer(show) {
  document.body.classList.toggle('drawer',show)
  $('shade').hidden=!show
  if(show)$('hideFilters').focus()
}
function goTab() {
  if(!all)return
  drawer(false)
  if(dialog.open)dialog.close()
  key=keys.find(k=>location.hash==='#'+k)||'router'
  state=states[key]
  cat=all[key]
  const meta=settings[key]
  document.body.dataset.tab=key
  document.title=meta.title+' · So sánh DrayTek'
  $('tabs').innerHTML=keys.map(k=>`<a href="#${k}" ${k===key?'aria-current="page"':''}>${icon(k)}${settings[k].name}</a>`).join('')
  $('title').textContent=meta.title
  $('q').placeholder='Tìm model hoặc nhu cầu, ví dụ: '+meta.examples[0]
  $('q').value=state.q
  $('disc').checked=state.disc
  $('sort').innerHTML=opts([['','Theo bảng gốc'],['name','Tên model A–Z'],...Object.entries(meta.basics).map(([k,v])=>[k,v+' ↓'])],state.sort)
  $('filters').innerHTML=filterHTML(cat.sets,state)
  $('notes').innerHTML=notes(cat)
  render()
}
function renderHints() {
  const cmd=state.cmd
  let out=''
  if(cmd){
    const errors=[cmd.missing.length?'Không tìm thấy '+cmd.missing.join(', '):'',cmd.ambiguous.length?'Cần chọn rõ model '+cmd.ambiguous.join(', '):'',cmd.over?'Chỉ chọn tối đa 4 model.':''].filter(Boolean)
    out=`<strong>Đã chọn ${state.sel.size}/4</strong> ${[...state.sel].map(id=>esc(cat.byId.get(id)?.name)).join(', ')} <span class="problem">${esc(errors.join(' · '))}</span>`
    if(state.sel.size>=2)out+=' <button data-act="compare">So sánh ngay</button>'
    else out+=' Nhập model cách nhau bằng dấu phẩy.'
  }else if(query.conditions.length){
    out='<strong>Đã hiểu</strong>'+query.conditions.map((x,i)=>x.a!=null&&x.a>=0?`<button class="token" title="Bỏ điều kiện" data-remove="${i}">${esc(x.label)} ×</button>`:`<span class="token">${esc(x.label)}</span>`).join('')
    if(query.unknown.length)out+=`<span class="problem">Chưa nhận diện được “${esc(query.unknown.join(' '))}”</span>`
    if(query.reference&&state.sel.size>=2)out+='<button class="quick-compare" data-act="compare">So sánh ngay '+state.sel.size+' thiết bị</button>'
    if(query.reference&&visible.length===1)out+='<span class="problem">Chưa có model thay thế phù hợp.</span>'
  }else{
    out='Thử tìm '+settings[key].examples.map(q=>`<button data-search="${esc(q)}">${esc(q)}</button>`).join('')
  }

  const q=norm(state.q)
  if(!cmd&&q.length>=2&&query.unknown.length) {
    let suggested=cat.rules.flatMap(r=>r.phrases).filter(p=>!p.includes('{n}')&&!p.includes('{model}')&&norm(p).startsWith(q))
    if(key==='router'&&['ids','ips','ids/ips'].includes(q)){
      suggested=['Suricata','IDS/IPS license','IDS/IPS sắp có']
      out='<strong>Bạn muốn xem mục nào?</strong>'
    } else if(suggested.length)out+=' · Thử tìm'
    out+=[...new Set(suggested)].slice(0,5).map(p=>'<button data-search="'+esc(p)+'">'+esc(p)+'</button>').join('')
  }
  $('hints').innerHTML=out
}
function renderBar(){
  const ids=[...state.sel]
  $('bar').hidden=!ids.length
  document.body.classList.toggle('picked',!!ids.length)
  $('bar').innerHTML=`<div class="wrap between"><div class="selrow"><b>Đã chọn ${ids.length}/4</b>${ids.map(id=>`<button data-drop="${esc(id)}" title="Bỏ chọn">${esc(cat.byId.get(id).name)} ×</button>`).join('')}</div>
  <div class="spread"><button class="link" data-act="unselect">Bỏ chọn tất cả</button><button class="primary" data-act="compare" ${ids.length<2?'disabled':''}>${icon('compare')} So sánh</button></div></div>`
}
function render(){
  query=search(cat,state.cmd?'':state.q,cat.patterns)
  const reference=query.reference
  const replacementKey=reference?norm(state.q):null
  if(state.replacementKey!==replacementKey){
    state.replacementKey=replacementKey
    state.replacementManual=false
  }
  const autoPick=!!reference&&!state.replacementManual
  // Automatic choices follow the current filters until the customer edits any
  // checkbox. Old selections must not accidentally admit discontinued options.
  if(autoPick)state.sel=new Set()
  const applied=[...state.filters].map(([id,v])=>[cat.filterMap.get(id),v]).filter(([f])=>f)
  visible=cat.models.filter(m=>m.id===reference?.id||((state.disc||!m.disc||query.exactModel||state.sel.has(m.id))&&query.test(m)&&fits(m,applied)))
  const closest=reference?closestReplacements(query,visible):[]
  if(autoPick)state.sel=new Set([reference.id,...closest.slice(0,3).map(m=>m.id)])
  $('sort').options[0].textContent=reference?'Theo độ tiệm cận':'Theo bảng gốc'
  if(state.sort==='name')visible.sort((a,b)=>a.name.localeCompare(b.name,'vi',{numeric:true}))
  else if(state.sort)visible.sort((a,b)=>(b.stats[state.sort]??-1)-(a.stats[state.sort]??-1))
  else if(reference)visible=[reference,...closest]
  else if(query.rank)visible.sort((a,b)=>query.rank(a)-query.rank(b))
  if(reference)visible.sort((a,b)=>Number(b.id===reference.id)-Number(a.id===reference.id))
  if(state.cmd)visible.sort((a,b)=>Number(state.sel.has(b.id))-Number(state.sel.has(a.id)))
  $('clear').hidden=!state.q
  $('summary').innerHTML=`${visible.length} thiết bị <small>/ ${cat.models.length} model</small>`
  $('mobileFilters').innerHTML=icon('filter')+' Bộ lọc'+(applied.length?' ('+applied.length+')':'')
  $('apply').textContent=`Xem ${visible.length} thiết bị`
  for(const group of $('filters').querySelectorAll('[data-filter-group]')){
    const n=(cat.sets.get(group.dataset.filterGroup)||[]).filter(f=>state.filters.has(f.id)).length
    const badge=group.querySelector('.filter-count')
    badge.hidden=!n
    badge.textContent=n
  }
  $('chips').innerHTML=applied.map(([f,v])=>`<button data-unfilter="${esc(f.id)}">${esc(filterValueLabel(f,v))} ×</button>`).join('')
  renderHints()
  const suggest=cat.models.filter(m=>core(state.q).length>=2&&m.core.includes(core(state.q).slice(0,3))).slice(0,4)
  $('grid').innerHTML=visible.length ? visible.map(m=>card(cat,m,state.sel.has(m.id),query)).join('') :
    `<div class="empty"><h3>Chưa có thiết bị phù hợp</h3><p>Thử bỏ bớt một điều kiện hoặc kiểm tra lại tên model.</p>${suggest.map(m=>`<button class="secondary" data-search="${esc(m.name)}">${esc(m.name)}</button> `).join('')}<button class="primary" data-act="reset">Xóa tìm kiếm và bộ lọc</button></div>`
  $('grid').setAttribute('aria-busy','false')
  renderBar()
}
function input(q){
  if(!cat)return
  $('q').value=state.q=q
  state.cmd=compareQuery(cat,q)
  if(state.cmd){
    state.sel=new Set(state.cmd.chosen)
    if(state.filters.size) {
      state.filters.clear()
      $('filters').innerHTML=filterHTML(cat.sets,state)
    }
  }
  render()
}
function choose(id,yes) {
  if(yes&&state.sel.size>=4&&!state.sel.has(id)){
    const msg='Chọn tối đa 4 model. Hãy bỏ một model trước khi thêm.'
    if(dialog.open)$('exportStatus').textContent=msg
    else message(msg)
    return false
  }
  if(query.reference)state.replacementManual=true
  if(yes&&id===query.reference?.id)state.sel=new Set([id,...state.sel])
  else if(yes)state.sel.add(id)
  else state.sel.delete(id)
  render()
  return true
}
const selected=()=>detail?[cat.byId.get(detail)]:[...state.sel].map(id=>cat.byId.get(id))
const options=()=>detail?{hide}:{diff:only}
function showModal(id=null,reset=true){
  detail=id
  const list=selected()
  if(!list[0]||!detail&&list.length<2)return
  const idx=visible.findIndex(m=>m.id===id)
  const y=reset?0:$('tableBox').scrollTop
  const x=reset?0:$('tableBox').scrollLeft
  dialog.classList.toggle('detail',!!detail)
  $('modalHead').innerHTML=`<div class="between"><h2 id="mtitle">${id?esc(list[0].name):'So sánh '+list.length+' thiết bị'}</h2><button class="close" aria-label="Đóng" data-act="close">×</button></div>
    <div class="modalCtrl">
    <label class="check"><input id="option" type="checkbox" ${(id?hide:only)?'checked':''}>${id?'Ẩn dòng trống và không hỗ trợ':'Chỉ hiện điểm khác nhau'}</label>
    ${id?`<button data-act="prev" ${idx<=0?'disabled':''}>${icon('back')} Trước</button><button data-act="next" ${idx<0||idx>=visible.length-1?'disabled':''}>Sau ${icon('next')}</button><button data-act="toggle">${state.sel.has(id)?'Bỏ so sánh':'+ So sánh'}</button>`:'<small>Nền vàng đánh dấu dòng khác nhau</small>'}</div>`
  $('tableBox').innerHTML=tableHTML(cat,list,options())
  $('modalFoot').innerHTML=`<small id="exportStatus">Bản ${esc(version.hash.slice(0,8))} · ${today(version.built)}</small>
    ${(detail?hide:only)?'<label class="exportcheck"><input type="checkbox" id="complete">Xuất toàn bộ</label>':''}
    <button class="secondary" data-format="xlsx">${icon('file')} Xuất Excel</button><button class="primary" data-format="pdf">${icon('file')} Xuất PDF</button>`
  if(!dialog.open)dialog.showModal()
  $('tableBox').scrollTo(x,y)
}
async function download(fmt) {
  const previous=version.hash
  const ids=selected().map(m=>m.id).join('|')
  const whole=$('complete')?.checked
  const opts=whole?{}:options()
  const before=JSON.stringify(opts)
  $('exportStatus').textContent='Đang kiểm tra phiên bản…'
  dialog.querySelectorAll('[data-format]').forEach(b=>b.disabled=true)
  try{
    await refresh()
    if(!dialog.open||previous!==version.hash||ids!==selected().map(m=>m.id).join('|')||before!==JSON.stringify($('complete')?.checked?{}:options()))return
    if(stale&&!confirm('Chưa xác minh được bản mới. Xuất từ dữ liệu ngày '+today(version.built)+'?')){ $('exportStatus').textContent='Đã hủy xuất file.';return }
    const d=exportData(cat,selected(),opts,version)
    const blob=fmt==='pdf'?buildPdf(d):buildXlsx(d)
    const url=URL.createObjectURL(blob)
    const a=document.createElement('a')
    a.href=url
    a.download=d.file+'.'+fmt
    dialog.append(a)
    a.click()
    a.remove()
    setTimeout(()=>URL.revokeObjectURL(url),60000)
    $('exportStatus').textContent='Đã tạo '+fmt.toUpperCase()+' · '+version.hash.slice(0,8)
  }catch(e){
    $('exportStatus').textContent='Chưa xuất được file. '+e.message
  }finally{
    dialog.querySelectorAll('[data-format]').forEach(b=>b.disabled=false)
  }
}

function trigger(action){
  switch(action){
    case 'dismiss': drawer(false);break
    case 'resetFilters':state.filters.clear();state.openGroups.clear();state.disc=false;$('disc').checked=false;$('filters').innerHTML=filterHTML(cat.sets,state);render();break
    case 'reset':trigger('resetFilters');input('');break
    case 'unselect':state.sel.clear();if(query.reference)state.replacementManual=true;if(state.cmd)input('');else render();break
    case 'compare':showModal();break
    case 'prev':case 'next':{
      const i=visible.findIndex(m=>m.id===detail)
      const m=visible[i+(action==='next'?1:-1)]
      if(m)showModal(m.id)
      break
    }
    case 'toggle':if(choose(detail,!state.sel.has(detail)))showModal(detail,false);break
    case 'close':dialog.close();break
    case 'refresh':refresh(true);break
  }
}
document.addEventListener('click',e=>{
  const button=e.target.closest('button')
  if(!button||button.disabled)return
  const d=button.dataset
  if(d.act)return trigger(d.act)
  if(!cat)return
  if(d.open)showModal(d.open)
  if(d.drop)choose(d.drop,false)
  if(d.search)input(d.search)
  if(d.format)download(d.format)
  if(d.unfilter){
    state.filters.delete(d.unfilter)
    $('filters').innerHTML=filterHTML(cat.sets,state)
    render()
  }
  if(d.remove!=null) {
    const c=query.conditions[Number(d.remove)]
    const raw=state.q.trim().replace(/\s+/g,' ')
    input((raw.slice(0,c.a)+' '+raw.slice(c.b)).trim())
  }
})
document.addEventListener('change',e=>{
  const el=e.target
  if(el.dataset.choose&&!choose(el.dataset.choose,el.checked))el.checked=false
  if(el.id==='option'){
    if(detail)hide=el.checked
    else only=el.checked
    showModal(detail)
    $('option').focus()
  }
})
$('filters').addEventListener('toggle',e=>{
  if(!state||!e.target.dataset.filterGroup||!e.target.isConnected)return
  const name=e.target.dataset.filterGroup
  if(e.target.open)state.openGroups.add(name)
  else state.openGroups.delete(name)
},true)
$('filters').oninput=e=>{
  const el=e.target,id=el.dataset.filter
  if(!id||el.disabled)return
  let v=el.type==='checkbox'?el.checked:el.value
  if(el.type==='range'){
    const values=JSON.parse(el.dataset.values),labels=JSON.parse(el.dataset.labels),i=Number(el.value)
    v=i?String(values[i-1]):''
    const text=i?'≥ '+labels[i-1]:'Bất kỳ'
    el.setAttribute('aria-valuetext',text)
    const badge=el.closest('.filter-range').querySelector('[data-range-label]')
    badge.textContent=text
  }
  if(v&&!(el.type==='number'&&Number(v)<0))state.filters.set(id,v)
  else state.filters.delete(id)
  render()
}
$('mobileFilters').onclick=()=>{if(cat)drawer(true)}
$('shade').onclick=()=>drawer(false)
document.addEventListener('keydown',e=>{if(e.key==='Escape')drawer(false)})
$('q').oninput=e=>input(e.target.value)
$('q').onkeydown=e=>{if(e.key==='Enter')$('go').click()}
$('go').innerHTML='Tìm kiếm'+icon('right')
$('go').setAttribute('aria-label','Tìm kiếm')
$('go').onclick=()=>{if(!cat)return;input($('q').value);if(state.cmd&&state.sel.size>=2&&!state.cmd.missing.length)showModal()}
$('clear').onclick=()=>{input('');$('q').focus()}
$('lens').innerHTML=icon('search')
$('disc').onchange=()=>{state.disc=$('disc').checked;render()}
$('sort').onchange=()=>{state.sort=$('sort').value;render()}
$('version').onclick=()=>refresh(true)
window.addEventListener('hashchange',goTab)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()})
setInterval(()=>{if(!document.hidden)refresh()},300000)

async function get(path) {
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),9500)
  try{
    const r=await fetch(path,{cache:'no-store',signal:controller.signal})
    if(!r.ok)throw Error('HTTP '+r.status)
    return await r.arrayBuffer()
  }finally{clearTimeout(timer)}
}
const decode=b=>JSON.parse(new TextDecoder().decode(b))
async function sync(manual) {
  const next=decode(await get('./version.json?t='+Date.now()))
  if(!/^[a-f0-9]{64}$/.test(next.hash)||next.schema!==1)throw Error('Phiên bản chưa hợp lệ.')
  if(!/^[a-f0-9]{12}$/.test(next.app))throw Error('Mã giao diện không hợp lệ.')
  if(next.app!=='__APP_VERSION__'){
    if(!version && !location.search.includes('app='+next.app)){
      location.replace(location.pathname+'?app='+next.app+location.hash)
      return
    }
    stale=true
    $('notice').hidden=false
    $('notice').innerHTML='Đã có phiên bản giao diện mới. <a class="link" href="?app='+esc(next.app)+esc(location.hash)+'">Tải lại trang</a>'
    return
  }
  if(version?.hash!==next.hash){
    const bytes=await get('./catalog.'+next.hash+'.json')
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
    if(hash!==next.hash)throw Error('Dữ liệu không đồng bộ.')
    const data=decode(bytes),fresh={}
    for(const k of keys){
      const c=prepare(data[k],k)
      c.patterns=compile(c)
      c.sets=filters(c)
      c.filterMap=new Map([...c.sets.values()].flat().map(x=>[x.id,x]))
      fresh[k]=c
    }
    const wasOpen=dialog.open
    const notices=[]
    if(all)for(const k of keys) {
      const current=states[k]
      for(const id of new Set([...current.sel,...(k===key&&wasOpen&&detail?[detail]:[])])){
        const old=all[k].byId.get(id),m=fresh[k].byId.get(id)
        if(!m){current.sel.delete(id);notices.push('Đã bỏ '+old.name);continue}
        const fields=fresh[k].rows.filter(r=>m.field(r.id)!==old.field(r.id)).map(r=>r.label)
        const removed=all[k].rows.filter(r=>!fresh[k].fields.has(r.id)).map(r=>r.label)
        if(fields.length||removed.length)notices.push(old.name+' · '+[...fields,...removed].join(', '))
      }
      for(const [id,v] of current.filters){
        const f=fresh[k].filterMap.get(id)
        if(!f||(['select','rank'].includes(f.type)&&!f.values.includes(v)))current.filters.delete(id)
      }
    }
    changed=!!version
    version=next
    all=fresh
    if(!key&&$('q').value)states[keys.find(k=>location.hash==='#'+k)||'router'].q=$('q').value
    goTab()
    if(wasOpen&&(detail?cat.byId.has(detail):state.sel.size>=2)){
      showModal(detail)
      $('exportStatus').textContent='Dữ liệu mới. Kiểm tra lại trước khi xuất. '+notices.join(' · ')
    }
    if(changed)message('Đã cập nhật dữ liệu. '+notices.join(' · '))
  }else if(manual)message('Đang dùng phiên bản mới nhất · '+next.hash.slice(0,8))
  stale=false
  banner()
  $('version').classList.remove('stale')
  $('version').innerHTML='Dữ liệu '+today(version.built)+' '+icon('update')
  $('version').title='Bản '+version.hash.slice(0,8)+' · Kiểm tra cập nhật'
}
function refresh(manual=false) {
  if(!pending)pending=sync(manual).catch(e=>{
    console.warn('Kiểm tra dữ liệu',e)
    stale=true
    $('version').classList.add('stale')
    $('version').textContent=version?'Bản '+today(version.built):'Tải lại dữ liệu'
    banner(version?'Chưa xác minh được dữ liệu mới. Đang hiển thị bản '+today(version.built)+'.':'Không tải được danh mục thiết bị. Vui lòng kiểm tra kết nối.')
    if(!version)$('grid').innerHTML=''
  }).finally(()=>pending=null)
  return pending
}
refresh()
