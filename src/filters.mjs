import {available,numeric,norm,negative,positive,planned} from './catalog.mjs'

const fmt=n=>Number(n).toLocaleString('vi-VN',{maximumFractionDigits:3})
const rate=n=>n>=1000?fmt(n/1000)+' Gbps':fmt(n)+' Mbps'
const integers=v=>numeric(String(v).replace(/(?<=\d),(?=\d{3}(?:\D|$))/g,''))
const supported=v=>available(v)&&v!=='0'
const unconfirmed='Chưa có thiết bị được xác nhận hỗ trợ trong TSV.'
const tokens=v=>available(v)?String(v).split(/[,;\n]/).map(x=>x.trim().replace(/\*+$/,'')).filter(Boolean):[]
const tokenValues=(v,label)=>{
  const vals=tokens(v)
  // BISS is an explicit variant of v3, not vice versa.
  if(label==='IGMP Snooping'&&vals.includes('v3(BISS)'))vals.push('v3')
  return [...new Set(vals)]
}
const rangeValues=(values)=>[...new Set(values.filter(n=>n!=null&&Number.isFinite(n)&&n>0))].sort((a,b)=>a-b)
const categories=v=>[...new Set(v.filter(available))]
const ranks=['Unmanaged','Smart Lite','Web Smart','L2+ Managed','L3 Managed']
const ref={router:'Các thông số khác',ap:'Thông số khác',sw:'Tính năng nâng cao'}
const allRows=(cat,labels)=>labels.map(label=>cat.labels.get(label)).filter(Boolean)

export function filters(cat){
  const sets=new Map(),used=new Set()
  const add=(group,filter)=>{
    if(!sets.has(group))sets.set(group,[])
    sets.get(group).push(filter)
    return filter
  }
  const rowOf=label=>cat.labels.get(label)||cat.rows.find(r=>norm(r.label)===norm(label))
  const consume=labels=>labels.forEach(label=>{const row=rowOf(label);if(row)used.add(row.id)})
  const addNumeric=(group,id,label,get,{type='range',presets=[],format=fmt,description='',cluster='',extraValues=[]}={})=>{
    const observed=rangeValues(cat.models.map(get))
    const values=rangeValues([...presets,...observed,...extraValues])
    return add(group,{id,label,get,type,values,format,description,cluster,disabled:!observed.length,title:!observed.length?'Chưa có giá trị dương trong TSV.':''})
  }
  const stat=(group,id,label,format,presets,type='minSelect')=>addNumeric(group,id,label,m=>m.stats[id],{type,presets,format})
  const numRow=(group,label,name=label,{format=fmt,presets=[],type='range',cluster='',get=null}={})=>{
    const r=rowOf(label)
    if(!r)return null
    consume([label])
    return addNumeric(group,r.id,name,get|| (m=>integers(m.field(r.id))),{format,presets,type,cluster})
  }
  const bool=(group,label,name=label,{cluster='',test=null}={})=>{
    const r=rowOf(label)
    if(!r)return null
    consume([label])
    return add(group,{id:r.id,label:name,type:'check',cluster,get:test||(m=>supported(m.field(r.id))),disabled:!cat.models.some(test||(m=>supported(m.field(r.id)))),title:!cat.models.some(test||(m=>supported(m.field(r.id))))?unconfirmed:''})
  }
  const check=(group,id,label,get,extra={})=>add(group,{id,label,type:'check',get,disabled:!cat.models.some(get),title:!cat.models.some(get)?unconfirmed:'',...extra})
  const multi=(group,label,name=label)=>{
    const r=rowOf(label);if(!r)return
    consume([label])
    const values=categories(r.vals)
    for(const value of values)add(group,{id:r.id+'|choice|'+value,label:name+' · '+value,short:value,cluster:name,
      type:'check',get:m=>m.field(r.id)===value,orGroup:r.id})
  }
  const tokenChecks=(group,label,name=label)=>{
    const r=rowOf(label);if(!r)return
    consume([label])
    for(const value of [...new Set(r.vals.flatMap(v=>tokenValues(v,label)))]){
      add(group,{id:r.id+'|token|'+value,label:name+' · '+value,short:value,cluster:name,type:'check',get:m=>tokenValues(m.field(r.id),label).includes(value)})
    }
  }
  const present=(m,labels)=>labels.some(l=>supported(m.value(l)))
  const match=(m,labels,re)=>labels.some(l=>available(m.value(l))&&re.test(m.value(l)))
  const portDesc=['Số cổng WAN','Số cổng LAN']
  if(cat.k==='router'){
    const basic='Cấu hình tối thiểu'
    stat(basic,'users','Khả năng chịu tải thực tế',n=>fmt(n)+' user',[100,120,150,300,500])
    stat(basic,'mbps','NAT throughput (PPPoE)',rate,[900,2000,9000])
    for(const side of ['wan','lan']){
      const f=stat(basic,side,'Số cổng '+side.toUpperCase(),n=>fmt(n)+' cổng',side==='wan'?[2,3,4,6,8]:[3,4,5,10])
      f.inline=[]
      for(const [speed,short] of [[2.5,'2.5G+'],[10,'10G']]){
        const label=side.toUpperCase()+' · '+short
        const item=check(basic,side+'G'+speed,label,m=>m.stats[side+'G']!=null&&m.stats[side+'G']>=speed,{short,inline:true,title:'Có ít nhất 1 cổng '+side.toUpperCase()+' từ '+speed+'GbE trở lên'})
        f.inline.push(item)
      }
    }
    stat(basic,'vpn','Tổng số kênh VPN',fmt,[16,20,50,100,200])
    stat(basic,'sessions','NAT sessions',n=>n%1000===0?fmt(n/1000)+'k':fmt(n),[50000,100000,300000,500000])
    consume(['Khả năng chịu tải tốt nhất (Tổng)','PPPoE','Số cổng WAN','Số cổng LAN','Tổng số kênh VPN (H2L / L2L)','NAT sessions'])
    const phy='Đường truyền / Cổng vật lý'
    for(const [id,label,re,cluster] of [
      ['sfp','SFP',/SFP(?!\+)/i,'Cổng quang'],['sfpp','SFP+ (10G)',/SFP\+/i,'Cổng quang'],
      ['gpon','GPON',/\bGPON\b/i,'Cổng PON'],['xgs','XGSPON',/\bXGS[- ]?PON\b/i,'Cổng PON'],
      ['swap','Chuyển đổi WAN/LAN',/chuyển đổi|WAN\s*\/\s*LAN|LAN\s*\/\s*WAN/i,'']]){
      check(phy,'phy|'+id,label,m=>match(m,portDesc,re),{cluster})
    }
    bool(phy,'Số cổng USB (3G/4G/LTE)','Cổng USB 3G/4G')
    bool(phy,'Link Aggregation (Gộp Port LAN)')
    for(const [group,labels] of Object.entries({
      'Load Balancing & Định tuyến':[
        ['Load-Balance (IP/Session based)','Load-Balance nhiều WAN'],'Policy Route theo nhóm WAN','Policy Route SLA','High Availability','VRRP','SD-WAN','Policy/Static/Inter-Vlan Route','OSPF / BGP / RIP'],
      'VPN':['EasyVPN',['IPSEC','IPsec'],'L2TP','PPTP','SSL','WireGuard','OpenVPN'],
      'Firewall & Quản lý người dùng':['IP/MAC/Port Filter',['Keyword/ URL / DNS Filter','Keyword / URL / DNS Filter'],'Application Filter','Country Filter (theo quốc gia)',['User Management','User Management / IAM'],'Web Content Filter (License)','IP/URL Reputation Filters (License)','Threat Protection (License)','Port Knocking (TOTP)','Linux APP/Docker','Suricata','DraySOAR (License)','IDS/IPS (License)','Quản lý băng thông & Session & QoS'],
      'Quản lý tập trung':['DrayTek Cloud (Free)','VigorACS (License)',['Onsite Controller (Free)','On-Site Controller (Free)'],'Central AP Management (APM)','Central Switch Management (SWM)'],
      'Khác':[['IPTV IGMP (FPT)','IPTV FPT'],['Wi-Fi tích hợp (model có "n"/"ac"/"ax")','Wi-Fi tích hợp'],'Wi-Fi Marketing','CloudFlare DDNS','CloudFlare Tunnel','DrayDDNS (tên miền miễn phí)',"Let's Encrypt CA Free",'Bridge Vlan cho IPTV','Vlan trên WAN cho internet']
    })){
      labels.forEach(l=>Array.isArray(l)?bool(group,...l):bool(group,l))
      if(group==='VPN')for(const l of ['IPSec','WireGuard','SSL'])numRow(group,l+' Throughput (Mbps)',l+' throughput',{format:rate})
    }
    multi('Khác','DrayOS version','DrayOS')
    consume(['CPU','RAM'])
  }else if(cat.k==='ap'){
    const b='Thông số cơ bản',a='Thông số khác'
    multi(b,'Thế hệ Wi-Fi')
    for(const [row,label] of [['Cổng 1GbE','1Gbps'],['Cổng 2.5GbE','2.5Gbps'],['Cổng 10GbE','10Gbps']]){
      bool(b,row,label,{cluster:'Cổng mạng',test:m=>integers(m.value(row))>0})
    }
    bool(b,'Phương thức cấp nguồn','Hỗ trợ PoE',{cluster:'Cổng mạng',test:m=>available(m.value('Phương thức cấp nguồn'))&&/\bPoE\b/i.test(m.value('Phương thức cấp nguồn'))})
    multi(b,'Phương thức lắp đặt')
    multi(b,'Môi trường hoạt động')
    numRow(b,'Tốc độ tối đa','Tốc độ tối đa',{format:rate})
    numRow(b,'2.4Ghz Link Speed (Mbps)','Link speed 2.4 GHz',{format:rate})
    numRow(b,'5Ghz Link Speed (Mbps)','Link speed 5 GHz',{format:rate})
    numRow(b,'6Ghz Link Speed (Mbps)','Link speed 6 GHz',{format:rate})
    numRow(a,'Độ rộng kênh tối đa (Mhz)','Độ rộng kênh tối đa',{format:n=>fmt(n)+' MHz'})
    numRow(a,'Số lượng Client 2.4Ghz','Số client 2.4 GHz')
    numRow(a,'Số lượng Client 5Ghz','Số client 5 GHz')
    for(const l of ['Vlan 802.1q (cho SSID)','Giới hạn băng thông','Giới hạn kết nối'])bool(a,l)
    const roam=cat.rows.filter(r=>/^Roaming /i.test(r.label)).map(r=>r.label)
    check(a,'roam|any','Roaming (mọi chuẩn)',m=>present(m,roam),{cluster:'Roaming'})
    for(const label of roam)bool(a,label,label.replace(/^Roaming /i,''),{cluster:'Roaming'})
    for(const l of ['Airtime Fairness','Band Steering','BSS Color (Chống Nhiễu)','OFDMA (Phân Luồng)','4K-QAM','Multi-link Operation (MLO)','LLDP Neighbors information','Repeater','Virtual AP Controller'])bool(a,l)
    const mesh=cat.rows.filter(r=>/mesh/i.test(r.label)).map(r=>r.label)
    check(a,'mesh|any','Mesh (mọi chuẩn)',m=>present(m,mesh))
    for(const l of ['DrayMESH','Auto reboot','VigorConnect','VigorACS','DrayTek Cloud Free'])bool(a,l)
  }else{
    const b='Tính năng cơ bản',a='Tính năng nâng cao'
    const type=rowOf('Switch Type')
    if(type){
      consume(['Switch Type'])
      const values=[...ranks,...categories(type.vals).filter(v=>!ranks.includes(v))]
      add(b,{id:'switchType',label:'Switch Type',type:'rank',values,get:m=>m.value('Switch Type'),
        format:v=>ranks.includes(v)&&ranks.indexOf(v)<ranks.length-1?v+' trở lên':v})
    }
    add(b,{id:'poeMode',label:'Loại switch',type:'select',get:m=>m.stats.poe===null?'':m.stats.poe?'Có PoE':'Không PoE',values:['Có PoE','Không PoE']})
    const copper=['1GbE','2.5GbE','10GbE','GbE/SFP Combo'],pPlus='PoE+(802.3af/at) Ports',pBT='PoE++(802.3af/at/bt) Ports'
    const count=(m,labels)=>{
      let total=0
      for(const r of allRows(cat,labels)){
        const value=m.field(r.id),n=negative(value)?0:integers(value)
        if(n==null)return null
        total+=n
      }
      return total
    }
    const countPorts=(group,id,label,rows,presets,description='')=>addNumeric(group,id,label,m=>count(m,rows),{presets,format:n=>fmt(n)+' cổng',description})
    const totalPoE=m=>count(m,[pPlus,pBT])
    const bt=m=>count(m,[pBT])
    for(const [id,label,rows,presets] of [
      ['port1','Port ≥ 1GbE',copper,[4,6,8,16,24,48]],
      ['port25','Port ≥ 2.5GbE',['2.5GbE','10GbE'],[4,6,8,16,24,48]],
      ['port10','Port 10GbE (RJ45)',['10GbE'],[1,2,4,6,8,16]],
      ['optical','SFP / SFP+',['SFP (1GbE)','SFP+ (10GbE)','GbE/SFP Combo'],[1,2,4,6,8,16]],
      ['sfp','SFP+ (10GbE)',['SFP+ (10GbE)'],[1,2,4,6,8]]
    ]){
      const absent=!allRows(cat,rows).length
      const f=countPorts(b,id,label,rows,presets,absent?'TSV chưa có dòng thông số tương ứng.':'')
      if(['port1','port25'].includes(id)){
        f.inline=[]
        for(const [short,poeCount] of [['PoE+',totalPoE],['PoE++',bt]]){
          // When port speeds are mixed, use the lower bound of the intersection.
          // Unknown placement of PoE among port speeds cannot prove all requested ports support PoE.
          const guaranteed=m=>{
            const speeds=count(m,rows),power=poeCount(m)
            const total=count(m,copper)
            return speeds==null||power==null||total==null||power>total?null:Math.max(0,speeds+power-total)
          }
          const f2=add(b,{id:id+'|'+short,label:label+' · '+short,short,type:'poeCheck',inline:true,related:id,get:guaranteed,
             title:'Số cổng đạt tốc độ và cấp nguồn '+short+' phải đạt ngưỡng đã chọn'})
          f2.disabled=!cat.models.some(m=>guaranteed(m)>0)
          f.inline.push(f2)
        }
      }
    }
    consume([...copper,'SFP (1GbE)','SFP+ (10GbE)'])
    addNumeric(b,'poe','Tổng số cổng PoE',totalPoE,{presets:[4,8,16,24,48],format:n=>fmt(n)+' cổng'})
    numRow(b,pBT,'Số cổng PoE++',{format:n=>fmt(n)+' cổng'})
    consume([pPlus,pBT])
    numRow(b,'PoE Power Budget (watts)','Tổng PoE (Watts)',{format:n=>fmt(n)+' W',presets:Array.from({length:14},(_,i)=>(i+1)*50)})
    numRow(b,'Số VLAN','Số VLAN',{presets:[8,32,128,256,512]})
    numRow(b,'LACP Group','LACP Group',{presets:[1,2,4,8,32]})
    numRow(b,'Switching Capacity (Gbps)','Switching Capacity',{format:n=>fmt(n)+' Gbps',presets:[10,20,50,100,200,300,500]})
    for(const l of ['IP Conflict Prevention','IP Source Guard','Dynamic ARP Inspection','DHCP Snooping'])bool(a,l)
    for(const l of ['Traffic Control','Spanning Tree'])tokenChecks(a,l)
    bool(a,'ONVIF Surveilance','ONVIF Surveillance (camera IP)')
    for(const l of ['QinQ (Basic)','Static Route','VLAN Route','DHCP Server'])bool(a,l)
    tokenChecks(a,'IGMP Snooping')
    tokenChecks(a,'MLD Snooping')
    for(const l of ['MVR','Rate Limiting','sFlow'])bool(a,l)
  }
  // New rows remain available without hand-editing the UI. Prefer checkboxes or ranges.
  for(const row of cat.rows){
    const group=ref[cat.k]
    const existing=used.has(row.id)
    const known=row.vals.filter(available)
    if(!existing&&known.length){
      if(known.every(v=>integers(v)!=null)&&!known.every(positive)){
        const isRate=/\b(?:mbps|gbps)\b/i.test(known.join(' '))
        numRow(group,row.label,row.label,{format:isRate?rate:fmt})
      } else if(known.every(positive)||row.vals.some(v=>negative(v)||planned(v)||!v)){
        bool(group,row.label)
      } else if(categories(known).length<=12&&known.every(v=>v.length<80)){
        multi(group,row.label)
      } else {
        // Text specifications are searchable and shown in detailed comparisons.
        // A presence checkbox is useful only if some devices have no value.
      }
    }
    if(row.vals.some(planned)){
      const item={id:row.id+'|later',label:row.label+' · Sắp có',type:'check',get:m=>planned(m.field(row.id))}
      const list=[...sets.values()].find(items=>items.some(f=>f.id===row.id))
      if(list)list.splice(list.findIndex(f=>f.id===row.id)+1,0,item)
      else add(group,item)
    }
  }
  return sets
}

export function fits(m,applied){
  const selected=new Map(applied.map(([f,v])=>[f.id,v]))
  const or=new Map()
  for(const [f,v] of applied){
    if(f.orGroup){or.set(f.orGroup,!!or.get(f.orGroup)||f.get(m)===v);continue}
    if(f.type==='poeCheck'){
      const n=f.get(m)
      if(n==null||n<Math.max(1,Number(selected.get(f.related)||0)))return false
    }else if(['number','range','minSelect'].includes(f.type)){
      const n=f.get(m)
      if(n==null||n<Number(v))return false
    }else if(f.type==='rank'){
      const model=ranks.indexOf(f.get(m)),min=ranks.indexOf(v)
      if(min<0?f.get(m)!==v:model<min)return false
    }else if(f.get(m)!==v)return false
  }
  return [...or.values()].every(Boolean)
}

export const filterValueLabel=(f,v)=>['number','minSelect','range'].includes(f.type)?f.label+' ≥ '+(f.format?.(Number(v))??v):
  v===true?f.label:f.label+' · '+(f.format?.(v)??v)

export function filterHTML(sets,state,{esc,opts,icon}){
  const attr=f=>' data-filter="'+esc(f.id)+'"'+(f.disabled?' disabled':'')+(f.title?' title="'+esc(f.title)+'"':'')
  const checked=f=>'<label'+(f.disabled?' class="filter-disabled"':'')+(f.title?' title="'+esc(f.title)+'"':'')+'><input type="checkbox" aria-label="'+esc(f.label)+'"'+attr(f)+(state.filters.get(f.id)?' checked':'')+'>'+esc(f.short??f.label)+'</label>'
  const inline=f=>f.inline?.length?'<div class="filter-inline">'+f.inline.map(checked).join('')+'</div>':''
  const row=f=>{
    const name=esc(f.label),v=state.filters.get(f.id)??'',id=esc(f.id)
    if(f.type==='check'||f.type==='poeCheck')return checked(f)
    if(f.type==='range'){
      const values=rangeValues([...f.values,...(v?[Number(v)]:[])])
      const index=v?values.indexOf(Number(v))+1:0
      const data=esc(JSON.stringify(values))
      const labels=esc(JSON.stringify(values.map(f.format)))
      return '<div class="filter-range"><div class="between range-cap"><label for="filter-'+id+'">'+name+'</label><b data-range-label="'+id+'">'+esc(index?'≥ '+f.format(Number(v)):f.disabled?'Chưa có dữ liệu':'Bất kỳ')+'</b></div>'+
        '<div class="range-control"><input id="filter-'+id+'" type="range" min="0" max="'+values.length+'" step="1" value="'+index+'" data-values="'+data+'" data-labels="'+labels+'" aria-valuetext="'+esc(index?f.format(Number(v)):'Bất kỳ')+'"'+attr(f)+'>'+inline(f)+'</div>'+
        (f.disabled?'<small class="filter-note">'+esc(f.description||'Chưa có thông số hỗ trợ trong bảng.')+'</small>':'<div class="between range-ends"><small>'+esc(f.format(values[0]))+'</small><small>'+esc(f.format(values.at(-1)))+'</small></div>')+'</div>'
    }
    let values=f.values
    if(f.type==='minSelect')values=rangeValues([...values,...(v?[Number(v)]:[])])
    const el='<select aria-label="'+name+'"'+attr(f)+'>'+opts([['',f.type==='minSelect'?'Bất kỳ':'Tất cả'],...values.map(n=>[n,f.type==='minSelect'?'Từ '+f.format(n):f.format?.(n)??n])],v)+'</select>'
    return '<div class="filter-field"><label for="filter-'+id+'">'+name+'</label><div class="select-inline">'+el.replace('<select ','<select id="filter-'+id+'" ')+inline(f)+'</div></div>'
  }
  const listHTML=list=>{
    let html='',cluster=''
    for(const f of list){
      if(f.inline===true)continue
      const next=f.cluster||''
      if(cluster!==next){
        if(cluster)html+='</div></fieldset>'
        if(next)html+='<fieldset class="filter-cluster"><legend>'+esc(next)+'</legend><div class="cluster-options">'
        cluster=next
      }
      html+=row(f)
    }
    if(cluster)html+='</div></fieldset>'
    return html
  }
  const count=list=>list.filter(f=>state.filters.has(f.id)).length
  return '<div class="between filterHead"><strong>'+icon('filter')+' Bộ lọc</strong><button data-act="resetFilters">Đặt lại</button><button id="hideFilters" data-act="dismiss" aria-label="Đóng bộ lọc">×</button></div>'+
    [...sets].map(([name,list],i)=>{
      const n=count(list),open=!i||n||state.openGroups?.has(name)
      return (i===1&&sets.has('Đường truyền / Cổng vật lý')?'<div class="filter-section-title">Cần tính năng nào?</div>':'')+
        '<details data-filter-group="'+esc(name)+'" '+(open?'open':'')+'><summary><span>'+esc(name)+'</span><b class="filter-count" '+(n?'':'hidden')+'>'+n+'</b></summary><div class="inputs">'+listHTML(list)+
        (name==='Cấu hình tối thiểu'?'<p class="filter-note">2.5G+ / 10G: có ít nhất một cổng đạt tốc độ tương ứng. Cổng WAN/LAN dùng chung có thể cần chọn cấu hình.</p>':'')+
        (name==='Tính năng cơ bản'?'<p class="filter-note">Port ≥ tính theo nhóm tốc độ, gồm cổng Combo khi phù hợp. Với PoE+/PoE++, lọc theo số cổng đủ cả tốc độ và nguồn đã chọn. SFP / SFP+ là tổng cổng quang.</p>':'')+
        '</div></details>'
    }).join('')+'<button id="apply" data-act="dismiss">Xem kết quả</button>'
}
