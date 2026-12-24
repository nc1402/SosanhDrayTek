import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {numeric,portInfo,prepare,exportData} from '../src/catalog.mjs'
import {compile,search,compareQuery,closestReplacements} from '../src/search.mjs'
import {filters,filterHTML,card,tableHTML} from '../src/ui.mjs'
import {buildXlsx} from '../src/export.mjs'
const version=JSON.parse(fs.readFileSync('dist/version.json'))
const bytes=fs.readFileSync('dist/catalog.'+version.hash+'.json')
assert.equal(createHash('sha256').update(bytes).digest('hex'),version.hash)
const raw=JSON.parse(bytes)
test('Units and shared ports',()=>{
  assert.equal(numeric('2.2 Gbps'),2200)
  assert.equal(numeric('300K'),300000)
  assert.equal(numeric('500 ~ 1000'),500)
  assert.equal(numeric(''),null)
  assert.equal(portInfo('WAN/LAN P1: 1G/2.5G (tối đa 4 WAN vật lý và 16 wan ảo)','wan').count,4)
  assert.equal(portInfo('WAN1: GPON WAN2: LAN/WAN','wan').count,2)
})
for(const k of Object.keys(raw)) {
  const c=prepare(raw[k],k),patterns=compile(c)
  test(k+' · rules and views',()=>{
    assert.ok(filterHTML(filters(c),{filters:new Map()}).includes('Bộ lọc'))
    for(const rule of c.rules) {
      for(const phrase of rule.phrases){
        const q=phrase.replace('{n}','24').replace('{model}',c.models[0].name)
        const result=search(c,q,patterns)
        assert.ok(result.conditions.some(x=>x.id===rule.id),'Không nhận diện '+q)
        c.models.filter(result.test)
      }
    }
    for(const m of c.models){
      assert.ok(card(c,m,false,{conditions:[]}).includes('data-open'))
      assert.ok(tableHTML(c,[m],{}).includes('</table>'))
    }
  })
  test(k+' · export model and comparison',async()=>{
    for(const n of [1,2,4]){
      if(n>c.models.length)continue
      const list=c.models.slice(-n)
      const d=exportData(c,list,{},version)
      assert.equal(d.cols.length,n)
      assert.equal(d.groups.filter(g=>g.t!=='Ghi chú từ bảng nguồn').flatMap(g=>g.rows).length,c.rows.length)
      assert.deepEqual(d.groups[0].rows[0].v,list.map(m=>m.field(c.rows[0].id)))
      const bytes=new Uint8Array(await buildXlsx(d).arrayBuffer())
      assert.deepEqual([...bytes.slice(0,2)],[80,75])
    }
  })
}
test('Numeric threshold, exact model, availability and new columns',()=>{
  const cat={models:['V2136','V2136ax','V2963','V1234'].map(name=>({name,id:name.toLowerCase()})),
    rows:[{id:'1',label:'Load',vals:['120','120','300','100']},{id:'2',label:'MLO',vals:['-','','Có','Coming soon']}],
    rules:[{id:'users',op:'range_min',fields:['1'],row:'Load',phrases:['{n} user']},{id:'mlo',op:'yes',fields:['2'],row:'MLO',phrases:['mlo']}]}
  const c=prepare(cat,'router'),pat=compile(c)
  const run=q=>c.models.filter(search(c,q,pat).test).map(m=>m.id)
  assert.deepEqual(run('120 user'),['v2136','v2136ax','v2963'])
  assert.deepEqual(run('120user'),run('120 user'))
  assert.deepEqual(run('MLO'),['v2963'])
  assert.deepEqual(run('2136'),['v2136'])
  assert.deepEqual(compareQuery(c,'so sánh 2136, 2963').chosen,['v2136','v2963'])
  cat.rows[1].vals[3]='Có'
  assert.deepEqual(run('MLO'),['v2963','v1234'])
})

test('Router equivalence: load first, lower load needs no weaker CPU/RAM and one improvement',()=>{
  const names=['V2927','V2927Fax','V2136','V2136ax','V1100ax','V2928','V1000','V1001','V1002','V1003','V1004','V1005','V1006','V1007','V1008','V1009']
  const cat={models:names.map(name=>({name,id:name.toLowerCase()})),rows:[
    {id:'load',label:'Khả năng chịu tải tốt nhất (Tổng)',vals:['150','150','120','120','120','200','120','120','120','120','120','120','','120','120','150 ~ 300']},
    {id:'cpu',label:'CPU',vals:['Intel, Dual Core, 800MHz','', 'ARM A53 Dual Core, 1GHz','ARM A53 Dual Core, 1000MHz','ARM A53 Dual Core, 800MHz','','Dual Core, 800MHz','Dual Core, 700MHz','Single Core, 1GHz','Dual Core, 1GHz','','ARM A11 Dual Core, 450GHz','Quad Core, 1GHz','Dual Core, 800MHz','Dual Core, 1GHz','']},
    {id:'ram',label:'RAM',vals:['256M DDR3','','512M DDR4','256MB DDR3','512M DDR4','','256M','2G','2G','128M','2G','2G','2G','0.25GB','', '']},
    {id:'wifi',label:'Wi-Fi tích hợp',vals:names.map(()=>'-')},
    {id:'vpn',label:'WireGuard',vals:names.map(n=>n==='V2136'?'✓':'-')}
  ],rules:[
    {id:'equivalent',op:'model_equivalent',fields:['load','cpu','ram','wifi'],phrases:['tương đương {model}','thay thế {model}','thay cho {model}']},
    {id:'wg',op:'yes',fields:['vpn'],row:'WireGuard',phrases:['wireguard']}
  ]}
  const c=prepare(cat,'router'),patterns=compile(c)
  const run=q=>{
    const r=search(c,q,patterns)
    return c.models.filter(r.test).sort((a,b)=>r.rank?.(a)-r.rank?.(b)).map(m=>m.name)
  }
  const expected=['V2927Fax','V2928','V1009','V2136','V2136ax','V1100ax']
  assert.deepEqual(run('tương đương 2927'),expected)
  assert.deepEqual(run('THAY THE Vigor 2927'),expected)
  assert.deepEqual(run('thay cho DrayTek V2927'),expected)
  assert.deepEqual(run('thay thế 2927 WireGuard'),['V2136'])
  assert.deepEqual(run('thay thế 999999'),[])
  assert.deepEqual(run('thay thế 213'),[]) // ambiguous partial reference
  assert.deepEqual(run('thay thế 1006'),[]) // reference load missing
  assert.deepEqual(run('2927'),['V2927']) // ordinary exact-model search unchanged
  const r=search(c,'thay thế 2927',patterns)
  assert.equal(r.rank(c.models[1]),0)
  assert.equal(r.rank(c.models[2]),1)
  assert.match(card(c,c.models[2],false,r),/Cần cân nhắc/)
  assert.match(card(c,c.models[1],false,r),/Đạt tải tham chiếu/)
})

test('Router replacement preserves integrated Wi-Fi generation without restricting wired references',()=>{
  const names=['V2000n','V2001ac','V2002ax','V2003be','V2004','V2005','V2006','V2007ax','V2008ac','V2009','V2010ac','V2011ax']
  const cat={models:names.map(name=>({name,id:name.toLowerCase()})), rows:[
    {id:'load',label:'Khả năng chịu tải tốt nhất (Tổng)',vals:['80','80','80','80','300','300','300','60','60','300','80','300']},
    {id:'cpu',label:'CPU',vals:names.map(n=>n==='V2007ax'?'Quad Core, 1.2GHz':'Dual Core, 800MHz')},
    {id:'ram',label:'RAM',vals:names.map(n=>n==='V2007ax'?'512M':'256M')},
    {id:'wifi',label:'Wi-Fi tích hợp',vals:['2.4G N: 40','5GHz AC: 60 2.4G N: 40','5GHz AC/AX: 60 2.4G N: 40','802.11be','-','', 'Coming soon','Wi-Fi 6','802.11ac','Có','Wi-Fi 5','-']}
  ],rules:[{id:'equivalent',op:'model_equivalent',fields:['load','cpu','ram','wifi'],phrases:['thay thế {model}','tương đương {model}']}]}
  const c=prepare(cat,'router'),patterns=compile(c)
  const run=q=>c.models.filter(search(c,q,patterns).test).map(m=>m.name)
  assert.deepEqual(run('thay thế 2001ac'),['V2002ax','V2003be','V2007ax','V2010ac'])
  assert.deepEqual(run('tương đương 2002ax'),['V2003be','V2007ax'])
  assert.deepEqual(run('thay thế 2003be'),[])
  assert.deepEqual(run('thay thế 2000n'),['V2001ac','V2002ax','V2003be','V2007ax','V2010ac'])
  assert.deepEqual(run('thay thế 2004'),['V2005','V2006','V2007ax','V2009','V2011ax']) // explicitly no Wi-Fi: no Wi-Fi constraint
  assert.deepEqual(run('thay thế 2005'),[]) // reference Wi-Fi unknown
  assert.deepEqual(run('thay thế 2009'),[]) // Wi-Fi supported, generation unknown
  const r=search(c,'thay thế 2001ac',patterns)
  assert.match(r.conditions[0].label,/Wi-Fi từ AC/)
  assert.match(card(c,c.models[2],false,r),/Wi-Fi AX \(Wi-Fi 6\) đạt yêu cầu/)
  assert.equal(r.rank(c.models[7]),1) // Wi-Fi AX plus upgraded hardware still qualifies at lower load
  assert.equal(r.test(c.models[11]),false) // suffix AX does not override TSV saying no Wi-Fi
})

test('Replacement baseline is distinct from candidates; nearest eligible loads are ranked for comparison',()=>{
  const names=['V2000ac','V2001ax','V2002ax','V2003ax','V2004ax','V2005ax','V2006','V2007ax','V2008ax']
  const cat={models:names.map((name,i)=>({name,id:name.toLowerCase(),disc:i===0||i===7})),rows:[
    {id:'load',label:'Khả năng chịu tải tốt nhất (Tổng)',vals:['100','150','90','110','100','110','100','100','130']},
    {id:'cpu',label:'CPU',vals:names.map(n=>n==='V2002ax'?'Quad Core, 1GHz':'Dual Core, 800MHz')},
    {id:'ram',label:'RAM',vals:names.map(n=>n==='V2002ax'?'512M':'256M')},
    {id:'wifi',label:'Wi-Fi tích hợp',vals:['AC','AX','AX','AX','AX','AX','-','AX','AX']},
    {id:'pppoe',label:'PPPoE',vals:['900 Mbps','2 Gbps','900 Mbps','2 Gbps','950 Mbps','900 Mbps','900 Mbps','900 Mbps','900 Mbps']},
    {id:'vpn',label:'WireGuard',vals:names.map(n=>n==='V2001ax'?'✓':'-')}
  ],rules:[
    {id:'equivalent',op:'model_equivalent',fields:['load','cpu','ram','wifi'],phrases:['thay thế {model}']},
    {id:'wg',op:'yes',fields:['vpn'],row:'WireGuard',phrases:['wireguard']}
  ]}
  const c=prepare(cat,'router'),patterns=compile(c)
  const q=search(c,'thay thế 2000ac',patterns)
  assert.equal(q.reference.name,'V2000ac')
  assert.equal(q.reference.disc,true)
  assert.equal(q.test(q.reference),false) // baseline is never misclassified as an alternative
  const eligible=c.models.filter(m=>!m.disc&&q.test(m))
  const nearest=closestReplacements(q,eligible)
  assert.deepEqual(nearest.map(m=>m.name),['V2004ax','V2005ax','V2003ax','V2002ax','V2008ax','V2001ax'])
  const chosen=[q.reference,...nearest.slice(0,3)]
  assert.equal(chosen.length,4)
  assert.deepEqual(chosen.map(m=>m.name),['V2000ac','V2004ax','V2005ax','V2003ax'])
  assert.match(card(c,q.reference,true,q),/Model gốc/)
  assert.match(card(c,q.reference,true,q),/Ngừng SX/)
  assert.match(card(c,q.reference,true,q),/checked/)
  const combined=search(c,'thay thế 2000ac WireGuard',patterns)
  assert.equal(combined.reference.name,'V2000ac')
  assert.deepEqual(closestReplacements(combined,eligible).map(m=>m.name),['V2001ax'])
  assert.equal(search(c,'thay thế 2000ac hoặc 2004ax',patterns).reference,null)
  assert.equal(search(c,'2000ac',patterns).reference,null)
  assert.equal(search(c,'thay thế 999999',patterns).reference,null)
})
