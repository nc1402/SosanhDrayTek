import {available,positive,negative,numeric,norm,core} from './catalog.mjs'
const esc=s=>s.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&')
const phrase=s=>esc(norm(s)).replace(/(\\\{n\\\}) /g,'$1\\s*').replace('\\{n\\}','(\\d+(?:[.,]\\d+)?)').replace(/ /g,'\\s+')
const boundary=pattern=>new RegExp('(?<![a-z0-9+.])(?:'+pattern+')(?![a-z0-9+]|\\.\\d)','g')
const num=s=>Number(s.replace(',','.'))
const stop=new Set('tim kiem cho toi muon can co va voi ho tro loai thiet bi mot nao hay dung de duoc la cua cac nhung mua giup mang bo phat tu it nhat router draytek switch vigorswitch ap vigorap vigor sw access point for with and'.split(' '))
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
  return {conditions,unknown,exactModel,test:m=>!parts.length||parts.some(x=>x.test(m))}
}
