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
 router:{name:'Router',title:'Thông số Router',examples:['120 user PPPoE 2 Gbps','2 WAN WireGuard','Thay thế 2927','So sánh 2962, 2963'],
   basics:{users:'Số người dùng',mbps:'PPPoE (Mbps)',wan:'Số cổng WAN',lan:'Số cổng LAN',vpn:'Tổng số kênh VPN',sessions:'NAT sessions',wanG:'Tốc độ WAN (Gbps)',lanG:'Tốc độ LAN (Gbps)'}},
 ap:{name:'Access Point',title:'Thông số Access Point',examples:['WiFi 6 gắn trần','MLO','So sánh 962C, 1062C'],
   basics:{c5:'Số client 5 GHz',c24:'Số client 2.4 GHz',wifi:'Tốc độ tối đa (Mbps)'}},
 sw:{name:'Switch',title:'Thông số Switch',examples:['24 port PoE 400W','4 cổng PoE++ 4 SFP+','So sánh Q1070x, Q1100x'],
   basics:{ports:'Tổng cổng mạng',poe:'Số cổng PoE',power:'Công suất PoE (W)',sfp:'Số cổng SFP+ (10G)',capacity:'Switching Capacity (Gbps)'}}
}
export const opts=(pairs,value)=>pairs.map(([v,l])=>`<option value="${esc(v)}" ${String(v)===String(value)?'selected':''}>${esc(l)}</option>`).join('')
export {filters,fits,filterValueLabel} from './filters.mjs'
import {filterHTML as renderFilterHTML} from './filters.mjs'
export const filterHTML=(sets,state)=>renderFilterHTML(sets,state,{esc,opts,icon})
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
  const reference=query.reference?.id===m.id
  const matched=reference?[]:query.matchedConditions?.(m)??query.conditions.filter(c=>c.test?.(m))
  const fields=new Set(reference?query.referenceFields:matched.flatMap(c=>c.fields||[]))
  const reasons=[...matched.map(c=>c.reason?.(m)).filter(Boolean),...[...fields].map(id=>{const r=cat.fields.get(id),value=m.field(id);return r.label+' · '+(value||'Chưa rõ')})]
  const id=esc(m.id),name=esc(m.name)
  return `<article class="card ${sel?'sel':''}">
    <div class="heading"><span class="sym">${icon(k)}</span><div><h3><button data-open="${id}">${name}</button></h3><small>${reference?'<span class="reference-label">Model gốc</span> · ':''}${esc(sub)}${m.disc?' · <span class="discontinued">Ngừng SX</span>':''}</small></div></div>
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
