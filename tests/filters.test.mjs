import test from 'node:test'
import assert from 'node:assert/strict'
import {prepare,numeric} from '../src/catalog.mjs'
import {filters,fits} from '../src/filters.mjs'

const fixture=(k,rows)=>{
  const size=rows[0][1].length
  const cat=prepare({models:Array.from({length:size},(_,i)=>({name:'Model '+i,id:String(i)})),rows:rows.map(([label,vals],i)=>({label,id:'r'+i,vals}))},k)
  const sets=filters(cat),byId=new Map([...sets.values()].flat().map(f=>[f.id,f]))
  const row=label=>cat.labels.get(label)?.id
  const run=(...selections)=>cat.models.filter(m=>fits(m,selections.map(([id,v])=>[byId.get(id),v]))).map(m=>m.i)
  return {sets,byId,row,run}
}

test('AP: OR within one facet, AND across features, numeric thresholds and new rows',()=>{
  assert.equal(numeric('1,200'),1200)
  assert.equal(numeric('1,000,000'),1000000)
  assert.equal(numeric('2,5 Gbps'),2500)
  const {row,run,byId}=fixture('ap',[
    ['Thế hệ Wi-Fi',['Wi-Fi 5','Wi-Fi 6','Wi-Fi 7','Wi-Fi 7']],
    ['Môi trường hoạt động',['Indoor','Outdoor','Indoor','Outdoor']],
    ['Tốc độ tối đa',['866','1,200','5,760','']],
    ['Multi-link Operation (MLO)',['-','Coming soon','✓','']],
    ['Tính năng mới',['-','✓','✓','']],
  ])
  const wifi=row('Thế hệ Wi-Fi')+'|choice|',env=row('Môi trường hoạt động')+'|choice|'
  assert.deepEqual(run([wifi+'Wi-Fi 6',true],[wifi+'Wi-Fi 7',true]),[1,2,3])
  assert.deepEqual(run([wifi+'Wi-Fi 6',true],[wifi+'Wi-Fi 7',true],[env+'Indoor',true]),[2])
  assert.deepEqual(run([row('Tốc độ tối đa'),'1200']),[1,2])
  assert.ok(byId.get(row('Tốc độ tối đa')).values.includes(5760))
  assert.deepEqual(run([row('Multi-link Operation (MLO)'),true]),[2])
  assert.deepEqual(run([row('Multi-link Operation (MLO)')+'|later',true]),[1])
  assert.deepEqual(run([row('Tính năng mới'),true]),[1,2])
})

test('Router: min requirements and high-speed physical WAN are independent; planned does not count',()=>{
  const {run,row}=fixture('router',[
    ['Khả năng chịu tải tốt nhất (Tổng)',['100','120','150','200']],
    ['Số cổng WAN',['2 x Giga','2 x Giga','P1: 2.5G (Max 2 WAN)','P1: 10G (Max 2 WAN)']],
    ['PPPoE',['900','1 Gbps','2 Gbps','']],
    ['IDS/IPS (License)',['-','Coming soon','✓','']],
  ])
  assert.deepEqual(run(['users','120'],['wan','2'],['wanG2.5',true]),[2,3])
  assert.deepEqual(run(['mbps','2000']),[2])
  assert.deepEqual(run(['wanG10',true]),[3])
  assert.deepEqual(run([row('IDS/IPS (License)'),true]),[2])
  assert.deepEqual(run([row('IDS/IPS (License)')+'|later',true]),[1])
})

test('Switch: speed, PoE overlap, optics, ordered type, token matching and no unverified data',()=>{
  const rows=[
    ['Switch Type',['Unmanaged','Smart Lite','Web Smart','L2+ Managed','L3 Managed']],
    ['1GbE',['8','4','4','-','']],
    ['2.5GbE',['-','4','4','8','8']],
    ['GbE/SFP Combo',['-','-','2','-','-']],
    ['SFP (1GbE)',['-','-','2','-','-']],
    ['SFP+ (10GbE)',['-','2','4','2','2']],
    ['PoE+(802.3af/at) Ports',['-','4','6','4','4']],
    ['PoE++(802.3af/at/bt) Ports',['-','-','-','4','4']],
    ['IGMP Snooping',['-','v1, v2, v3','v2, v3(BISS)','v2, v3(BISS)','v2']],
    ['Spanning Tree',['-','STP','STP, RSTP','STP, RSTP, MSTP','STP']],
  ]
  const {run,row,byId}=fixture('sw',rows)
  assert.deepEqual(run(['switchType','Web Smart']),[2,3,4])
  assert.deepEqual(run(['port25','4'],['port25|PoE+',true]),[3])
  assert.deepEqual(run(['port25','4'],['port25|PoE++',true]),[3])
  assert.deepEqual(run(['port1','8']),[0,1,2,3])
  assert.deepEqual(run(['optical','8']),[2])
  assert.deepEqual(run([row('IGMP Snooping')+'|token|v3',true]),[1,2,3])
  assert.deepEqual(run([row('IGMP Snooping')+'|token|v3(BISS)',true]),[2,3])
  assert.deepEqual(run([row('Spanning Tree')+'|token|RSTP',true]),[2,3])
  assert.equal(byId.get('port10').disabled,true)
  const changed=fixture('sw',[...rows,['10GbE',['-','-','-','-','4']]])
  assert.equal(changed.byId.get('port10').disabled,false)
  assert.deepEqual(changed.run(['port10','4']),[4])
})
