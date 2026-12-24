"""Build and validate one matching set of product data, search rules and assets."""
import csv
import datetime
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import unicodedata
from pathlib import Path
import yaml

ROOT = Path(__file__).resolve().parents[1]
CATEGORIES = ("router", "ap", "sw")
DISC = re.compile(r"\s*[\[(]?\s*ngừng\s*(sx|sản xuất)\s*[\])]?\s*$", re.I)
GROUPS = {"Performance", "Port", "PoE", "LAN", "VLAN", "Layer3 Features", "Multicast",
          "QoS", "Security", "Management", "THÔNG TIN CHUNG", "BĂNG THÔNG INTERNET (Mbps)",
          "LOADBALANCE & ĐỊNH TUYẾN", "FIREWALL & QUẢN LÝ NGƯỜI DÙNG", "VPN", "QUẢN LÝ THIẾT BỊ"}
OPS = {"min", "sum_min", "range_min", "rate_min", "yes", "equals", "status", "has", "contains", "model_equivalent"}
def check(condition, msg):
    if not condition:
        raise ValueError(msg)

def fold(text):
    s = unicodedata.normalize("NFD", str(text).casefold().replace("đ", "d"))
    return " ".join("".join(c for c in s if not unicodedata.combining(c)).split())

def clean(value):
    return unicodedata.normalize("NFC", value.strip().replace("\r", "\n"))

def parse_tsv(raw, key):
    # Excel uses CRLF between records. Three existing descriptions also have bare CR.
    s = raw.lstrip("\ufeff").replace("\r\n","\n")
    if "\n" not in s:
        s = s.replace("\r", "\n")
    check("\x00" not in s and "\ufffd" not in s, f"{key}.tsv cần mã hóa UTF-8")
    s = s.replace("\r", "\u2028")
    # Preserve the original abbreviation notes that begin with a quoted letter.
    s = re.sub(r'(?m)(^|\t)"(F|V|N/AC/AX)" (?=[^\t\n])', r'\1\2 ', s)
    # Feed physical LF lines only so CR inside an unquoted cell never shifts a column.
    reader = csv.reader((line+"\n" for line in s.split("\n")),delimiter="\t",strict=True)
    table = []
    try:
        for record in reader:
            table.append((reader.line_num,[clean(x.replace("\u2028","\n")) for x in record]))
    except csv.Error as exc:
        raise ValueError(f"{key}.tsv dòng {reader.line_num} sai định dạng TSV. {exc}") from exc
    candidates=[]
    for i,(_,row) in enumerate(table):
        first=next((j for j,v in enumerate(row) if v),None)
        if first is None: continue
        label=fold(row[first])
        if re.match(r"^(ver(?:sion)?\s*\d|thong so\s*/|model$|ten model$)",label) and any(row[first+1:]):
            candidates.append((i,first))
    check(len(candidates)==1,f"{key}.tsv cần duy nhất một hàng tên model")
    start,left=candidates[0]
    line,head=table[start]
    while head and not head[-1]:
        head.pop()
    models=[]
    seen=set()
    for col,cell in enumerate(head[left+1:],left+2):
        name=DISC.sub("",cell).strip()
        ident=re.sub(r"\s+","",fold(name))
        check(ident and ident not in seen and "\n" not in name,
              f"{key}.tsv dòng {line}, cột {col} thiếu hoặc trùng model {cell}")
        models.append(dict(id=ident,name=name,disc=bool(DISC.search(cell))))
        seen.add(ident)
    check(models,f"{key}.tsv thiếu model")
    rows,notes,known=[],[],set()
    current="Thông số chung"
    after_blank=False
    for line,rawrow in table[start+1:]:
        where=f"{key}.tsv dòng {line}"
        if not any(rawrow):
            after_blank=True
            continue
        check(not any(rawrow[:left]),where+" có dữ liệu lệch sang cột đầu")
        label=rawrow[left] if len(rawrow)>left else ""
        check(label,where+" thiếu tên thông số")
        vals=rawrow[left+1:]
        is_marker=label.lower().startswith("[tính năng]")
        if not any(vals) and not is_marker:
            if label.startswith("[ghi chú]") or (key=="router" and (notes or (after_blank and label.startswith("Các ký tự")))):
                notes.append(label.removeprefix("[ghi chú]").strip())
            elif label in GROUPS or re.match(r"^\d+[.)]\s+",label) or label.startswith("[nhóm]"):
                current=label.removeprefix("[nhóm]").strip()
                check(current,where+" thiếu tên nhóm")
            else:
                raise ValueError(where+f' “{label}” chưa có giá trị. Thêm [nhóm], [tính năng] hoặc [ghi chú] ở đầu nhãn.')
            after_blank=False
            continue
        after_blank=False
        label=label[len("[tính năng]"):].strip() if is_marker else label
        ident=fold(current)+"|"+fold(label)
        check(label and ident not in known,where+f" trùng hoặc thiếu nhãn trong {current} · {label}")
        known.add(ident)
        check(len(vals)==len(models),where+f" ({label}) có {len(vals)} giá trị, cần {len(models)}. Kiểm tra các dấu tab và ô trống cuối dòng.")
        check(not any(re.fullmatch(r"#(?:REF!|VALUE!|DIV/0!|NAME\?|N/A|NUM!|NULL!)",v) for v in vals),where+" có ô lỗi công thức")
        rows.append(dict(id=ident,label=label,group=current,vals=vals))
    check(rows,f"{key}.tsv không có thông số")
    for i,m in enumerate(models):
        check(any(r["vals"][i] for r in rows), f'{key}.tsv cột {i+left+2} ({m["name"]}) chưa có thông số')
    return dict(models=models,rows=rows,notes=notes,revision=head[left] if key=="router" else "")

class Strict(yaml.SafeLoader):
    def construct_mapping(self,node,deep=False):
        keys=[self.construct_object(k,deep=deep) for k,v in node.value]
        check(all(isinstance(k,str) for k in keys) and len(set(keys))==len(keys),
              f"AIsearch.md có khóa trùng hoặc sai kiểu gần dòng YAML {node.start_mark.line+1}")
        return super().construct_mapping(node,deep=deep)

def attach_rules(s,data):
    blocks=re.findall(r"(?ms)^~~~yaml[ \t]*\n(.*?)^~~~[ \t]*$",s.replace(chr(96)*3,"~~~").replace("\r\n","\n"))
    check(len(blocks)==1,"AIsearch.md cần đúng một khối yaml")
    check(not any(isinstance(t,(yaml.tokens.AnchorToken,yaml.tokens.AliasToken,yaml.tokens.TagToken)) for t in yaml.scan(blocks[0])),
          "AIsearch.md chỉ nhận dữ liệu YAML trực tiếp")
    cfg=yaml.load(blocks[0],Loader=Strict)
    check(isinstance(cfg,dict) and set(cfg)=={"version",*CATEGORIES} and cfg["version"]==1,"AIsearch.md sai phiên bản hoặc nhóm")
    for k,cat in data.items():
        aliases={}
        cat["rules"]=[]
        check(isinstance(cfg[k],dict) and cfg[k],f"AIsearch.md thiếu quy tắc {k}")
        for name,rule in cfg[k].items():
            tag=f"AIsearch.md {k}.{name}"
            check(isinstance(rule,dict) and not set(rule)-{"op","row","rows","group","unit","phrases","value"},tag+" sai thuộc tính")
            op=rule.get("op")
            check(op in OPS,tag+" sai phép lọc")
            many=op in {"sum_min","model_equivalent"}
            check(("rows" in rule)==many and ("row" in rule)==(not many),tag+" kiểm tra row/rows")
            labels=rule.get("rows",[rule.get("row")])
            check(isinstance(labels,list) and labels and len(set(labels))==len(labels),tag+" dòng thiếu hoặc trùng")
            if op=="model_equivalent":
                check(k=="router" and len(labels)==4 and "value" not in rule and "unit" not in rule,
                      tag+" cần đúng bốn dòng tải, CPU, RAM, Wi-Fi tích hợp theo thứ tự và chỉ áp dụng cho router")
            fields=[]
            for label in labels:
                found=[r for r in cat["rows"] if r["label"]==label and ("group" not in rule or rule["group"]==r["group"])]
                check(len(found)==1,tag+f" cần đúng một dòng “{label}” trong {k}.tsv")
                fields.append(found[0]["id"])
            phrases=rule.get("phrases")
            check(isinstance(phrases,list) and phrases,tag+" thiếu phrases")
            number=op in {"min","sum_min","range_min","rate_min"}
            if number and "value" in rule:
                check(type(rule["value"]) in (int,float) and 0<=rule["value"]<1e15,tag+" giá trị ngưỡng sai")
            if op in {"equals","contains","status"}:
                check(isinstance(rule.get("value"),str) and rule["value"].strip(),tag+" cần giá trị chữ")
            if op=="rate_min":
                check(rule.get("unit") in ("Gbps","Mbps"),tag+" cần đơn vị tốc độ")
            for p in phrases:
                check(isinstance(p,str) and 0<len(p.strip())<=160 and not re.search("[{}]",p.replace("{n}","").replace("{model}","")),tag+" sai cụm từ")
                check(p.count("{n}")==int(number and "value" not in rule),tag+" sai tham số {n} trong "+p)
                check(p.count("{model}")==int(op=="model_equivalent"),tag+" sai tham số {model} trong "+p)
                alias=fold(p)
                check(aliases.setdefault(alias,name)==name,tag+" trùng cụm từ "+p)
            cat["rules"].append({**rule,"id":name,"fields":fields})

def load(get):
    data={k:parse_tsv(get(k+".tsv"),k) for k in CATEGORIES}
    attach_rules(get("AIsearch.md"),data)
    return data

def summary(data):
    lines=["## Kiểm tra danh mục"]
    try:
        previous={k:parse_tsv(subprocess.check_output(["git","show","HEAD^:"+k+".tsv"],cwd=ROOT,stderr=subprocess.DEVNULL).decode(),k) for k in CATEGORIES}
    except (ValueError,subprocess.SubprocessError,FileNotFoundError):
        previous={}
    for k,c in data.items():
        lines.append(f'- {k}.tsv · {len(c["models"])} model · {len(c["rows"])} dòng · {len(c["rules"])} quy tắc')
        if k not in previous:continue
        old=previous[k]
        for field,key in (("models","name"),("rows","label")):
            newkeys={r["id"]:r[key] for r in c[field]}
            oldkeys={r["id"]:r[key] for r in old[field]}
            for title,a,b in (("Thêm",newkeys,oldkeys),("Bỏ",oldkeys,newkeys)):
                if a.keys()-b.keys():lines.append("  - "+title+" · "+", ".join(a[i] for i in a.keys()-b.keys()))
        def cells(cat):
            return {(m["id"],r["id"]):r["vals"][i] for r in cat["rows"] for i,m in enumerate(cat["models"])}
        a,b=cells(c),cells(old)
        diffs=[x for x in a.keys() & b.keys() if a[x]!=b[x]]
        lines.append(f"  - Số ô thay đổi trên các model cũ · {len(diffs)}")
        for m,r in sorted(diffs)[:30]:
            lines.append(f"  - {m} · {r} · {b[m,r]} → {a[m,r]}")
    print("\n".join(lines))
    if os.getenv("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"],"a",encoding="utf8") as f:
            print("\n".join(lines),file=f)

def build():
    data=load(lambda name:(ROOT/name).read_bytes().decode("utf-8-sig"))
    summary(data)
    dest=ROOT/"dist"
    if dest.exists(): shutil.rmtree(dest)
    dest.mkdir()
    blob=json.dumps(data,ensure_ascii=False,separators=(",",":"),allow_nan=False).encode()
    sha=hashlib.sha256(blob).hexdigest()
    (dest/f"catalog.{sha}.json").write_bytes(blob)
    sources=list(sorted((ROOT/"src").glob("*")))+[ROOT/"index.html"]
    app=hashlib.sha256(b"".join(x.read_bytes() for x in sources)).hexdigest()[:12]
    version=dict(schema=1,hash=sha,app=app,commit=os.getenv("GITHUB_SHA","local")[:10],
                 built=datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"))
    (dest/"version.json").write_text(json.dumps(version),encoding="utf8")
    (dest/"src").mkdir()
    for path in sources:
        text=path.read_text(encoding="utf8").replace("__APP_VERSION__",app)
        if path.suffix==".mjs":
            text=re.sub(r'''(from\s*['"]\./[\w-]+\.mjs)(['"])''',rf"\1?v={app}\2",text)
        (dest/path.relative_to(ROOT)).write_text(text,encoding="utf8")
if __name__=="__main__":
    try: build()
    except (ValueError,yaml.YAMLError) as exc:
        sys.exit(f"Lỗi kiểm tra dữ liệu · {exc}")
