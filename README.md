# So sánh thiết bị DrayTek

[Router](https://sosanh.draytek.vn/#router) · [Access Point](https://sosanh.draytek.vn/#ap) · [Switch](https://sosanh.draytek.vn/#sw) · [Theo dõi phát hành](https://github.com/nc1402/SosanhDrayTek/actions/workflows/catalog.yml)

## Cập nhật sản phẩm

Chỉnh trực tiếp một hoặc nhiều file ở thư mục gốc. Giữ nguyên tên file và lưu ở dạng UTF-8.

| File | Nhãn thông số hiện tại | Model đầu tiên | Cách cập nhật |
|---|---|---|---|
| [router.tsv](router.tsv) | Cột B | C4 | Giữ cột A trống và nhãn Ver ở B4 |
| [ap.tsv](ap.tsv) | Cột A | B4 | Giữ nhãn Thông Số / Tính Năng |
| [sw.tsv](sw.tsv) | Cột A | B4 | Giữ nhãn Thông số / Specification |
| [AIsearch.md](AIsearch.md) | Khối YAML | — | Thêm cụm từ hoặc khai báo quy tắc cho dòng tương ứng |

1. **Thêm model** bằng cách chèn một cột tại vị trí mong muốn, nhập tên duy nhất và điền thông số. Đánh dấu model cũ bằng hậu tố `(Ngừng SX)`. Một ô trống có nghĩa chưa có thông tin. Dùng `-` cho tính năng không hỗ trợ, `✓` hoặc `Có` khi đã xác nhận, `Coming soon` cho tính năng chưa phát hành.
2. **Thêm thông số** bằng cách chèn hàng vào đúng nhóm, trước phần ghi chú. Mỗi hàng dữ liệu phải đủ số ô kể cả các ô trống ở cuối. Dùng `[nhóm] Tên nhóm` cho tiêu đề mới, `[tính năng] Tên tính năng` cho dòng toàn ô trống và `[ghi chú] Nội dung` cho chú thích. Các dòng đã có dữ liệu chỉ cần tên thông số. Dùng tên khác nhau trong cùng một nhóm.
3. **Bổ sung tìm kiếm** bằng cách cập nhật `phrases` trong file quy tắc. Đọc phần hướng dẫn ở đầu và cuối file. Nếu đổi tên dòng được dùng để lọc, sửa đồng thời `row` hoặc `rows`. Các dòng mới tự hiển thị trong trang chi tiết, so sánh và xuất file. Chỉ định thêm quy tắc cho từ đồng nghĩa và điều kiện chuyên biệt.
4. **Lưu lên main** và mở mục Actions để xem kết quả. Nếu lỗi, mở bước kiểm tra bị đỏ, sửa lỗi theo dòng báo rồi lưu lại. Bản đã phát hành vẫn hoạt động trong lúc chờ. Sau khi mục publish thành công, mở trang web và bấm ngày dữ liệu ở góc trên để kiểm tra. Trang cũng kiểm tra khi quay lại tab, mỗi 5 phút và trước khi xuất file.

## Kiểm tra nhanh sau khi sửa

- Tìm đích danh model vừa sửa, so sánh với model bên cạnh và đối chiếu một dòng đã thay đổi.
- Với Router, thử `tương đương 2927` hoặc `thay thế Vigor2927 có 2 WAN`. Kết quả tải thấp hơn chỉ được gợi ý nếu cấu hình CPU/RAM mạnh hơn theo quy tắc và cần đánh giá lại tải thực tế. Nếu model tham chiếu có Wi-Fi, chỉ tìm các model có Wi-Fi tích hợp cùng thế hệ hoặc mới hơn; thử `thay thế 2915ac` và `thay thế 1100ax`. Model gốc luôn đứng đầu kể cả khi ngừng SX; chọn sẵn tối đa ba ứng viên có tải tiệm cận nhất để nhấn So sánh ngay. Kiểm tra bỏ chọn thủ công và bộ lọc không tự ghi đè lựa chọn đã chỉnh.
- Thử `120 user PPPoE 2 Gbps`, `MLO`, `24 port PoE 400W` và `so sánh 2962, 2963` ở đúng tab.
- Kiểm tra ngày và mã dữ liệu trong bảng chi tiết khi xuất Excel hoặc PDF. Ngày phát hành có thể khác ngày biên tập trong ô Ver của bảng Router.
- Kiểm tra kỹ dòng mô tả cổng dùng chung khi bổ sung sản phẩm mới. Dùng cụm `tối đa 3 WAN` hoặc `tối đa 5 port LAN` khi cổng có thể đổi chức năng. Bộ lọc số cổng WAN chỉ tính cổng vật lý. Ví dụ, `2 WAN 2.5G` yêu cầu tối thiểu hai WAN và ít nhất một cổng WAN đạt 2.5 Gbps. Phép lọc tổng số cổng PoE giả định hai dòng PoE+ và PoE++ là hai nhóm không trùng nhau.
- Dữ liệu hiển thị lấy từ các bảng do người quản trị cập nhật. Với tính năng phụ thuộc thiết bị, license hay firmware, ghi rõ điều kiện trong ô tương ứng.

## Kiểm thử và phát hành

Dùng Python 3.12 với PyYAML 6.0.3 và Node.js 22. Chạy tại thư mục dự án.

```sh
python -m pip install PyYAML==6.0.3
python -m unittest discover -s tests
python scripts/build.py
node --test tests/*.test.mjs
python -m http.server 8080 --directory dist
```

Mở `http://localhost:8080` để thử. Website cần HTTP hoặc HTTPS. GitHub Pages lấy thư mục `dist` từ quy trình [catalog.yml](.github/workflows/catalog.yml). Giữ nguồn Pages ở GitHub Actions. Chỉ nhánh `main` phát hành. Các nhánh `feature/catalog-*` chỉ chạy kiểm tra. Không cần đưa thư mục dist lên GitHub.

Mỗi lần phát hành tạo `version.json` và một file danh mục gắn mã SHA-256. Trình duyệt chỉ đổi phiên bản sau khi kiểm tra đủ dữ liệu. Sau khi thay mã giao diện, tải lại trang nếu có thông báo.

**Khôi phục.** Nếu sai thông số, khôi phục các file liên quan từ commit tốt gần nhất rồi lưu vào main. Để quay lại giao diện trước nâng cấp, có thể dùng nhánh `backup/before-tsv-20261218` làm nguồn Pages theo chế độ Deploy from a branch, thư mục gốc. Trước khi quay lại cơ chế mới, chọn lại GitHub Actions và chạy quy trình trên main.

### Bộ lọc theo từng nhóm thiết bị

- Router: chọn ngưỡng tối thiểu cho tải, PPPoE, WAN/LAN, VPN và NAT sessions; kết hợp 2.5G+/10G, cổng vật lý và các nhóm tính năng.
- AP: lựa chọn cùng một nhóm (thế hệ Wi-Fi, môi trường hoặc phương thức lắp đặt) theo điều kiện HOẶC; các nhóm khác nhau và các tính năng độc lập theo điều kiện VÀ. Thanh trượt chọn ngưỡng tối thiểu; giá trị đầu tiên là Bất kỳ.
- Switch: Switch Type có thứ tự từ Unmanaged đến L3 Managed. Số cổng theo ngưỡng tốc độ RJ45, cổng quang, PoE, VLAN, LACP và switching capacity. Một cổng Combo chỉ tính một lần trong mỗi nhóm. Để lọc số cổng đồng thời đạt tốc độ và PoE trong switch nhiều tốc độ, dùng số tối thiểu chắc chắn có cả hai thuộc tính từ TSV; không suy ra vị trí PoE từ tổng số cổng. Thêm dòng `10GbE` vào sw.tsv để khai báo số cổng RJ45 10GbE (không phải SFP+); bộ lọc tương ứng sẽ tự kích hoạt nếu có model có giá trị dương.
- Các ngưỡng bao gồm cả giá trị thực tế từ TSV. Hàng dữ liệu mới có thể tự tạo bộ lọc dạng số, hỗ trợ hoặc lựa chọn trong nhóm bổ sung; thông số văn bản chi tiết vẫn tìm kiếm và so sánh được. Điều kiện “Sắp có” tách biệt với hỗ trợ hiện tại. Không cần sửa giao diện để thêm model.
