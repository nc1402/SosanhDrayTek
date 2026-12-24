import {available,positive,negative,numeric,norm,core} from './catalog.mjs'
const esc=s=>s.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&')
const modelPattern='((?:draytek\\s+)?(?:vigor\\s*|v\\s*)?\\d+[a-z0-9]*(?:\\s+(?:series|plus))?)'
const phrase=s=>esc(norm(s)).replace(/(\\\{n\\\}) /g,'$1\\s*').replace('\\{n\\}','(\\d+(?:[.,]\\d+)?)').replace('\\{model\\}',modelPattern).replace(/ /g,'\\s+')
const boundary=pattern=>new RegExp('(?<![a-z0-9+.])(?:'+pattern+')(?![a-z0-9+]|\\.\\d)','g')
const num=s=>Number(s.replace(',','.'))
const stop=new Set('tim kiem cho toi muon can co va voi ho tro loai thiet bi mot nao hay dung de duoc la cua cac nhung mua giup mang bo phat tu it nhat model router draytek switch vigorswitch ap vigorap vigor sw access point for with and'.split(' '))
function ruleTest(rule,n) {
  const min=n??rule.value
  return m=>{
    const cells=rule.fields.map(m.field)
    const v=cells[0]
    switch(rule.op) {
      case 'yes':return positive(v)
      case 'has':return available(v)
      case 'status':return norm(v)===norm(rule.value)
      case 'equals':return norm(v)===norm(rule.value)
      case 'contains':return available(v)&&norm(v).includes(norm(rule.value))
      case 'sum_min':{
        const ns=cells.map(x=>negative(x)?0:numeric(x))
        return ns.every(x=>x!==null)&&ns.reduce((a,b)=>a+b,0)>=min
      }
      case 'min':case 'range_min':case 'rate_min':{
        const val=numeric(v)
        return val!==null&&val>=min*(rule.unit==='Gbps'?1000:1)
      }
      default:return false
    }
  }
}
function ruleTitle(rule,n) {
  const label=rule.id==='poe_ports'?'Cổng PoE':rule.id==='poe_any'?'PoE':rule.id==='users'?'Người dùng':rule.row||'Số cổng'
  if(rule.op.endsWith('min'))return label+' ≥ '+(n??rule.value)+(rule.unit?' '+rule.unit:'')
  if(['equals','contains','status'].includes(rule.op))return label+' · '+rule.value
  return label
}
function exactCode(cat,text) {
  const c=core(text)
  if(!c||!/\d/.test(c))return []
  const exact=cat.models.filter(m=>m.core===c)
  if(exact.length)return exact
  return cat.models.filter(m=>m.core.includes(c))
}
// Compare only the CPU specifications actually stated in TSV, not architecture
// performance. Reject implausible clocks (e.g. an erroneous 450GHz) rather than
// silently converting the source value. RAM is capacity, not memory throughput.
function cpuSpec(value) {
  if(!available(value))return null
  const s=norm(value)
  const named=s.match(/\b(single|dual|quad|hexa|octa|deca)[ -]*cores?\b/)
  const count=s.match(/\b(\d+)[ -]*cores?\b/)
  const cores=named?{single:1,dual:2,quad:4,hexa:6,octa:8,deca:10}[named[1]]:Number(count?.[1])
  const clock=s.match(/\b(\d+(?:[.,]\d+)?)\s*(mhz|ghz)\b/)
  const mhz=clock?num(clock[1])*(clock[2]==='ghz'?1000:1):NaN
  return Number.isInteger(cores)&&cores>0&&mhz>0&&mhz<=10000?{cores,mhz}:null
}
function ramMB(value) {
  if(!available(value))return null
  const m=norm(value).match(/^(\d+(?:[.,]\d+)?)\s*(g(?:i?b)?|m(?:i?b)?)(?:\s|$)/)
  const size=m?num(m[1])*(m[2][0]==='g'?1024:1):NaN
  return Number.isFinite(size)&&size>0?size:null
}
// The integrated Wi-Fi row is the source of truth, not the model suffix.
// 0 means explicitly no Wi-Fi; null means absent/unrecognized data.
const wifiNames={4:'N (Wi-Fi 4)',5:'AC (Wi-Fi 5)',6:'AX (Wi-Fi 6)',7:'BE (Wi-Fi 7)'}
function wifiGeneration(value) {
  if(negative(value))return 0
  if(!available(value))return null
  const s=norm(value)
  const standards={n:4,ac:5,ax:6,be:7}
  const found=[...s.matchAll(/\b(?:802\.11\s*)?(n|ac|ax|be)\b/g)].map(m=>standards[m[1]])
  for(const m of s.matchAll(/\bwi-?\s*fi\s*([4567])(?:e)?\b/g))found.push(Number(m[1]))
  return found.length?Math.max(...found):null
}
function equivalentRule(cat,rule,modelCode) {
  const matches=exactCode(cat,modelCode.replace(/^draytek\s+/,''))
  const fields=rule.fields
  const target=matches.length===1?matches[0]:null
  const targetLoad=target?numeric(target.field(fields[0])):null
  if(!target||targetLoad===null||targetLoad<=0){
    const label=matches.length>1?'Cần chọn rõ model: '+modelCode:!target?'Không tìm thấy model: '+modelCode:'Chưa có dữ liệu tải của '+target.name
    return {label,test:()=>false,id:rule.id,reference:target,referenceFields:fields}
  }
  const refWifi=wifiGeneration(target.field(fields[3]))
  if(refWifi===null)return {label:'Chưa rõ Wi-Fi tích hợp hoặc chuẩn Wi-Fi của '+target.name,test:()=>false,id:rule.id,reference:target,referenceFields:fields}
  const wifiRequired=refWifi>0
  const wifiOf=m=>wifiGeneration(m.field(fields[3]))
  const wifiLabel=wifiRequired?' · Wi-Fi từ '+wifiNames[refWifi]+' trở lên':''
  const refCPU=cpuSpec(target.field(fields[1])),refRAM=ramMB(target.field(fields[2]))
  const tier=m=>{
    if(m.id===target.id)return Infinity
    if(wifiRequired&&(wifiOf(m)??0)<refWifi)return Infinity
    const load=numeric(m.field(fields[0]))
    if(load===null||load<=0)return Infinity
    if(load>=targetLoad)return 0
    const cpu=cpuSpec(m.field(fields[1])),ram=ramMB(m.field(fields[2]))
    if(!cpu||!refCPU||ram===null||refRAM===null)return Infinity
    const all=[cpu.cores,cpu.mhz,ram],ref=[refCPU.cores,refCPU.mhz,refRAM]
    return all.every((v,i)=>v>=ref[i])&&all.some((v,i)=>v>ref[i])?1:Infinity
  }
  return {id:rule.id,reference:target,referenceFields:fields,fields:wifiRequired?fields:fields.slice(0,3),label:'Thay thế '+target.name+' · tải ≥ '+targetLoad+' hoặc CPU/RAM mạnh hơn (cân nhắc)'+wifiLabel,
    test:m=>Number.isFinite(tier(m)),rank:tier,
    reason:m=>(tier(m)===0?'Đạt tải tham chiếu '+target.name+' (≥ '+targetLoad+')':
      'Cần cân nhắc: tải công bố thấp hơn '+target.name+'; số nhân/xung nhịp CPU và RAM không giảm, ít nhất một thông số tăng. Kiểm tra tải thực tế.')+
      (wifiRequired?' · Wi-Fi '+wifiNames[wifiOf(m)]+' đạt yêu cầu':'')}
}
export function compareQuery(cat,raw) {
  const cmd=norm(raw).match(/^(?:so\s*sanh|compare|cmp)\b\s*[:\-]?\s*(.*)$/)
  if(!cmd)return null
  const chosen=new Set(),missing=[],ambiguous=[]
  const input=cmd[1].replace(/\b(?:vigor(?:ap|switch)?|ap|sw|router|switch|v)\s+(?=[a-z]*\d)/g,'')
  for(const token of input.split(/\s*(?:[,;/&|]|\s+va\s+|\s+vs\.?\s+|\s+-\s+)\s*/).filter(Boolean)){
    const whole=cat.models.find(m=>norm(m.name)===token)
    const parts=whole?[token]:token.split(/[\s-]+/).filter(t=>/\d/.test(t))
    if(!parts.length)missing.push(token)
    for(const part of parts) {
      const results=whole?[whole]:exactCode(cat,part)
      if(results.length===1)chosen.add(results[0].id)
      else if(!results.length)missing.push(part)
      else ambiguous.push(part)
    }
  }
  return {chosen:[...chosen].slice(0,4),missing,ambiguous,over:Math.max(0,chosen.size-4)}
}
export function compile(cat) {
  const patterns=[]
  function add(pattern,make,priority=1) {patterns.push({regex:boundary(pattern),make,priority})}
  for(const rule of cat.rules){
    for(const p of rule.phrases){
      add(phrase(p),match=>{
        if(rule.op==='model_equivalent')return equivalentRule(cat,rule,match[1])
        const n=match[1]?num(match[1]):undefined
        return {label:ruleTitle(rule,n),test:ruleTest(rule,n),fields:rule.fields,id:rule.id}
      },3)
    }
  }
  const stat=(regex,key,label,mult=1,unit='')=>add(regex,m=>{
    const n=num(m[1])*mult
    return {label:label+' ≥ '+n+unit,test:x=>x.stats[key]!=null&&x.stats[key]>=n}
  },2)
  const rowTest=(pattern,label,rows,test,priority=2)=>add(pattern,()=>({
    label,fields:rows.map(k=>cat.labels.get(k)?.id).filter(Boolean),test:m=>test(...rows.map(m.value))
  }),priority)
  if(cat.k==='router'){
    stat('(\\d+)\\s*(?:cong )?(?:wan|duong truyen|nha mang|isp|line|duong mang)','wan','WAN')
    stat('(\\d+)\\s*(?:cong )?lan','lan','LAN')
    stat('(\\d+)\\s*(?:k|nghin)\\s*(?:nat )?(?:sessions?|phien)','sessions','NAT sessions',1000)
    stat('(\\d+(?:[.,]\\d+)?)\\s*gbps','mbps','PPPoE',1000,' Mbps')
    stat('(\\d+)\\s*mbps','mbps','PPPoE',1,' Mbps')
    stat('(?:internet|bang thong|goi cuoc)\\s*(\\d+(?:[.,]\\d+)?)\\s*g(?:bps)?','mbps','PPPoE',1000,' Mbps')
    // Consume a port count and a speed together before either shorter pattern.
    for(const side of ['wan','lan']){
      add('(\\d+)\\s*(?:cong )?'+side+'\\s+(2[.,]5|10|1)\\s*g(?:be)?',match=>{
        const count=Number(match[1]),speed=num(match[2])
        return {label:side.toUpperCase()+' ≥ '+count+' · có cổng ≥ '+speed+' Gbps',
          test:m=>m.stats[side]>=count && m.stats[side+'G']>=speed}
      },3)
      stat(side+'\\s*(2[.,]5|10|1)\\s*g(?:be)?',side+'G',side.toUpperCase(),1,' Gbps')
      stat('(2[.,]5|10|1)\\s*g(?:be)?\\s*'+side,side+'G',side.toUpperCase(),1,' Gbps')
    }
    add('(2[.,]5|10)\\s*g(?:be)?',match=>{
      const g=num(match[1])
      return {label:'Cổng WAN hoặc LAN ≥ '+g+' Gbps',test:m=>m.stats.wanG>=g||m.stats.lanG>=g}
    },1)
    add('(?:dual[ -]?wan|hai wan|du phong mang)',()=>({label:'WAN ≥ 2',test:m=>m.stats.wan>=2}),2)
    rowTest('gpon','GPON',['Số cổng WAN'],v=>/\bGPON\b/i.test(v))
    rowTest('sfp\\+|sfp plus|sfpp','SFP+',['Số cổng WAN','Số cổng LAN'],(...v)=>/SFP\+/i.test(v.join(' ')))
    rowTest('sfp','SFP',['Số cổng WAN','Số cổng LAN'],(...v)=>/\bSFP\b(?!\+)/i.test(v.join(' ')))
    rowTest('wan/lan|lan/wan','WAN/LAN',['Số cổng WAN','Số cổng LAN'],(...v)=>/wan\/lan|lan\/wan|chuyển đổi/i.test(v.join(' ')))
  }
  if(cat.k==='sw'){
    add('(?:khong|ko|no|non)[ -]poe',()=>({label:'Không PoE',test:m=>m.stats.poe===0}),4)
    stat('(\\d+)\\s*(?:port[s]?|cong)','ports','Tổng cổng')
    for(const [s,names] of [['1',['1GbE','2.5GbE','10GbE','GbE/SFP Combo']],['2.5',['2.5GbE','10GbE']],['10',['10GbE','SFP+ (10GbE)']]]){
      add('(?:(\\d+)\\s*(?:(?:port[s]?|cong)\\s*)?)?'+s.replace('.','[.,]')+'g(?:be)?',match=>{
        const count=Number(match[1]||1)
        return {label:'Cổng từ '+s+'G ≥ '+count,test:m=>names.reduce((t,l)=>t+(numeric(m.value(l))||0),0)>=count}
      },2)
    }
  }
  if(cat.k==='ap'){
    rowTest('2[.,]5g(?:be)?','Cổng 2.5GbE',['Cổng 2.5GbE'],v=>numeric(v)>0)
    rowTest('10g(?:be)?','Cổng 10GbE',['Cổng 10GbE'],v=>numeric(v)>0)
  }
  for(const r of cat.rows){
    if(norm(r.label).length<2)continue
    add(phrase(r.label),()=>({label:r.label,fields:[r.id],test:m=>available(m.field(r.id))}),0)
  }
  return patterns
}
function atom(cat,raw,patterns) {
  const text=norm(raw)
  const candidates=[]
  for(const {regex,make,priority} of patterns) {
    for(const m of text.matchAll(regex)){
      candidates.push({a:m.index,b:m.index+m[0].length,priority,...make(m)})
    }
  }
  const found=[],used=new Set()
  for(const x of candidates.sort((a,b)=>((b.b-b.a)-(a.b-a.a))||b.priority-a.priority)){
    if(found.some(t=>t.a<x.b&&t.b>x.a))continue
    const no=text.slice(0,x.a).match(/(?:^|\s)(?:khong(?: co)?|ko|no)\s+$/)
    if(no&&x.fields?.length && x.fields.length===1){
      x.a-=no[0].length
      x.test=m=>negative(m.field(x.fields[0]))
      x.label='Không · '+x.label
    }
    found.push(x)
    for(let i=x.a;i<x.b;i++)used.add(i)
  }
  let exactModel=false
  const unknown=[]
  const left=text.split('').map((c,i)=>used.has(i)?' ':c).join('').trim()
  const full=cat.models.find(m=>m.core===core(left)&&/\d/.test(left))
  if(full){
    found.push({label:full.name,test:m=>m.id===full.id,a:text.indexOf(left),b:text.indexOf(left)+left.length})
    exactModel=true
  } else {
    for(const match of left.matchAll(/[a-z0-9.+/-]+/g)){
      const token=match[0].replace(/^[-./]+|[-./]+$/g,'')
      if(!token||stop.has(token))continue
      const models=exactCode(cat,token)
      const same=models.filter(m=>m.core===core(token))
      if(same.length)exactModel=true
      const tokenRe=boundary(esc(token))
      const checkWord=s=>{tokenRe.lastIndex=0;return tokenRe.test(norm(s))}
      const named=cat.models.some(m=>norm(m.name).includes(token))
      const hit=m=>cat.rows.find(r=>available(m.field(r.id))&&(checkWord(r.label)||checkWord(m.field(r.id))))
      const test=models.length ? m=>models.includes(m) : m=>norm(m.name).includes(token)||!!hit(m)
      if(!named&&!models.length&&!cat.models.some(test))unknown.push(token)
      const a=text.indexOf(token,Math.max(0,text.indexOf(left)))
      found.push({label:token,test,a,b:a+token.length})
    }
  }
  return {conditions:found.sort((a,b)=>a.a-b.a),unknown,exactModel,test:m=>found.every(x=>x.test(m))}
}
export function search(cat,q,patterns) {
  const parts=norm(q).split(/\s+(?:hoac|or)\s+/).filter(Boolean).map(t=>atom(cat,t,patterns))
  const exactModel=parts.some(x=>x.exactModel)
  const unknown=parts.flatMap(x=>x.unknown)
  const conditions=parts.length>1 ? parts.map((x,i)=>({label:(i?'Hoặc · ':'')+x.conditions.map(f=>f.label).join(' + ')})) : parts[0]?.conditions||[]
  const hasRanking=parts.some(p=>p.conditions.some(c=>c.rank))
  // A single reference in an AND query is suitable for an automatic comparison.
  // An OR/multi-reference query has no single unambiguous comparison baseline.
  const refs=parts.length===1?parts[0].conditions.filter(c=>c.reference):[]
  const ref=refs.length&&refs.every(c=>c.reference.id===refs[0].reference.id)?refs[0]:null
  const matching=m=>parts.filter(p=>p.test(m))
  return {conditions,unknown,exactModel,reference:ref?.reference??null,referenceFields:ref?.referenceFields??[],test:m=>!parts.length||parts.some(x=>x.test(m)),
    matchedConditions:m=>matching(m).flatMap(p=>p.conditions),
    rank:hasRanking?m=>Math.min(...matching(m).map(p=>Math.max(0,...p.conditions.filter(c=>c.rank).map(c=>c.rank(m))))):null}
}
// Rank only already-qualified candidates; a closer load never bypasses the
// hardware/Wi-Fi/other query conditions. Missing secondary specs sort last.
export function closestReplacements(query,candidates) {
  const ref=query.reference,field=query.referenceFields?.[0]
  if(!ref||!field)return []
  const gap=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)?Math.abs(a-b):Infinity
  const load=numeric(ref.field(field))
  const score=m=>[gap(numeric(m.field(field)),load),query.rank?.(m)??Infinity,
    gap(m.stats.mbps,ref.stats.mbps),gap(m.stats.sessions,ref.stats.sessions)]
  const order=(a,b)=>{const x=score(a),y=score(b);for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]<y[i]?-1:1;return a.i-b.i}
  return candidates.filter(m=>m.id!==ref.id&&query.test(m)).sort(order)
}
