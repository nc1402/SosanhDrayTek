export const norm = text => String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  .toLowerCase().replace(/đ/g,'d').replace(/\s+/g,' ').trim()
export const core = s => norm(s).replace(/[^a-z0-9]/g,'').replace(/^(?:vigorswitch|vigorap|vigor|router|switch|ap|sw)/,'').replace(/^v(?=\d)/,'')
export const planned = s => /^(?:coming soon|sap co|du kien|chua ho tro)/.test(norm(s))
export const negative = s => /^(?:[-–—]|no|khong|khong ho tro|false|0)$/.test(norm(s))
export const available = s => !!s && !planned(s) && !negative(s) && !/^(?:n\/a|unknown|chua co du lieu|\?)$/.test(norm(s))
export const positive = s => /^(?:✓|✔|yes|true|co|ho tro|1)$/.test(norm(s))
export function numeric(v) {
  const text=norm(v).replace(/\b\d{1,3}(?:,\d{3})+(?=\s*(?:mbps|mhz|w|$))/g,m=>m.replaceAll(',','')).replace(/(\d),(\d)/g,'$1.$2')
  const n=text.match(/^(\d+(?:\.\d+)?)\s*(gbps|mbps|k|w|mhz|gb|kb|mb|mpps|g)?(?:\s*\(.*\)|\s*[~–-]\s*\d[\d.]*)?$/)
  return n ? Number(n[1]) * (['k','gbps'].includes(n[2]) ? 1000 : 1) : null
}
export function portInfo(raw,side) {
  const s=norm(raw)
  const max=s.match(/(?:toi da|max)\s*(\d+)\s*(?:port )?(?:wan|lan)\b/)
  const block=[...s.matchAll(/(\d+)\s*x\s*(?:giga|[\d.]+g|sfp)/g)]
  const named=[...new Set([...s.matchAll(/\bwan(\d+)\b/g)].map(m=>m[1]))]
  const count=max ? Number(max[1]) : block.length ? block.reduce((a,m)=>a+Number(m[1]),0)
    : named.length && side==='wan' ? named.length : numeric(s)
  const speeds=[...s.matchAll(/(?:^|[\s/(])([\d.]+)g(?:be)?\b/g)].map(m=>Number(m[1]))
  if (s.includes('giga')||s.includes('(ge)')) speeds.push(1)
  return {count,speed:speeds.length ? Math.max(...speeds) : null}
}

export function prepare(cat,k) {
  const fields = new Map(cat.rows.map(r=>[r.id,r]))
  const labels = new Map(cat.rows.map(r=>[r.label,r]))
  const models=cat.models.map((item,i)=>{
    const value=label=>labels.get(label)?.vals[i] ?? ''
    const field=id=>fields.get(id)?.vals[i] ?? ''
    const get=prefix=>cat.rows.find(x=>x.label.startsWith(prefix))?.vals[i] ?? ''
    const port=side=>portInfo(value('Số cổng '+side.toUpperCase()),side)
    const wan=port('wan'),lan=port('lan')
    const sum=names=>{
      let total=0
      for(const name of names){
        if(!labels.has(name))continue
        const v=value(name)
        if(negative(v))continue
        const n=numeric(v)
        if(n===null)return null
        total+=n
      }
      return total
    }
    const poe=sum(['PoE+(802.3af/at) Ports','PoE++(802.3af/at/bt) Ports'])
    const ports=sum(['1GbE','2.5GbE','10GbE','SFP (1GbE)','SFP+ (10GbE)','GbE/SFP Combo'])
    const stats={wan:wan.count,lan:lan.count,wanG:wan.speed,lanG:lan.speed,poe,ports,
      users:numeric(value('Khả năng chịu tải tốt nhất (Tổng)')),mbps:numeric(value('PPPoE')),
      vpn:numeric(get('Tổng số kênh VPN')),sessions:numeric(value('NAT sessions')),
      wifi:numeric(value('Tốc độ tối đa')),c5:numeric(value('Số lượng Client 5Ghz')),
      c24:numeric(value('Số lượng Client 2.4Ghz')),power:numeric(value('PoE Power Budget (watts)')),
      sfp:numeric(value('SFP+ (10GbE)')),capacity:numeric(value('Switching Capacity (Gbps)'))}
    return {...item,i,core:core(item.name),stats,field,value,get}
  })
  return {...cat,k,models,fields,labels,byId:new Map(models.map(m=>[m.id,m]))}
}
export function groupsFor(cat,models,{diff=false,hide=false}={}) {
  const groups=[]
  for(const row of cat.rows) {
    const v=models.map(m=>m.field(row.id))
    const d=new Set(v).size>1
    if(diff&&!d || hide && v.every(s=>!s||negative(s)))continue
    if(groups.at(-1)?.t!==row.group)groups.push({t:row.group,rows:[]})
    groups.at(-1).rows.push({l:row.label,v,d})
  }
  return groups
}
export function exportData(cat,models,options,version) {
  const cols=models.map(m=>m.name+(m.disc?' (Ngừng SX)':''))
  const cmp=models.length>1
  const groups=groupsFor(cat,models,options)
  if(!groups.length)throw Error('Không có dòng nào để xuất. Hãy thay đổi tùy chọn hiển thị.')
  const note=[cat.revision,...cat.notes].filter(Boolean)
  if(note.length)groups.push({t:'Ghi chú từ bảng nguồn',rows:note.map((l,i)=>({l:'Ghi chú '+(i+1),v:cols.map((_,j)=>j?'—':l),d:false}))})
  const stamp=new Date().toLocaleDateString('vi-VN')
  const info='sosanh.draytek.vn  ·  '+cat.k+'.tsv  ·  '+version.hash.slice(0,8)+'  ·  Dữ liệu '+new Date(version.built).toLocaleDateString('vi-VN')+'  ·  Xuất '+stamp
  const title=(cmp?'So sánh ':'Thông số ')+cols.join('  ·  ')+(options.diff?' (chỉ khác biệt)':options.hide?' (đã lọc)':'')
  const file=(cmp?'SoSanh_':'ChiTiet_')+models.map(m=>m.name.replace(/[^\p{L}\d-]/gu,'')).join('_')+'_'+version.hash.slice(0,8)
  return {cols,groups,cmp,info,title,file}
}
