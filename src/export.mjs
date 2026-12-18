// Adapted from this site's original offline VigorSwitch exporter.
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc32=u=>{let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRC[(c^u[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0};
function zip(files){const enc=new TextEncoder(),parts=[],cen=[];let off=0;
 const u16=n=>[n&255,(n>>8)&255],u32=n=>[n&255,(n>>8)&255,(n>>16)&255,(n>>>24)&255];
 files.forEach(([name,data])=>{const nm=enc.encode(name),crc=crc32(data);
  const lh=new Uint8Array([0x50,0x4b,3,4,...u16(20),...u16(0x0800),...u16(0),...u16(0),...u16(0x21),...u32(crc),...u32(data.length),...u32(data.length),...u16(nm.length),...u16(0)]);
  parts.push(lh,nm,data);
  cen.push(new Uint8Array([0x50,0x4b,1,2,...u16(20),...u16(20),...u16(0x0800),...u16(0),...u16(0),...u16(0x21),...u32(crc),...u32(data.length),...u32(data.length),...u16(nm.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(off)]),nm);
  off+=lh.length+nm.length+data.length});
 const cs=cen.reduce((a,b)=>a+b.length,0);
 const end=new Uint8Array([0x50,0x4b,5,6,...u16(0),...u16(0),...u16(files.length),...u16(files.length),...u32(cs),...u32(off),...u16(0)]);
 return new Blob([...parts,...cen,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})}
export function buildXlsx(d){
 const enc=new TextEncoder(),E=x=>String(x).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 const cl=n=>{let s='';n++;while(n>0){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26)}return s};
 const nc=d.cols.length+1,last=cl(nc-1),rows=[],mg=[];let r=0;
 const cell=(c,rr,v,st)=>{const ref=cl(c)+rr;if(v===''||v==null)return`<c r="${ref}" s="${st}"/>`;
  return/^-?\d+(\.\d+)?$/.test(v)?`<c r="${ref}" s="${st}"><v>${v}</v></c>`:`<c r="${ref}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${E(v)}</t></is></c>`};
 const line=(vals,st,ht,sts)=>{r++;rows.push(`<row r="${r}"${ht?` ht="${ht}" customHeight="1"`:''}>${vals.map((v,c)=>cell(c,r,v,sts?sts[c]:st)).join('')}</row>`)};
 const blank=n=>Array(n).fill('');
 line([d.title,...blank(nc-1)],1,30);mg.push(`A${r}:${last}${r}`);
 line([d.info,...blank(nc-1)],8,32);mg.push(`A${r}:${last}${r}`);
 line([d.cmp?'Dòng nền vàng = có điểm khác nhau giữa các model':'',...blank(nc-1)],8);mg.push(`A${r}:${last}${r}`);
 line(['Thông số',...d.cols],2,24);const hr=r;
 d.groups.forEach(g=>{line([g.t,...blank(nc-1)],3,20);mg.push(`A${r}:${last}${r}`);
  g.rows.forEach(x=>line([x.l,...x.v.map(v=>v||'chưa có dữ liệu')],0,Math.min(400,18*Math.max(2,Math.ceil(x.l.length/31),...x.v.map(v=>String(v).split('\n').reduce((h,l)=>h+Math.max(1,Math.ceil(l.length/(d.cols.length>2?19:25))),0)))),[x.d?6:4,...x.v.map(()=>x.d?7:5)]))});
 const sheet=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane xSplit="1" ySplit="${hr}" topLeftCell="B${hr+1}" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols><col min="1" max="1" width="40" customWidth="1"/><col min="2" max="${nc}" width="${d.cols.length>2?26:34}" customWidth="1"/></cols><sheetData>${rows.join('')}</sheetData><mergeCells count="${mg.length}">${mg.map(m=>`<mergeCell ref="${m}"/>`).join('')}</mergeCells><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="${d.cols.length>2?'landscape':'portrait'}" fitToWidth="1" fitToHeight="0"/></worksheet>`;
 const al=(h,w)=>`<alignment horizontal="${h}" vertical="top"${w?' wrapText="1"':''}/>`;
 const xf=(f,fl,b,a)=>`<xf numFmtId="0" fontId="${f}" fillId="${fl}" borderId="${b}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${a}</xf>`;
 const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="6"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="14"/><color rgb="FF1F3864"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FF1F3864"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font><font><i/><sz val="9"/><color rgb="FF5F7479"/><name val="Arial"/></font></fonts><fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF142E51"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFD9E2F3"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF3D6"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFD5DFDD"/></left><right style="thin"><color rgb="FFD5DFDD"/></right><top style="thin"><color rgb="FFD5DFDD"/></top><bottom style="thin"><color rgb="FFD5DFDD"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="9">${xf(0,0,0,al('left',1))}${xf(2,0,0,'<alignment horizontal="left" vertical="center"/>')}${xf(1,2,1,'<alignment horizontal="center" vertical="center" wrapText="1"/>')}${xf(3,3,1,'<alignment horizontal="left" vertical="center"/>')}${xf(4,0,1,al('left',1))}${xf(0,0,1,al('left',1))}${xf(4,4,1,al('left',1))}${xf(0,4,1,al('left',1))}${xf(5,0,0,'<alignment horizontal="left" vertical="center"/>')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
 const sn=E((d.cmp?'SoSanh':'ChiTiet'));
 const files=[['[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
  ['_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
  ['xl/workbook.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${sn}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
  ['xl/_rels/workbook.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
  ['xl/styles.xml',styles],['xl/worksheets/sheet1.xml',sheet]].map(([n,x])=>[n,enc.encode(x)]);
 return zip(files)}
export function buildPdf(d){
 const land=d.cols.length>2,W=land?2339:1654,H=land?1654:2339,mg=70,TW=W-2*mg,nC=d.cols.length;
 const cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
 const F='"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif',fs=26,lh=36,pad=12,fnt=(w,z)=>`${w} ${z}px ${F}`;
 const wrap=(txt,w,f)=>{g.font=f;const out=[];String(txt).split('\n').forEach(par=>{let ln='';par.split(/\s+/).filter(Boolean).forEach(wd=>{const t=ln?ln+' '+wd:wd;if(g.measureText(t).width<=w){ln=t;return}
   if(ln){out.push(ln);ln=''}if(g.measureText(wd).width<=w){ln=wd;return}let sg='';for(const ch of wd){if(g.measureText(sg+ch).width>w){out.push(sg);sg=ch}else sg+=ch}ln=sg});out.push(ln)});return out.length?out:['']};
 const lw=nC===1?Math.round(TW*.4):nC===2?Math.round(TW*.28):Math.round(TW*.2),vw=Math.floor((TW-lw)/nC),cx=c=>mg+(c?lw+(c-1)*vw:0),cw=c=>c?vw:lw;
 const tl=wrap(d.title,TW,fnt('bold',40)),TH=tl.length*52+(d.cmp?78:44);
 const hl=d.cols.map(c=>wrap(c,vw-2*pad,fnt('bold',fs))),hh=Math.max(1,...hl.map(a=>a.length))*lh+2*pad;
 const pages=[[]];let y=mg;const add=it=>pages[pages.length-1].push(it),lim=H-mg-46;
 add({k:'title',y,h:TH});y+=TH+14;add({k:'hdr',y,h:hh});y+=hh;
 const np=()=>{pages.push([]);y=mg;add({k:'hdr',y,h:hh});y+=hh};
 d.groups.forEach(gr=>{const rs=gr.rows.map(r=>{const ll=wrap(r.l,lw-2*pad,fnt('bold',fs)),vl=r.v.map(v=>wrap((v==='✓'||v==='✔')?'Có':(v||'chưa có dữ liệu'),vw-2*pad,fnt('normal',fs)));
   return{r,ll,vl,h:Math.max(ll.length,...vl.map(a=>a.length))*lh+2*pad}});
  const gh=lh+2*pad-4;if(y+gh+rs[0].h>lim)np();add({k:'grp',y,h:gh,t:gr.t});y+=gh;
  rs.forEach(x=>{if(y+x.h>lim)np();add({k:'row',y,h:x.h,x});y+=x.h})});
 const tx=(t,x,yy,f,col)=>{g.font=f;g.fillStyle=col;g.fillText(t,x,yy)};
 g.textBaseline='top';const jpgs=[];
 pages.forEach((pg,pi)=>{g.fillStyle='#fff';g.fillRect(0,0,W,H);g.lineWidth=1.5;g.strokeStyle='#D5DFDD';
  pg.forEach(it=>{
   if(it.k==='title'){tl.forEach((t,i)=>tx(t,mg,it.y+i*52,fnt('bold',40),'#142E51'));
    tx(d.info,mg,it.y+tl.length*52+8,fnt('normal',22),'#5F7479');
    if(d.cmp){g.fillStyle='#FFF3D6';g.fillRect(mg,it.y+tl.length*52+42,36,22);g.strokeRect(mg,it.y+tl.length*52+42,36,22);tx('Dòng nền vàng = có điểm khác nhau giữa các model',mg+48,it.y+tl.length*52+42,fnt('normal',22),'#5F7479')}}
   else if(it.k==='hdr'){g.fillStyle='#142E51';g.fillRect(mg,it.y,TW,it.h);tx('Thông số',cx(0)+pad,it.y+pad,fnt('bold',fs),'#fff');hl.forEach((a,i)=>a.forEach((t,j)=>tx(t,cx(i+1)+pad,it.y+pad+j*lh,fnt('bold',fs),'#fff')))}
   else if(it.k==='grp'){g.fillStyle='#D9E2F3';g.fillRect(mg,it.y,TW,it.h);g.strokeRect(mg,it.y,TW,it.h);tx(it.t,mg+pad,it.y+(it.h-fs)/2-2,fnt('bold',fs),'#1F3864')}
   else{const x=it.x;g.fillStyle=x.r.d?'#FFF3D6':'#fff';g.fillRect(mg,it.y,TW,it.h);
    for(let c=0;c<=nC;c++)g.strokeRect(cx(c),it.y,cw(c),it.h);
    if(x.r.d){g.fillStyle='#C98A00';g.fillRect(mg,it.y,8,it.h)}
    x.ll.forEach((t,j)=>tx(t,cx(0)+pad,it.y+pad+j*lh,fnt('bold',fs),'#142E51'));
    x.vl.forEach((a,i)=>a.forEach((t,j)=>tx(t,cx(i+1)+pad,it.y+pad+j*lh,fnt('normal',fs),x.r.v[i]?'#142E51':'#93A3A6')))}});
  tx(d.info,mg,H-mg-20,fnt('normal',20),'#93A3A6');g.font=fnt('normal',20);const pt=`Trang ${pi+1}/${pages.length}`;tx(pt,W-mg-g.measureText(pt).width,H-mg-20,fnt('normal',20),'#93A3A6');
  const bin=atob(cv.toDataURL('image/jpeg',.9).split(',')[1]),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);jpgs.push(u)});
 const enc=new TextEncoder(),parts=[],offs=[];let pos=0;const put=v=>{const u=typeof v==='string'?enc.encode(v):v;parts.push(u);pos+=u.length};
 const pw=(land?841.89:595.28).toFixed(2),ph=(land?595.28:841.89).toFixed(2),N=pages.length;
 const obj=(n,body)=>{offs[n]=pos;put(`${n} 0 obj\n${body}\nendobj\n`)};
 const hex=[...d.title].map(c=>c.charCodeAt(0).toString(16).padStart(4,'0')).join('');
 put('%PDF-1.4\n');put(new Uint8Array([37,226,227,207,211,10]));
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
 obj(2,`<< /Type /Pages /Kids [${pages.map((_,i)=>`${4+3*i} 0 R`).join(' ')}] /Count ${N} >>`);
 const dt=new Date(),p2=n=>String(n).padStart(2,'0');
 obj(3,`<< /Title <FEFF${hex}> /Producer (DrayTek Compare) /CreationDate (D:${dt.getFullYear()}${p2(dt.getMonth()+1)}${p2(dt.getDate())}${p2(dt.getHours())}${p2(dt.getMinutes())}${p2(dt.getSeconds())}) >>`);
 pages.forEach((_,i)=>{const pn=4+3*i,cn=pn+1,im=pn+2,ct=`q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
  obj(pn,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 ${im} 0 R >> /ProcSet [/PDF /ImageC] >> /Contents ${cn} 0 R >>`);
  obj(cn,`<< /Length ${ct.length} >>\nstream\n${ct}\nendstream`);
  offs[im]=pos;put(`${im} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpgs[i].length} >>\nstream\n`);put(jpgs[i]);put('\nendstream\nendobj\n')});
 const total=3+3*N,xr=pos;put(`xref\n0 ${total+1}\n0000000000 65535 f \n`);for(let n=1;n<=total;n++)put(`${String(offs[n]).padStart(10,'0')} 00000 n \n`);
 put(`trailer\n<< /Size ${total+1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xr}\n%%EOF`);
 return new Blob(parts,{type:'application/pdf'})}
