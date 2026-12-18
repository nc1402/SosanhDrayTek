import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {numeric,portInfo,prepare,exportData} from '../src/catalog.mjs'
import {compile,search,compareQuery} from '../src/search.mjs'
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
        const q=phrase.replace('{n}','24')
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
