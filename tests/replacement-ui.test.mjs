import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import {createHash} from 'node:crypto'

// Exercise the built app's real event handlers with a minimal DOM test double.
// This checks selection state, ordering and comparison markup, not browser layout.
test('Replacement UI pins discontinued baseline, preselects nearest three and preserves manual changes',async()=>{
  const els=new Map(),listeners=new Map()
  const element=id=>{
    if(!els.has(id))els.set(id,{id,innerHTML:'',textContent:'',value:'',hidden:false,open:false,options:[{}],dataset:{},
      classList:{toggle(){},add(){},remove(){}},focus(){},setAttribute(){},addEventListener(){},
      querySelectorAll(){return []},showModal(){this.open=true},close(){this.open=false},scrollTo(){}})
    return els.get(id)
  }
  const click=d=>listeners.get('click')({target:{closest:()=>({dataset:d,disabled:false})}})
  const change=(id,checked)=>listeners.get('change')({target:{dataset:{choose:id},checked}})
  const ask=q=>{element('q').value=q;element('q').oninput({target:element('q')})}
  const cards=()=>[...element('grid').innerHTML.matchAll(/<h3><button data-open="[^"]+">([^<]+)/g)].map(m=>m[1])
  const checked=()=>[...element('grid').innerHTML.matchAll(/data-choose="([^"]+)" checked/g)].map(m=>m[1])
  // Use deterministic model values instead of baking the changing production TSV
  // into the UI test's expected results. Preserve the built catalog schema/rules.
  const version=JSON.parse(await fs.readFile('dist/version.json'))
  const catalog=JSON.parse(await fs.readFile('dist/catalog.'+version.hash+'.json'))
  const names=['V2915ac','V1100ax','V2136ax','V2927Fax','V2927','V2928','V2963']
  catalog.router.models=names.map((name,i)=>({id:name.toLowerCase(),name,disc:i===0}))
  const values={
    'Khả năng chịu tải tốt nhất (Tổng)':['80','120','120','150','150','200','300'],
    'PPPoE':['900 Mbps','950 Mbps','2 Gbps','900 Mbps','900 Mbps','9 Gbps','9.3 Gbps'],
    'NAT sessions':['30k','50k','50k','60k','60k','100k','300k'],
    'CPU':['MIPS Dual Core, 880MHz','ARM Dual Core, 1GHz','ARM Dual Core, 1GHz','Intel Dual Core, 800MHz','Intel Dual Core, 800MHz','ARM Quad Core, 1.2GHz','ARM Quad Core, 1.8GHz'],
    'RAM':['128M','512M','512M','512M','256M','1G','2G'],
    'DrayOS version':['4','5','5','4','4','5','5']
  }
  for(const row of catalog.router.rows)row.vals=row.label.startsWith('Wi-Fi tích hợp')?['AC','AC/AX','AC/AX','AC/AX','-','-','-']:(values[row.label]??names.map(()=>'-'))
  const catalogBytes=Buffer.from(JSON.stringify(catalog))
  version.hash=createHash('sha256').update(catalogBytes).digest('hex')
  const versionBytes=Buffer.from(JSON.stringify(version))
  const oldFetch=globalThis.fetch,oldInterval=globalThis.setInterval
  try{
    globalThis.document={getElementById:element,body:element('body'),hidden:false,addEventListener:(name,fn)=>listeners.set(name,fn)}
    globalThis.window={addEventListener(){}}
    globalThis.location={hash:'#router',search:'',pathname:'/'}
    globalThis.fetch=async url=>{
      const file=String(url).split('?')[0].replace(/^\.\//,'')
      const data=file==='version.json'?versionBytes:catalogBytes
      return {ok:true,arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)}
    }
    globalThis.setInterval=()=>0
    await import('../dist/src/app.mjs')
    for(let i=0;i<100&&!cards().length;i++)await new Promise(r=>setTimeout(r,10))
    assert.ok(cards().length,'catalog loaded')
    ask('thay thế 2915ac')
    assert.deepEqual(cards(),['V2915ac','V1100ax','V2136ax','V2927Fax'])
    assert.deepEqual(checked(),['v2915ac','v1100ax','v2136ax','v2927fax'])
    assert.match(element('grid').innerHTML,/Model gốc[^]*Ngừng SX/)
    assert.match(element('hints').innerHTML,/So sánh ngay 4 thiết bị/)
    assert.match(element('bar').innerHTML,/Đã chọn 4\/4/)
    click({act:'compare'})
    assert.equal(element('modal').open,true)
    assert.match(element('modalHead').innerHTML,/So sánh 4 thiết bị/)
    assert.match(element('tableBox').innerHTML,/<thead>[^]*V2915ac[^]*V1100ax[^]*V2136ax[^]*V2927Fax/)
    click({act:'close'})
    change('v1100ax',false)
    assert.equal(checked().length,3)
    element('sort').value='name';element('sort').onchange()
    assert.equal(cards()[0],'V2915ac')
    assert.equal(checked().includes('v1100ax'),false)
    click({act:'unselect'})
    assert.equal(checked().length,0)
    element('go').onclick()
    assert.equal(checked().length,0)
    ask('thay thế 2915ac 130 user')
    assert.deepEqual(cards(),['V2915ac','V2927Fax'])
    assert.deepEqual(checked(),['v2915ac','v2927fax'])
    ask('thay thế 2915ac 10000 user')
    assert.deepEqual(cards(),['V2915ac'])
    assert.deepEqual(checked(),['v2915ac'])
    assert.match(element('hints').innerHTML,/Chưa có model thay thế phù hợp/)
    ask('thay thế 2927')
    assert.equal(cards()[0],'V2927')
    assert.equal(checked().length,4)
    assert.match(element('bar').innerHTML,/Đã chọn 4\/4/)
  }finally{
    globalThis.fetch=oldFetch
    globalThis.setInterval=oldInterval
    delete globalThis.document
    delete globalThis.window
    delete globalThis.location
  }
})
