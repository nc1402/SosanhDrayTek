# Quy tắc tìm kiếm thiết bị DrayTek

**Phiên bản 1.5 · 31/12/2026**  
Dùng cho trang so sánh trên GitHub Pages. File này giúp chuyển lời khách nhập thành điều kiện lọc. Mọi thông số và trạng thái sản phẩm đều do ba bảng TSV cung cấp.

## Cách thêm một cách gọi mới

Ví dụ, để khách gõ “gắn trần” cũng tìm được loại “Ốp Trần”, thêm cụm đó vào `phrases` của `ceiling`. Nếu muốn thêm tính năng, hãy lấy đúng tên dòng từ bảng tương ứng. Lưu file dưới tên `AIsearch.md`, đúng chữ hoa và chữ thường.

- Mỗi mục trong `router`, `ap`, `sw` là một quy tắc. Tên quy tắc cần duy nhất trong nhóm. Giữ nguyên tên cũ để các phép thử vẫn nhận ra nó.
- `row` chỉ chính xác một dòng. Nếu trùng nhãn giữa các nhóm, bổ sung `group` với đúng tiêu đề nhóm. `rows` chỉ dùng cho phép tính được định nghĩa rõ.
- `phrases` là các cách nói tương đương. Bộ tìm kiếm chuẩn hóa dấu tiếng Việt, chữ hoa và khoảng trắng. Giữ dấu cộng trong SFP+, PoE+ và PoE++. Ưu tiên cụm dài và đúng ngữ cảnh.
- `{n}` là số người dùng nhập, chấp nhận số thập phân với dấu chấm hoặc phẩy. Đơn vị quy định trong từng quy tắc. Không tự nâng lên mốc gần nhất. Các điều kiện trong một câu phải cùng đúng, trừ khi người dùng chọn “hoặc”.
- `has` yêu cầu một giá trị hiện có, `contains` tìm một phần trong giá trị. `yes` chỉ khớp giá trị xác nhận hỗ trợ. `equals` so với nội dung ô sau chuẩn hóa. `min` so ngưỡng tối thiểu. `sum_min` cộng các dòng cổng tách biệt rồi so ngưỡng. `range_min` dùng cận dưới khi có khoảng. `rate_min` đổi Gbps sang Mbps theo hệ số 1.000. `status` lọc theo trạng thái cụ thể.
- `{model}` là mã Router tham chiếu, ví dụ 2927, V2927, Vigor2927 hoặc 2925 Series. Chỉ dùng với `model_equivalent`. Ưu tiên model đúng mã rồi mới xét mã rút gọn khớp duy nhất; không tự chọn nếu trùng hoặc không nhận ra.
- `model_equivalent` chỉ áp dụng cho Router, dùng đúng bốn dòng theo thứ tự tải, CPU, RAM, Wi-Fi tích hợp. Không coi chính model tham chiếu là ứng viên thay thế; khi xác định duy nhất một model gốc trong câu truy vấn, ghim model đó đầu danh sách để so sánh, kể cả khi ngừng SX hoặc không thỏa bộ lọc bổ sung. Lấy cận dưới của khoảng tải. Nhận model có tải bằng hoặc cao hơn; nếu tải thấp hơn, chỉ nhận khi số nhân CPU, xung nhịp CPU và dung lượng RAM đều không giảm và ít nhất một thông số tăng. CPU được đánh giá sơ bộ theo số nhân và xung nhịp (MHz); RAM chuẩn hóa về MB (1 GB = 1024 MB). Không suy diễn thông số thiếu/không hợp lệ hoặc hiệu năng thực tế giữa các kiến trúc CPU. Nhóm tải thấp hơn chỉ là phương án phần cứng cần cân nhắc, không bảo đảm thay thế ở tải tối đa. Hiển thị mặc định theo độ tiệm cận: trong số ứng viên hợp lệ, xếp theo chênh lệch tuyệt đối của tải (nhỏ trước); nếu bằng nhau ưu tiên nhóm đạt tải, rồi chênh lệch PPPoE và NAT sessions nhỏ hơn, cuối cùng theo thứ tự bảng. Tự chọn model gốc và tối đa ba ứng viên gần nhất, chỉ từ kết quả đang lọc. Tự cập nhật khi đổi bộ lọc cho đến khi khách tự sửa lựa chọn; không tự chọn lại sau khi khách bỏ chọn. Không tự chọn nếu truy vấn có nhiều model tham chiếu hoặc dùng HOẶC. Các ứng viên ngừng SX vẫn theo bộ lọc hiện có. Nếu model tham chiếu có Wi-Fi tích hợp, bắt buộc model thay thế có Wi-Fi tích hợp cùng thế hệ hoặc cao hơn (N < AC < AX < BE, lấy chuẩn cao nhất trong ô; ví dụ AC/AX được tính là AX). Điều kiện này áp dụng cho cả hai nhóm tải; không dùng tên/hậu tố model để suy đoán Wi-Fi. Nếu model tham chiếu không có Wi-Fi (dấu gạch ngang hoặc giá trị phủ định rõ), không giới hạn theo Wi-Fi. Nếu chưa rõ chuẩn Wi-Fi model tham chiếu, chưa thể đề xuất thay thế; model ứng viên không có hoặc không rõ chuẩn Wi-Fi không đạt yêu cầu Wi-Fi đã xác định. Các điều kiện khác vẫn áp dụng đồng thời (ví dụ cổng WAN, VPN, Wi-Fi, PPPoE); đạt tải không đồng nghĩa thay thế được mọi cổng và tính năng của model cũ.
- Ô trống là chưa có dữ liệu. Dấu gạch ngang không đủ căn cứ để kết luận có hỗ trợ. `Coming soon` là sắp có. Cả ba trường hợp đều không đạt yêu cầu “có”. Riêng khi cộng số cổng theo quy ước bảng Switch, dấu gạch ngang tính là 0, ô trống vẫn là chưa rõ.
- Chỉ khối YAML phía dưới được đọc. Văn bản giải thích, đề xuất và tên model trong tài liệu không tham gia xếp hạng. Không viết mã thực thi, biểu thức chính quy, thông số riêng của model hay danh sách model ưu tiên.

## Quy tắc mẫu

```yaml
version: 1
router:
  equivalent:
    rows: ["Khả năng chịu tải tốt nhất (Tổng)", "CPU", "RAM", "Wi-Fi tích hợp (model có \"n\"/\"ac\"/\"ax\")"]
    op: model_equivalent
    phrases: ["tương đương {model}", "tương đương với {model}", "thay thế {model}", "thay thế cho {model}", "thay cho {model}", "thay {model}", "nâng cấp từ {model}", "nâng cấp {model}", "đổi từ {model}", "tương tự {model}", "có thể thay thế {model}", "có thể thay {model}", "có thể thay cho {model}", "model thay thế {model}", "model tương đương {model}", "router thay thế {model}", "router tương đương {model}", "thay thế model {model}", "tương đương model {model}", "thay thế router {model}", "tương đương router {model}"]
  users:
    row: "Khả năng chịu tải tốt nhất (Tổng)"
    op: range_min
    phrases: ["{n} user", "{n} users", "{n} người dùng", "chịu tải {n} người", "{n} người", "{n} nhân viên", "{n} client", "{n} máy", "{n} thiết bị", "{n} pc"]
  pppoe_g:
    row: "PPPoE"
    op: rate_min
    unit: Gbps
    phrases: ["pppoe {n} gbps", "{n} gbps pppoe", "pppoe {n}g"]
  pppoe_m:
    row: "PPPoE"
    op: rate_min
    unit: Mbps
    phrases: ["pppoe {n} mbps", "{n} mbps pppoe"]
  vpn_channels:
    row: "Tổng số kênh VPN (H2L / L2L)"
    op: min
    phrases: ["{n} kênh vpn", "{n} vpn tunnel", "vpn {n} kênh", "{n} vpn", "vpn {n}"]
  easyvpn:
    row: "EasyVPN"
    op: "yes"
    phrases: ["easyvpn", "easy vpn"]
  wireguard:
    row: "WireGuard"
    op: "yes"
    phrases: ["wireguard", "wire guard", "wg vpn", "wg"]
  policy_sla:
    row: "Policy Route SLA"
    op: "yes"
    phrases: ["policy route sla", "sla policy route", "định tuyến theo sla", "sla"]
  onsite:
    row: "Onsite Controller (Free)"
    op: "yes"
    phrases: ["on-site controller", "onsite controller", "controller tại chỗ", "onsite"]
  draymcp:
    row: "DrayMCP"
    op: "yes"
    phrases: ["draymcp", "dray mcp", "dray-mcp", "mcp", "mcp server", "model context protocol", "ai"]
  ai_gateway:
    row: "AI Gateway"
    op: "yes"
    phrases: ["ai gateway", "ai-gateway", "aigateway", "gateway ai", "cổng kết nối ai", "ai"]
  suricata:
    row: "Suricata"
    op: "yes"
    phrases: ["suricata"]
  ids_license:
    row: "IDS/IPS"
    op: "yes"
    phrases: ["ids/ips", "ids ips", "ids", "ips"]
  ids_planned:
    row: "IDS/IPS"
    op: status
    value: "Coming soon"
    phrases: ["ids/ips sắp có", "ids/ips coming soon"]
  balance:
    row: "Load-Balance (IP/Session based)"
    op: "yes"
    phrases: ["cân bằng tải","load balancing","load balance","load-balance","gộp băng thông","loadbalance"]
  ha:
    row: "High Availability"
    op: "yes"
    phrases: ["ha","dự phòng thiết bị"]
  ssl:
    row: "SSL"
    op: "yes"
    phrases: ["ssl vpn"]
  ipsec:
    row: "IPSEC"
    op: "yes"
    phrases: ["ipsec vpn","ipsec"]
  sdwan:
    row: "SD-WAN"
    op: "yes"
    phrases: ["sdwan","sd wan"]
  threat:
    row: "Threat Protection (License)"
    op: "yes"
    phrases: ["threat protection"]
  rep:
    row: "IP/URL Reputation Filters (License)"
    op: "yes"
    phrases: ["reputation","ip reputation"]
  cloud:
    row: "DrayTek Cloud (Free)"
    op: "yes"
    phrases: ["draytek cloud","cloud"]
  acs:
    row: "VigorACS (License)"
    op: "yes"
    phrases: ["vigoracs","acs"]
  ddns:
    row: "CloudFlare DDNS"
    op: "yes"
    phrases: ["cloudflare ddns","cf ddns"]
  tunnel:
    row: "CloudFlare Tunnel"
    op: "yes"
    phrases: ["cloudflare tunnel","cf tunnel"]
  knock:
    row: "Port Knocking (TOTP)"
    op: "yes"
    phrases: ["knock","totp","port knocking"]
  iptv:
    row: "IPTV IGMP (FPT)"
    op: "yes"
    phrases: ["iptv","igmp","iptv fpt"]
  wifi:
    row: "Wi-Fi tích hợp (model có \"n\"/\"ac\"/\"ax\")"
    op: "has"
    phrases: ["wifi","wi-fi","wi fi","phát wifi","không dây"]
  wifiax:
    row: "Wi-Fi tích hợp (model có \"n\"/\"ac\"/\"ax\")"
    op: "contains"
    value: "AX"
    phrases: ["wifi 6","wi-fi 6","wifi6"]
  marketing:
    row: "Wi-Fi Marketing"
    op: "yes"
    phrases: ["wifi marketing","wi-fi marketing","captive portal","trang chào","hotspot"]
  cf:
    row: "Country Filter (theo quốc gia)"
    op: "yes"
    phrases: ["lọc quốc gia","country filter"]
  wcf:
    row: "Web Content Filter (License)"
    op: "yes"
    phrases: ["wcf","lọc nội dung web"]
  docker:
    row: "Linux APP/Docker"
    op: "yes"
    phrases: ["docker","linux app","container"]
  soar:
    row: "DraySOAR (License)"
    op: "yes"
    phrases: ["draysoar","soar"]
  apm:
    row: "Central AP Management (APM)"
    op: "has"
    phrases: ["apm","quản lý ap"]
  swm:
    row: "Central Switch Management (SWM)"
    op: "has"
    phrases: ["swm","quản lý switch"]
  nat:
    row: "NAT sessions"
    op: "min"
    phrases: ["{n} session","{n} sessions","{n} phiên","{n} nat sessions"]
  ipsec_rate:
    row: "IPSec Throughput (Mbps)"
    op: "min"
    phrases: ["ipsec {n} mbps","{n} mbps ipsec"]
  wg_rate:
    row: "WireGuard Throughput (Mbps)"
    op: "min"
    phrases: ["wireguard {n} mbps","{n} mbps wireguard"]
  port_filter:
    row: "IP/MAC/Port Filter"
    op: "yes"
    phrases: ["ip filter","mac filter","port filter","lọc mac","lọc ip"]
  web_filter:
    row: "Keyword/ URL / DNS Filter"
    op: "has"
    phrases: ["keyword","lọc web","url filter","dns filter"]
  application:
    row: "Application Filter"
    op: "yes"
    phrases: ["lọc ứng dụng","application filter"]
  usb:
    row: "Số cổng USB (3G/4G/LTE)"
    op: "has"
    phrases: ["usb","cổng usb"]

ap:
  mlo:
    row: "Multi-link Operation (MLO)"
    op: "yes"
    phrases: ["mlo", "multi-link operation", "multi link operation"]
  wifi6:
    row: "Thế hệ Wi-Fi"
    op: equals
    value: "Wi-Fi 6 AX"
    phrases: ["wi-fi 6", "wifi 6", "wifi6", "802.11ax"]
  wifi7:
    row: "Thế hệ Wi-Fi"
    op: equals
    value: "Wi-Fi 7 BE"
    phrases: ["wi-fi 7", "wifi 7", "wifi7", "802.11be"]
  ceiling:
    row: "Phương thức lắp đặt"
    op: equals
    value: "Ốp Trần"
    phrases: ["ốp trần", "gắn trần", "lắp trần", "ceiling"]
  outdoor:
    row: "Môi trường hoạt động"
    op: equals
    value: "Outdoor"
    phrases: ["ngoài trời", "outdoor"]
  eth25:
    row: "Cổng 2.5GbE"
    op: min
    value: 1
    phrases: ["cổng 2.5gbe", "lan 2.5g", "cổng 2,5g"]
  roaming_k:
    row: "Roaming 802.11k"
    op: "yes"
    phrases: ["802.11k", "roaming k"]
  poe:
    row: "Phương thức cấp nguồn"
    op: "contains"
    value: "PoE"
    phrases: ["poe","nguồn poe"]
  indoor:
    row: "Môi trường hoạt động"
    op: "equals"
    value: "Indoor"
    phrases: ["trong nhà","indoor"]
  desk:
    row: "Phương thức lắp đặt"
    op: "equals"
    value: "Để Bàn"
    phrases: ["để bàn","đặt bàn"]
  mesh:
    row: "DrayMESH"
    op: "has"
    phrases: ["mesh","draymesh"]
  vlan:
    row: "Vlan 802.1q (cho SSID)"
    op: "yes"
    phrases: ["vlan","802.1q","vlan ssid"]
  mlo_r:
    row: "Roaming 802.11r"
    op: "yes"
    phrases: ["802.11r","roaming r"]
  mlo_v:
    row: "Roaming 802.11v"
    op: "yes"
    phrases: ["802.11v","roaming v"]
  qos:
    row: "Giới hạn băng thông"
    op: "yes"
    phrases: ["giới hạn tốc độ","bandwidth limit"]
  wifi5:
    row: "Thế hệ Wi-Fi"
    op: "equals"
    value: "Wi-Fi 5 AC"
    phrases: ["wifi5","wi-fi 5","wifi 5","802.11ac"]
  wifi6ghz:
    row: "6Ghz Link Speed (Mbps)"
    op: "has"
    phrases: ["6 ghz","6ghz"]
  client5:
    row: "Số lượng Client 5Ghz"
    op: "min"
    phrases: ["{n} client 5ghz","{n} user 5ghz"]
  client24:
    row: "Số lượng Client 2.4Ghz"
    op: "min"
    phrases: ["{n} client 2.4ghz","{n} user 2.4ghz"]
  eth10:
    row: "Cổng 10GbE"
    op: "has"
    phrases: ["cổng 10gbe","lan 10g"]
  channel:
    row: "Độ rộng kênh tối đa (Mhz)"
    op: "min"
    phrases: ["{n}mhz","{n} mhz"]

sw:
  poe_ports:
    rows: ["PoE+(802.3af/at) Ports", "PoE++(802.3af/at/bt) Ports"]
    op: sum_min
    phrases: ["{n} port poe", "{n} ports poe", "{n} cổng poe", "poe {n} cổng", "poe {n} port", "poe {n} ports", "{n} cổng poe+", "{n} port poe+"]
  poe_bt:
    row: "PoE++(802.3af/at/bt) Ports"
    op: min
    phrases: ["{n} port poe++", "{n} cổng poe++", "{n} cổng 802.3bt"]
  poe_budget:
    row: "PoE Power Budget (watts)"
    op: min
    phrases: ["{n}w", "{n} w", "{n} watt", "tổng công suất {n}w"]
  sfp_plus:
    row: "SFP+ (10GbE)"
    op: min
    phrases: ["{n} sfp+", "{n} cổng sfp+", "{n} port sfp+", "{n} sfp plus"]
  sfp:
    row: "SFP (1GbE)"
    op: min
    phrases: ["{n} sfp", "{n} cổng sfp", "{n} port sfp"]
  vlan_count:
    row: "Số VLAN"
    op: min
    phrases: ["{n} vlan", "vlan {n}"]
  icp:
    row: "IP Conflict Prevention"
    op: "yes"
    phrases: ["icp", "ip conflict prevention", "chống trùng ip", "trùng ip", "xung đột ip"]
  poe_any:
    rows: ["PoE+(802.3af/at) Ports","PoE++(802.3af/at/bt) Ports"]
    op: "sum_min"
    value: 1
    phrases: ["poe","poe+","802.3at","802.3af"]
  poe_bt_any:
    row: "PoE++(802.3af/at/bt) Ports"
    op: "has"
    phrases: ["poe++","802.3bt","poe bt"]
  port25:
    row: "2.5GbE"
    op: "min"
    phrases: ["{n} cổng 2.5g","{n} port 2.5g","{n} cổng 2.5gbe","{n} port 2.5gbe"]
  sfpplus_any:
    row: "SFP+ (10GbE)"
    op: "has"
    phrases: ["sfp+","sfp plus","sfpp"]
  sfp_any:
    row: "SFP (1GbE)"
    op: "has"
    phrases: ["sfp"]
  unmanaged:
    row: "Switch Type"
    op: "equals"
    value: "Unmanaged"
    phrases: ["unmanaged","không quản lý"]
  smart:
    row: "Switch Type"
    op: "equals"
    value: "Web Smart"
    phrases: ["web smart","websmart"]
  lite:
    row: "Switch Type"
    op: "equals"
    value: "Smart Lite"
    phrases: ["smart lite","smartlite"]
  l2:
    row: "Switch Type"
    op: "equals"
    value: "L2+ Managed"
    phrases: ["l2+","l2+ managed"]
  lacp_n:
    row: "LACP Group"
    op: "min"
    phrases: ["{n} lacp","{n} nhóm lacp"]
  feature_1:
    row: "ONVIF Surveilance"
    op: "has"
    phrases: ["onvif","camera","ip camera","giam sat","surveillance"]
  feature_2:
    row: "L3 Routing Table"
    op: "has"
    phrases: ["l3","layer 3","layer3","routing","dinh tuyen","route","static route"]
  feature_3:
    row: "VLAN Route"
    op: "has"
    phrases: ["inter-vlan","inter vlan","vlan route"]
  feature_4:
    row: "VLAN Route"
    op: "has"
    phrases: ["vlan","vlans"]
  feature_5:
    row: "DHCP Server"
    op: "has"
    phrases: ["dhcp server"]
  feature_6:
    row: "DHCP Snooping"
    op: "has"
    phrases: ["dhcp snooping"]
  feature_8:
    row: "IP Source Guard"
    op: "has"
    phrases: ["ip source guard","source guard","ipsg"]
  feature_10:
    row: "LACP Group"
    op: "has"
    phrases: ["lacp","link aggregation","gop bang thong"]
  feature_11:
    row: "Spanning Tree"
    op: "has"
    phrases: ["spanning tree"]
  feature_15:
    row: "IGMP Snooping"
    op: "has"
    phrases: ["igmp","iptv","multicast"]
  feature_16:
    row: "MLD Snooping"
    op: "has"
    phrases: ["mld"]
  feature_17:
    row: "QinQ (Basic)"
    op: "has"
    phrases: ["qinq","q-in-q","q in q"]
  feature_18:
    row: "GVRP"
    op: "has"
    phrases: ["gvrp"]
  feature_19:
    row: "MVR"
    op: "has"
    phrases: ["mvr"]
  feature_20:
    row: "sFlow"
    op: "has"
    phrases: ["sflow"]
  feature_21:
    row: "SNMP"
    op: "has"
    phrases: ["snmp"]
  feature_22:
    row: "LLDP-MED"
    op: "has"
    phrases: ["lldp-med","lldp med"]
  feature_23:
    row: "LLDP"
    op: "has"
    phrases: ["lldp"]
  feature_24:
    row: "VigorACS (Since f/w)"
    op: "has"
    phrases: ["vigoracs","acs","quan ly tap trung"]
  feature_25:
    row: "VigorConnect (Since f/w)"
    op: "has"
    phrases: ["vigorconnect"]
  feature_27:
    row: "Rate Limiting"
    op: "has"
    phrases: ["rate limit","rate limiting","gioi han bang thong","bandwidth"]
  feature_31:
    row: "Filtering / Throttling"
    op: "has"
    phrases: ["filtering","throttling"]
  feature_32:
    row: "Console (RJ-45)"
    op: "has"
    phrases: ["console"]
```

## Kiểm tra mỗi khi bổ sung quy tắc

Khi tìm “IDS/IPS”, sử dụng đúng dòng IDS/IPS, độc lập với dòng Suricata. Bảng TSV không còn phân loại IDS/IPS theo giấy phép; không suy ra yêu cầu giấy phép từ dòng này. DrayMCP và AI Gateway là hai điều kiện độc lập, chỉ khớp khi dòng tương ứng xác nhận đang hỗ trợ; không dùng cụm “AI” hoặc “gateway” đứng riêng để suy ra tính năng, không suy diễn tính năng này từ tính năng kia. Các ví dụ sau kiểm tra cách hiểu câu hỏi. Kết quả model thực tế được tính lại từ bản TSV đang dùng. Với Switch, tổng PoE chỉ cộng hai dòng khi xác nhận đây là các nhóm cổng riêng biệt. Cần xem lại quy ước này nếu nhà cung cấp đổi cách thống kê.

| Câu khách nhập | Điều kiện phải nhận ra | Lỗi cần tránh |
|---|---|---|
| tương đương 2927 / thay thế 2927 | equivalent: tải ≥ tải V2927 hoặc tải thấp hơn với phần cứng mạnh hơn theo quy tắc trên | Trả lại chính V2927 hoặc khẳng định tải thấp hơn vẫn chịu đủ tải |
| thay thế 2915ac | equivalent và Wi-Fi tích hợp tối thiểu AC; ghim V2915ac và chọn tối đa 3 ứng viên gần nhất | Coi model gốc là ứng viên, chọn model không Wi-Fi hoặc chỉ N, hoặc vượt quá 4 lựa chọn |
| tương đương 1100ax | equivalent và Wi-Fi tích hợp tối thiểu AX | Trả Router chỉ có AC dù tải cao hơn |
| thay thế Vigor2927 có 2 WAN | equivalent và tối thiểu 2 WAN | Bỏ qua điều kiện WAN |
| thay thế 999999 | Không tìm thấy model tham chiếu | Trả toàn bộ model |
| 120 user PPPoE 2 Gbps | users ≥ 120 và pppoe_g ≥ 2 Gbps | Nâng lên 150 user hoặc đọc tốc độ cổng LAN |
| 16 kênh VPN EasyVPN | vpn_channels ≥ 16 và easyvpn | Đồng nhất tổng kênh VPN với số kênh riêng của từng giao thức |
| IDS/IPS / IPS | ids_license (dòng IDS/IPS) | Tính cả Coming soon, suy diễn giấy phép hoặc lấy giá trị từ dòng Suricata |
| IDS/IPS sắp có | ids_planned | Tính cả model đã hỗ trợ |
| DrayMCP / dray mcp / MCP | draymcp | Nhầm với AI Gateway hoặc tính cả Coming soon |
| AI Gateway / ai-gateway / aigateway | ai_gateway | Nhầm với DrayMCP hoặc tính cả Coming soon |
| Router có DrayMCP và AI Gateway | draymcp và ai_gateway | Chỉ cần có một trong hai tính năng |
| Router có DrayMCP hoặc AI Gateway | draymcp hoặc ai_gateway | Bắt buộc có cả hai tính năng |
| 120 user AI Gateway | users ≥ 120 và ai_gateway | Bỏ qua tải hoặc lọc nhầm DrayMCP |
| AI / gateway | Không nhận diện riêng là draymcp hay ai_gateway | Tự suy ra tính năng từ từ khóa quá chung |
| MLO | mlo | Trả mọi AP có tiêu đề dòng MLO |
| wifi 6 gan tran | wifi6 và ceiling | Dùng tên model thay cho giá trị tiêu chuẩn và kiểu lắp |
| 24 port poe 400w | poe_ports ≥ 24 và poe_budget ≥ 400 | Lẫn tổng cổng mạng với cổng cấp nguồn |
| 4 cổng PoE++ | poe_bt ≥ 4 | Đếm cả cổng chỉ có PoE+ |
| 4 sfp+ | sfp_plus ≥ 4 | Đọc dòng SFP 1GbE |

## Nội dung có thể gửi cho AI khác

> Hãy đọc file này cùng các bảng TSV được cung cấp. Bổ sung cách tìm cho yêu cầu mới của khách hàng. Ưu tiên thêm cụm từ vào quy tắc sẵn có. Chỉ dùng tên dòng có thật và các phép toán đã mô tả. Giữ nguyên các quy tắc không liên quan. Nếu không đủ dữ liệu, hãy nêu rõ dòng TSV hoặc phép toán còn thiếu. Không suy đoán model hay thông số. Trả về phần YAML cần sửa, vị trí đặt, một câu phải khớp và một câu dễ nhầm cần loại. Kiểm tra xung đột với các cụm hiện có, nhất là những cụm có ký hiệu +, ++ và đơn vị tốc độ.
