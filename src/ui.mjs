import {available,numeric,norm,negative,positive,planned,groupsFor} from './catalog.mjs'
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const paths={
 router:'M3 13h18v6H3zM5 13V5m14 8V5M7 16h.1m3 0h.1m4.9 0h3M9 8q3-3 6 0m-4 2q1-1 2 0',
 ap:'M4 9a12 12 0 0 1 16 0M7 12a8 8 0 0 1 10 0m-7 3a3 3 0 0 1 4 0m-2 3h.01',
 sw:'M3 5h18v6H3zM3 14h18v6H3zM6 8h.1m3 0h.1m3 0h.1m4 0H18M6 17h.1m3 0h.1m3 0h.1m4 0H18',
 filter:'M3 7h3m4 0h11M3 17h11m4 0h3M6 5h4v4H6zM14 15h4v4h-4z',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
 right:'M5 12h14m-6-6 6 6-6 6',next:'M9 6l6 6-6 6',back:'M15 6l-6 6 6 6',
 update:'M20 11a8 8 0 1 0-2 6M20 5v6h-6',file:'M5 3h9l5 5v13H5zM14 3v6h5M9 14h6m-6 3h5',
 compare:'M5 5v14m14-14v14M2 8l3-3 3 3m8 8 3 3 3-3M12 4v16',
}
export const icon=name=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`
export const settings={
 router:{name:'Router',title:'Thông số Router',examples:['120 user PPPoE 2 Gbps','2 WAN WireGuard','So sánh 2962, 2963'],
   basics:{users:'Số người dùng',mbps:'PPPoE (Mbps)',wan:'Số cổng WAN',lan:'Số cổng LAN',vpn:'Tổng số kênh VPN',sessions:'NAT sessions',wanG:'Tốc độ WAN (Gbps)',lanG:'Tốc độ LAN (Gbps)'}},
 ap:{name:'Access Point',title:'Thông số Access Point',examples:['WiFi 6 gắn trần','MLO','So sánh 962C, 1062C'],
   basics:{c5:'Số client 5 GHz',c24:'Số client 2.4 GHz',wifi:'Tốc độ tối đa (Mbps)'}},
 sw:{name:'Switch',title:'Thông số Switch',examples:['24 port PoE 400W','4 cổng PoE++ 4 SFP+','So sánh Q1070x, Q1100x'],
   basics:{ports:'Tổng cổng mạng',poe:'Số cổng PoE',power:'Công suất PoE (W)',sfp:'Số cổng SFP+ (10G)',capacity:'Switching Capacity (Gbps)'}}
}
const beginCaps=s=>s.charAt(0).toUpperCase()+s.slice(1).toLocaleLowerCase('vi')
const displayGroup=s=>s.replace(/^\d+[.)]\s*/,'').replace('KHẢI NĂNG','KHẢ NĂNG').replace(/^[^a-z]*$/u,t=>beginCaps(t).replace(/\b(wi-fi|wlan|vpn|lan|wan|qos|poe|usb|mbps|vlan)\b/gi,n=>({ 'wi-fi':'Wi-Fi',qos:'QoS',poe:'PoE',mbps:'Mbps'}[n]||n.toUpperCase())))
export const opts=(pairs,value)=>pairs.map(([v,l])=>`<option value="${esc(v)}" ${String(v)===String(value)?'selected':''}>${esc(l)}</option>`).join('')
export function filters(cat) {
  const sets=new Map(),availableBasic=settings[cat.k].basics
  const add=(group,id,label,type,get,values=[])=>{
    if(!sets.has(group))sets.set(group,[])
    sets.get(group).push({id,label,type,get,values})
  }
  if(cat.k==='sw')add('Cấu hình tối thiểu','poeMode','Loại switch','select',m=>m.stats.poe===null?'':m.stats.poe?'Có PoE':'Không PoE',['Có PoE','Không PoE'])
  for(const [key,label] of Object.entries(availableBasic)){
    add('Cấu hình tối thiểu',key,label,'number',m=>m.stats[key])
  }
  const quick=cat.k==='ap'?['Thế hệ Wi-Fi','Phương thức lắp đặt','Môi trường hoạt động','Phương thức cấp nguồn']:cat.k==='router'?['DrayOS version']:['Switch Type']
  const handled=cat.k==='router'?['PPPoE','NAT sessions','Khả năng chịu tải tốt nhất (Tổng)','Tổng số kênh VPN (H2L / L2L)']:cat.k==='ap'?['Số lượng Client 5Ghz','Số lượng Client 2.4Ghz','Tốc độ tối đa']:['Switching Capacity (Gbps)','SFP+ (10GbE)','PoE Power Budget (watts)']
  for(const row of cat.rows){
    if(handled.includes(row.label))continue
    const real=[...new Set(row.vals.filter(available))]
    const group=quick.includes(row.label)?'Cấu hình tối thiểu':displayGroup(row.group)
    const field=m=>m.field(row.id)
    if(real.length && (quick.includes(row.label)||(!real.every(positive)&&real.length<=8&&real.some(x=>numeric(x)===null)&&real.every(x=>x.length<36)))){
      add(group,row.id,row.label,'select',field,real)
    }else if(real.length&&real.every(x=>numeric(x)!==null)&&!real.every(positive)){
      add(group,row.id,row.label+(/gbps/i.test(real.join(' '))?' (Mbps)':''),'number',m=>numeric(field(m)))
    }else if(real.length)add(group,row.id,row.label,'check',m=>available(field(m)))
    if(row.vals.some(planned))add(group,row.id+'|later',row.label+' · Sắp có','check',m=>planned(field(m)))
  }
  return sets
}
export function filterHTML(sets,state){
  const row=f=>{
    const name=esc(f.label),key=esc(f.id),v=state.filters.get(f.id)??''
    const attr=`data-filter="${key}"`
    if(f.type==='check')return `<label><input type="checkbox" ${attr} ${v?'checked':''}>${name}</label>`
    const el=f.type==='select'?`<select ${attr}>${opts([['','Tất cả'],...f.values.map(v=>[v,v])],v)}</select>`:`<input type="number" min="0" step="any" inputmode="decimal" ${attr} placeholder="Từ…" value="${esc(v)}">`
    return `<label class="field">${name}${el}</label>`
  }
  return `<div class="between filterHead"><strong>${icon('filter')} Bộ lọc</strong><button data-act="resetFilters">Đặt lại</button><button id="hideFilters" data-act="dismiss" aria-label="Đóng bộ lọc">×</button></div>`+
    [...sets].map(([name,list],i)=>`<details ${!i||list.some(f=>state.filters.has(f.id))?'open':''}><summary>${esc(name)}</summary><div class="inputs">${list.map(row).join('')}</div></details>`).join('')+
    '<button id="apply" data-act="dismiss">Xem kết quả</button>'
}
export const fits=(m,applied)=>applied.every(([f,v])=>f.type==='number'?f.get(m)!=null&&f.get(m)>=Number(v):f.get(m)===v)
export function card(cat,m,sel,query){
  const k=cat.k,v=m.value,s=m.stats
  let sub,metrics,specs,tags
  if(k==='router'){
    sub='DrayOS '+(v('DrayOS version')||'—')
    metrics=[['PPPoE',v('PPPoE')],['Người dùng',v('Khả năng chịu tải tốt nhất (Tổng)')]]
    specs=[['Cổng WAN / LAN',`${s.wan??'—'} / ${s.lan??'—'} (tối đa)`],['Tổng số kênh VPN',m.get('Tổng số kênh VPN')],['NAT sessions',v('NAT sessions')]]
    tags=[/GPON/i.test(v('Số cổng WAN'))&&'GPON',available(m.get('Wi-Fi tích hợp'))&&'Wi-Fi',positive(v('Policy Route SLA'))&&'SLA',positive(v('EasyVPN'))&&'EasyVPN',positive(v('WireGuard'))&&'WireGuard',positive(v('High Availability'))&&'HA']
  }else if(k==='ap'){
    sub=v('Thế hệ Wi-Fi')
    metrics=[['Tốc độ tối đa',v('Tốc độ tối đa')],['Client 5 GHz',v('Số lượng Client 5Ghz')]]
    specs=[['Client 2.4 GHz',v('Số lượng Client 2.4Ghz')],['Lắp đặt',v('Phương thức lắp đặt')],['Cấp nguồn',v('Phương thức cấp nguồn')]]
    tags=[v('Môi trường hoạt động'),available(v('Cổng 2.5GbE'))&&'2.5GbE',available(v('DrayMESH'))&&'DrayMESH',positive(v('Multi-link Operation (MLO)'))&&'MLO']
  }else{
    sub=v('Switch Type')
    metrics=[['Cổng mạng',s.ports],['Công suất PoE',s.power?s.power+' W':s.poe===0?'Không PoE':'—']]
    specs=[['Cổng 1G / 2.5G',`${v('1GbE')||'?'} / ${v('2.5GbE')||'?'}`],['Cổng SFP+ 10G',v('SFP+ (10GbE)')],['Cổng PoE',s.poe]]
    tags=[available(m.get('PoE++('))&&'PoE++',available(m.get('PoE+('))&&'PoE+',available(v('Số VLAN'))&&'VLAN',available(v('Link Aggregation Group (LACP)'))&&'LACP',available(v('L3 Routing Table'))&&'L3 Routing']
  }
  const fields=new Set(query.conditions.filter(c=>c.test?.(m)).flatMap(c=>c.fields||[]))
  const reasons=[...fields].map(id=>{const r=cat.fields.get(id),value=m.field(id);return r.label+' · '+(value||'Chưa rõ')})
  const id=esc(m.id),name=esc(m.name)
  return `<article class="card ${sel?'sel':''}">
    <div class="heading"><span class="sym">${icon(k)}</span><div><h3><button data-open="${id}">${name}</button></h3><small>${esc(sub)}${m.disc?' · <span class="discontinued">Ngừng SX</span>':''}</small></div></div>
    <div class="metrics">${metrics.map(([l,t])=>`<div><small>${l}</small><b>${esc(t??'—')||'—'}</b></div>`).join('')}</div>
    <div class="spec">${specs.map(([l,t])=>`<div class="between"><span>${l}</span><b>${esc(t??'—')||'—'}</b></div>`).join('')}</div>
    ${reasons.length?`<div class="why">${reasons.map(esc).join('<br>')}</div>`:`<div class="tags">${tags.filter(Boolean).map(t=>`<span>${esc(t)}</span>`).join('')}</div>`}
    <div class="actions"><label class="check"><input type="checkbox" aria-label="Chọn ${name} để so sánh" data-choose="${id}" ${sel?'checked':''}>So sánh</label><button data-open="${id}" aria-label="Xem chi tiết ${name}">Chi tiết ${icon('right')}</button></div>
  </article>`
}
export function tableHTML(cat,models,options) {
  const groups=groupsFor(cat,models,options)
  if(!groups.length)return '<div class="empty">Không có dòng nào thỏa điều kiện hiển thị.</div>'
  const cell=v=>`<td class="${planned(v)?'planned':positive(v)?'yes':!v||negative(v)?'muted':''}">${esc(v||'Chưa có dữ liệu')}</td>`
  return `<table style="min-width:${models.length===1?'100%':(135+models.length*149)+'px'}"><thead><tr><th>Thông số</th>${models.map(m=>`<th>${esc(m.name)}${m.disc?' (Ngừng SX)':''}</th>`).join('')}</tr></thead><tbody>`+
    groups.map(g=>`<tr class="group"><th colspan="${models.length+1}">${esc(g.t)}</th></tr>`+
      g.rows.map(r=>`<tr class="${r.d?'different':''}"><th scope="row">${esc(r.l)}</th>${r.v.map(cell).join('')}</tr>`).join('')).join('')+
      '</tbody></table>'+notes(cat)
}
export const notes=cat=>[cat.revision,...cat.notes].filter(Boolean).map(n=>`<p>${esc(n)}</p>`).join('')
