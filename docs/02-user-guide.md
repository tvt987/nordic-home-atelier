# 02. Hướng Dẫn Sử Dụng / User Guide — Nordic Home Atelier v5.0

## 1. Tổng Quan Không Gian Làm Việc / Workspace Orientation

Giao diện **Nordic Home Atelier v5.0** được tổ chức theo cấu trúc **Persistent A1 Workbench**: sân khấu 3D Copenhagen Loft luôn hoạt động mượt mà ở vùng trung tâm và **không bao giờ bị hủy/tải lại** khi bạn chuyển đổi giữa các tab kỹ thuật.

1. **Thanh Điều Hướng Trên Cùng (`Navbar`, chiều cao 56px)**:
   - **Nhãn Chế Độ Runtime (`LIVE API` / `DETERMINISTIC TWIN`)**: Cho biết ứng dụng đang kết nối `.NET 10` API cùng gốc (`?api=live`) hay đang chạy bản sao toán học xác định 100% nội bộ trên trình duyệt.
   - **6 Chế Độ Workbench**: `Inspector` (`Vật Liệu 3D`), `Packages` (`Gói Thiết Kế`), `2D CAD & Ruler` (`2D CAD & Thước`), `Circadian` (`Ánh Sáng`), `Compare (3)` (`So Sánh (3)`), và `Order & Export` (`Đặt Hàng & PDF`).
   - **Cụm Công Cụ Phải**: Chuyển 4 đơn vị tiền tệ (`USD`, `EUR`, `VND`, `DKK`), đổi ngôn ngữ `EN/VI`, chuyển chế độ Sáng/Tối (`Light/Dark`), mở **Docs & Tech** (tài liệu kiến trúc tích hợp), bật bảng phím tắt (`?`), in hồ sơ A4 và xem số lượng hạng mục BOM hiện tại.
2. **Sân Khấu 3D Toàn Khung + Thanh Inspector Gập Mở (`#loft-stage`)**:
   - Bên trái chiếm trên 75% bề rộng màn hình desktop là khung nhìn WebGL 3D `Penthouse3DStage`.
   - Bên phải là thanh `LoftInspectorRail` dạng kính mờ có thể thu gọn/mở rộng để tối đa hóa không gian quan sát 3D.
3. **Các Phòng Thí Nghiệm Chuyên Sâu Phía Dưới (`BelowFoldStudios`)**:
   - Cuộn xuống dưới sân khấu 3D (hoặc nhấn phím `1` - `6`) để mở rộng toàn màn hình các phân khu: **2D CAD Floorplan Planner**, **3-Slot Design Comparator**, **Daylight / NKBA / Sabine Lab**, **Material Cost-Carbon Tradeoff Lab**, **Bespoke Collection**, và **Turnkey BOM & VietQR Checkout**.

---

## 2. Điều Khiển Sân Khấu 3D & 5 Góc Máy / 3D Stage Controls & Camera Presets

### Thao Tác Trực Tiếp Trên Không Gian 3D / Direct 3D Interactions

- **Xoay và thu phóng góc nhìn (Orbit & Zoom)**: Nhấn giữ chuột trái vào vùng trống và kéo để xoay camera quanh căn hộ; lăn con lăn chuột để phóng to/thu nhỏ mượt mà theo bộ giảm chấn hàm mũ.
- **Kéo thả nội thất & Đảo bếp trực tiếp trong 3D**: Di chuột lên bất kỳ món nội thất nào (Sofa L, Bàn trà, Ghế bành, Bàn ăn...) hoặc **Đảo Bếp Đá Travertine** (con trỏ chuyển sang `grab`), nhấn giữ và kéo trực tiếp trên mặt sàn. Hệ thống tự động bắt lưới **50mm**, giữ chặt trong tường bao và hiển thị thẻ cảnh báo thời gian thực:
  - **Xanh lá (`Clear`)**: Không va chạm, khoảng hở lưu thông đạt chuẩn.
  - **Cam (`Tight`)**: Lối đi giữa hai khối dưới `60cm` (`MIN_WALKWAY_CLEARANCE_M = 0.6`).
  - **Đỏ (`Collision`)**: Phát hiện chồng lấn AABB với nội thất khác hoặc đảo bếp.
- **Chạm chọn bề mặt kiến trúc 3D (Surface Raycast Picking)**: Nhấp trực tiếp vào 1 trong 6 bề mặt (`Herringbone Oak Floor`, `Venetian Limewash Walls`, `Travertine Kitchen Island`, `Brushed Brass Luminaires`, `Acoustic Oak Slat Wall`, `Travertine Fireplace Hearth`) để mở thông số vật liệu tương ứng ngay trên tab `Inspector`.

### 5 Chế Độ Camera Kiến Trúc / 5 Architectural Camera Modes

Thanh điều khiển phía dưới sân khấu 3D (`loft-bottom-dock`) cung cấp 5 góc máy chuẩn kiến trúc:

| Nút Camera (EN / VI) | Góc Nhìn & Hành Vi Đặc Biệt |
| :--- | :--- |
| **Living Lounge** / `Phòng Khách` | Góc nhìn đại cảnh tiêu chuẩn bao quát toàn bộ phòng khách gỗ sồi, bộ sofa chữ L, KTS Astrid, Freja, Henrik, lò sưởi travertine và robot sàn. |
| **Kitchen Island** / `Đảo Bếp` | Chuyển góc cắt gọn vào khu đảo bếp phía Đông để dễ kéo đảo bếp và kiểm tra tam giác thao tác NKBA. |
| **Dollhouse Cutaway** / `Mặt Cắt 3D` | Kích hoạt chế độ mặt cắt mô hình và hiện thanh trượt **Cut (`0.35m` - `3.10m`, mặc định `1.35m`)** ở góc trên bên phải để cắt ngang tường bao ở mọi cao độ. |
| **Window Daylight POV** / `Góc Cửa Sổ` | Vào góc nhìn thứ nhất ngang tầm mắt (`1.62m`), tự động chỉnh nắng sáng `09:00`; dùng chuột kéo để quay đầu và phím **`W A S D`** để đi bộ tham quan bên trong căn hộ. |
| **Evening Hygge** / `Đêm Hygge` | Chuyển khung cảnh sang `20:30` hoàng hôn sâu, bật sáng lò sưởi than gỗ bạch dương GLSL và bộ đèn thả đồng thau 2700K ấm áp. |

### Công Cụ Đo Đạc & Tia Laser NKBA / Precision Top-Right HUD Tools

- **Thước Đo 2 Điểm 3D <-> 2D (`Ruler` / `Thước`)**: Bật nút `Ruler`, nhấp **Điểm A** rồi **Điểm B** bất kỳ trên sàn 3D. Đường đo đứt đoạn và nhãn kích thước (`m / cm` hoặc `ft' in"`) sẽ chiếu lên không gian 3D và đồng bộ lập tức sang bản vẽ 2D CAD.
- **Tia Laser Tam Giác Bếp NKBA (`NKBA x.xm`)**: Bật để hiển thị trực tiếp 3 tia laser nối **Chậu Rửa Đảo Bếp <-> Bếp Nấu Tường Bắc <-> Tháp Tủ Lạnh**. Nếu bạn kéo đảo bếp hoặc ghế chắn ngang quá `30cm`, tia laser lập tức phản ánh trạng thái vi phạm và cập nhật chu vi tổng (`m`).

---

## 3. Đạo Diễn Thế Giới Sống 3D / Living World Choreography Phases

Hàng trên cùng của thanh dock dưới (`penthouse-living-scene-bar`) điều khiển 4 kịch bản sống động của **KTS Astrid**, **Freja**, **Henrik**, **Robot chăm sóc sàn LiDAR** và **Rèm lanh tự động**:

| Pha Kịch Bản (EN / VI) | Giờ Nắng Mục Tiêu | Thời Lượng | Đóng Rèm | Chế Độ Robot | Hoạt Cảnh Của Các Nhân Vật & Không Gian |
| :--- | :---: | :---: | :---: | :--- | :--- |
| **1. Design Walk** (`Kiến Trúc Sư Tư Vấn`) | `16:30` | `11s` | `14%` | `patrol` | **KTS Astrid** dạo bước tại lối đi tràn nắng, nâng máy tính bảng bản vẽ phát sáng và thuyết trình mặt bằng; **Freja** lắng nghe trên sofa; **Henrik** quan sát từ ban công kính. |
| **2. Morning Coffee** (`Nắng Sáng Bắc Âu`) | `09:15` | `11s` | `5%` | `cruise` | Nắng sáng rọi rộng trên sàn gỗ sồi; **Freja** ngả lưng nhấp ngụm cà phê với 3 làn khói nóng cường độ 100% cùng bình pour-over trên bàn trà; **Henrik** nâng tách espresso; robot chạy vòng nhanh dọn sàn. |
| **3. Smart Blinds** (`Tự Động Ánh Sáng`) | `13:30` | `11s` | `66%` | `edge-scan` | Nắng đỉnh trưa chiếu mạnh; **Henrik** giơ tay chạm bảng cảm ứng trên khung cửa Tây kéo khép 2 cánh rèm lanh Bỉ; dải LED thanh ray và vòng sáng sàn chuyển xanh ngọc (`#7CB594`) cân bằng độ chói; robot quét mép sàn. |
| **4. Hygge Evening** (`Thư Giãn Hygge`) | `20:30` | `12s` | `78%` | `docked` | Màn đêm Copenhagen buông xuống; rèm khép 78%, lò sưởi 2700K và đèn đồng thau tăng cường ánh ấm (`hyggeAmberBoost = 1.0`); **Freja** thư giãn sâu; **robot sàn tự về trạm sạc** tại tọa độ `(1.08, -1.42)`. |

- **Nút `Auto` (`Tự Động`)**: Bật/tắt chế độ tự chuyển pha liên tục sau mỗi 11-12 giây với chuyển tiếp mượt (`smoothstep`), tự động hòa trộn cả tư thế nhân vật, rèm cửa, robot và góc nắng.
- **Thanh Trượt Giờ Nắng (`06:00 - 22:00`) & 3 Nút Nhanh**: Chọn nhanh `09:00 Morning`, `16:30 Golden`, `20:30 Evening` hoặc kéo thanh trượt theo bước `0.25h` (15 phút) để quan sát tia nắng GLSL quét chéo mặt sàn và chỉ số độ rọi `lx` thay đổi theo thời gian thực.

---

## 4. Quy Trình Nghiệp Vụ Cốt Lõi / Step-by-Step Studio Workflows

### Bước A — Phối Vật Liệu & Chọn Gói Thiết Kế (`Inspector` & `Packages`)
1. Mở tab **`Inspector`** trên thanh phải: chọn 1 trong 3 dòng gỗ (`Danish White Oak`, `Japanese Ash`, `Smoked Walnut`) và 1 trong 3 chất liệu bọc (`Belgian Oat Linen`, `Ivory Boucle`, `Cognac Saddle Leather`). Toàn bộ texture PBR trên sàn, tủ, nan gỗ và sofa trong 3D cập nhật ngay tại chỗ không nhấp nháy.
2. Nếu đang chọn một món đồ nội thất, bạn có thể nhấn xoay `90 deg`, tinh chỉnh tọa độ từng bước 50mm hoặc xóa khỏi phòng.
3. Chuyển sang tab **`Packages`**: thử bấm lần lượt **Copenhagen Minimal**, **Japandi Oak**, **Gothenburg Coastal**, và **Stockholm Monochrome** để xem gói nào tối ưu nhất về chi phí/m2 và chênh lệch phát thải carbon so với phương án gốc.

### Bước B — Quy Hoạch Mặt Bằng 2D CAD (`2D CAD & Ruler` & `RoomPlannerSection`)
1. Chuyển sang tab **`2D CAD & Ruler`** hoặc cuộn tới khu **2D CAD Room Planner** (phím `1`).
2. Chọn 1 trong 3 mặt bằng mẫu (`Thao Dien Penthouse`, `Kyoto Minimalist Bedroom`, `Nordic Executive Study`) hoặc kéo thanh kích thước phòng (`3.0m - 9.0m` rộng x `3.0m - 8.0m` sâu).
3. Thêm món đồ mới từ danh mục (hệ thống tự tìm vị trí trống bằng `findAutoPlacePosition`), kéo thả trên lưới 50mm và quan sát **đa giác ánh nắng mặt trời 2D** dịch chuyển đồng bộ 1:1 với thanh trượt `solarHour`.
4. Kiểm tra tỷ lệ lưu thông (`Circulation Flow %`), số cặp va chạm (`Collisions`), lưu tối đa 6 phương án vào `localStorage` hoặc bấm xuất bản vẽ kỹ thuật **`.svg`**.

### Bước C — Phòng Thí Nghiệm Nhịp Sinh Học, Ánh Sáng, Bếp NKBA & Âm Học (`Circadian` & `DaylightErgonomicsLab`)
1. Ở tab **`Circadian`** trên thanh phải:
   - Kéo thanh nhiệt độ màu đèn **`2400K - 4000K`** (2400K ánh nến Hygge -> 3000K Warm Atelier -> 4000K Daylight Studio).
   - Đổi loại kính (**Single Clear**, **Double Low-E**, **Triple Nordic Argon**) và vĩ độ khí hậu (**Copenhagen 55.7 deg N** vs **Saigon 10.8 deg N**).
   - Theo dõi trực tiếp **Natural + Artificial Lux**, **WELL v2 Melanopic EDI Lux**, **LED Power Density (`W/m2`)**, **Total EUI (`kWh/m2.yr`)** và xếp hạng năng lượng **EU Class (`A+` - `C`)**.
2. Cuộn xuống **Daylight, NKBA & Sabine Acoustics Lab** (phím `2`):
   - **La Bàn Ánh Sáng & Bức Xạ Mặt Trời**: Chọn hướng mặt tiền 8 hướng (`N/NE/E/SE/S/SW/W/NW`), mùa (`Summer Solstice`, `Equinox`, `Winter Solstice`), tỷ lệ kính `WWR 15% - 70%` để đọc **Daylight Factor (`DF %`)**, **Wienold DGP Glare**, **Cooling Load (`W/m2`, `BTU/m2`)** và 4 vùng suy giảm độ rọi theo chiều sâu phòng.
   - **Kiểm Định Tam Giác Bếp NKBA**: Thử preset *Broken Corridor Violation* để thấy cảnh báo lỗi từng cạnh (`< 1.22m` hoặc `> 2.74m`) và chu vi (`4.0m - 7.9m`), sau đó bấm **"Auto-Optimize to NKBA Spec"** để bộ giải hội tụ về cấu hình đạt chuẩn `ERGONOMIC PASS`.
   - **Âm Học Sabine (`RT60`)**: Điều chỉnh tỷ lệ vách nan gỗ sồi, rèm bouclé, thảm len dệt tay và bề mặt microcement để đưa đường cong suy giảm âm vang về vùng tối ưu **`0.35s - 0.55s` (Scandinavian Calm)**.

### Bước D — Tối Ưu Ngân Sách 81 Trạng Thái & So Sánh 3 Phương Án (`Compare (3)` & `MaterialTradeoffLab`)
1. Tại **`MaterialTradeoffLab`** (phím `3`), chọn hạng hoàn thiện (`Essential`, `Atelier`, `Collector`) cho 4 nhóm bề mặt (Sàn, Mộc, Đá, Vách tiêu âm) hoặc kéo thanh **Ngân Sách Mục Tiêu (Target Budget)** rồi bấm **Auto-Fit**: thuật toán duyệt toàn bộ 81 tổ hợp để tìm cấu hình đạt điểm thẩm mỹ + độ bền cao nhất mà không vượt ngân sách.
2. Tại tab **`Compare (3)`** (hoặc `DesignComparatorSection`), bấm **Pin Current** để lưu cấu hình hiện tại vào 1 trong 3 khe so sánh song song (giá/m2, carbon/m2, điểm tổng hợp) và nạp lại bất kỳ phương án nào bằng 1 cú nhấp chuột.

### Bước E — Chốt Dự Toán BOQ, Thanh Toán VietQR & Đặt Lịch Tư Vấn (`Order & Export` & `BomCheckoutSection`)
1. Mở tab **`Order & Export`** hoặc cuộn tới **Turnkey BOM & Checkout** (phím `6`).
2. Rà soát từng dòng nội thất (tự động đồng bộ từ phòng 3D) và tùy chọn gộp gói bề mặt hoàn thiện (`Include Surfaces in BOM`). Kiểm tra bảng tính tự động: **Subtotal + 6% Installation + 8% VAT = Grand Total**, cùng **30% Bespoke Production Deposit** theo 4 loại tiền (`USD`, `EUR`, `VND`, `DKK`).
3. Chọn chế độ thanh toán (`30% Deposit` hoặc `100% Full`) để sinh mã **VietQR Techcombank (EMVCo NAPAS 247)** hoàn toàn offline kèm nội dung chuyển khoản chuẩn `NORDIC NA-2026-09`.
4. Chọn khung giờ tư vấn tại **Copenhagen Bredgade Gallery** hoặc **Thao Dien Private Gallery** và bấm đặt lịch: thử bấm lại cùng khóa để quan sát phản hồi idempotent replay, hoặc thử đặt khung giờ đã khóa cọc (`CPH-2027-03-14-1600`) để kiểm chứng cơ chế chống trùng lịch `409 Conflict`.
5. Xuất hồ sơ trọn gói: **UTF-8 BOM `.csv`**, **`.json` Specification Schema v5**, **`.md` Technical Spec**, hoặc bấm **Print Proposal** để in bản hồ sơ kiến trúc A4 sạch đẹp (`@media print`).

---

## 5. Phím Tắt Studio / Studio Keyboard Shortcuts

Tất cả phím tắt được xử lý qua `src/engines/studioMotion.ts` và tự động bỏ qua khi con trỏ đang nhập liệu trong ô `input`/`textarea`/`select`:

| Phím Tắt | Chức Năng (VI) | Action (EN) |
| :--- | :--- | :--- |
| `1` - `6` | Cuộn mượt tới 6 phân khu chuyên sâu (`planner`, `daylight-lab`, `tradeoff`, `materials`, `collection`, `bom`) | Smooth-scroll jump to studio sections |
| `Space` | Tạm dừng / Tiếp tục vòng lặp 3D Copenhagen Loft | Pause / Resume 3D WebGL stage |
| `R` | Xoay 90 độ món nội thất đang chọn | Rotate selected furniture piece 90 deg |
| `Shift + R` | Đặt lại góc nhìn `Living Lounge` và nắng `16:30` | Reset 3D hero camera & Golden Hygge lighting |
| `W` `A` `S` `D` | Di chuyển góc nhìn người đi bộ trong chế độ `Window Daylight POV` | First-person walkthrough movement |
| `L` | Chuyển nhanh ngôn ngữ Tiếng Anh / Tiếng Việt | Toggle `EN / VI` locale |
| `?` | Bật / Tắt bảng gợi ý phím tắt góc dưới phải | Toggle studio shortcuts legend |
| `Esc` | Đóng hộp thoại tài liệu, bảng phím tắt và thoát chế độ Thước đo | Close open drawers/modals & exit ruler mode |
