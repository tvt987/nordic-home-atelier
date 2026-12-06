# 01. Tổng Quan Dự Án / Project Overview — Nordic Home Atelier v5.0

## Tóm Tắt Điều Hành / Executive Summary

**Nordic Home Atelier v5.0** (`nordic-home-atelier`) là nền tảng **Copenhagen Architectural Loft 3D Spatial Twin, Building-Science & Turnkey CAD/BOQ Studio** do **Trương Văn Tình (TVT Studio)** thiết kế và xây dựng theo kiến trúc Full-Stack Monorepo. Hệ thống kết hợp giao diện **React 19 + TypeScript + Three.js WebGL + Tailwind CSS v4** với dịch vụ **`.NET 10` Minimal API** (`NordicAtelier.Api` + `NordicAtelier.Domain`), mang lại trải nghiệm thiết kế kiến trúc Bắc Âu thời gian thực đồng bộ 1:1 giữa khung cảnh 3D sống động, bản vẽ 2D CAD chuẩn milimét, phòng thí nghiệm vật lý công trình và bảng dự toán thương mại đa tiền tệ.

**Nordic Home Atelier v5.0** is a flagship Scandinavian architectural interior twin and building-science studio uniting a persistent full-bleed **Three.js 3D Copenhagen Penthouse** (`9.6m x 6.8m x 3.15m` open-plan loft) with deterministic 2D millimeter CAD auditing, astronomical daylight/circadian simulation, NKBA kitchen ergonomics, Sabine room acoustics, an 81-state turnkey material optimizer, and race-safe idempotent consultation booking. Styled in Scandinavian Limestone (`#F7F5F0`), Warm Oak/Walnut (`#8C6A4A`), and Nordic Sage (`#4D6B53`), the application supports full Light/Dark theme polarity and live **English / Vietnamese (`EN/VI`)** switching.

---

## Bài Toán Thực Tế / Real-World Architectural & Business Problem

Trong thực tế tư vấn thiết kế nội thất cao cấp và thi công trọn gói (turnkey interior architecture), quy trình truyền thống thường bị phân mảnh nghiêm trọng giữa 4 nhóm công cụ rời rạc:

1. **Đứt gãy giữa phối cảnh 3D và bản vẽ kỹ thuật 2D CAD**: Phối cảnh tĩnh đẹp mắt nhưng sai tỷ lệ thực tế, dẫn đến va chạm đồ nội thất (AABB collision), lối đi dưới chuẩn tối thiểu (`< 600mm` / `< 800mm`) hoặc đảo bếp cắt ngang tam giác thao tác bếp NKBA (`> 30cm`).
2. **Thiếu kiểm định vật lý công trình sớm (Building-Science Blindness)**: Lựa chọn tỷ lệ kính (`WWR`), loại kính (`Single Clear`, `Double Low-E`, `Triple Nordic Argon`) và nhiệt độ màu đèn (`2400K - 4000K`) theo cảm tính gây chói lóa (`DGP >= 0.40`), tăng tải lạnh ở khí hậu nhiệt đới (`Saigon 10.8 deg N`) hoặc thất thoát nhiệt ở vĩ độ cao (`Copenhagen 55.7 deg N`), và âm vang khó chịu ngoài dải **Scandinavian Calm** (`RT60 0.35s - 0.55s`).
3. **Báo giá BOQ chậm và thiếu minh bạch chi phí - phát thải carbon**: Mỗi lần khách hàng đổi loại gỗ, vải bọc hoặc hạng mức hoàn thiện sàn/tủ/đá/vách tiêu âm, kiến trúc sư phải tính lại thủ công chi phí thi công (6%), thuế VAT (8%), tiền cọc sản xuất (30%), tiến độ đường găng (critical path) và phát thải carbon hàm chứa (`kgCO2e`).
4. **Rủi ro đặt lịch tư vấn & triển khai tĩnh**: Trong thực tế đa người dùng, đặt giữ chỗ phòng trưng bày dễ bị trùng lịch (race condition) nếu thiếu `Idempotency-Key` và khóa nguyên tử; ngược lại khi trình diễn trên web tĩnh (GitHub Pages), ứng dụng lại dễ văng lỗi mạng `ERR_CONNECTION_REFUSED` nếu không có kiến trúc **Deterministic Twin** chạy nội bộ.

---

## Mục Tiêu Hệ Thống & Năng Lực Cốt Lõi / System Goals & Flagship Capabilities

Nordic Home Atelier giải quyết trọn vẹn chuỗi giá trị từ ý tưởng không gian đến hồ sơ đặt hàng A4 & thanh toán cọc VietQR trong một không gian làm việc thống nhất không tải lại trang:

| Phân Hệ / Module | Vai Trò Cốt Lõi (VI) | Core Engineering Capability (EN) |
| :--- | :--- | :--- |
| **Persistent 3D Copenhagen Loft** (`Penthouse3DStage.tsx`) | Sân khấu WebGL toàn khung không bị unmount khi chuyển tab; kéo thả nội thất và đảo bếp trực tiếp trên sàn 3D. | Persistent WebGL spatial twin with direct 3D raycast furniture/surface picking, 5 camera modes, section cutaway (`0.35m - 3.10m`), 2-point 3D ruler, and live NKBA laser beams. |
| **Living World Director** (`penthouseActivityDirector.ts`, `livingPenthouseActors.ts`) | Đạo diễn 4 nhịp sinh hoạt thực tế trong penthouse cùng 3 nhân vật 3D, robot lau sàn LiDAR và rèm lanh tự động. | Deterministic 4-phase architectural choreography (`Design Walk`, `Morning Coffee`, `Smart Blinds`, `Hygge Evening`) with smoothstep blending and zero-GC kinematics. |
| **4 Curated Nordic Packages** (`designPackages.ts`) | Chuyển nhanh 4 gói thẩm mỹ Bắc Âu với tự động đồng bộ vật liệu 3D, giờ nắng, Kelvin và bảng chênh lệch BOQ. | Instant switching across `PKG-CPH-01 Copenhagen Minimal`, `PKG-JPN-02 Japandi Oak`, `PKG-GOT-03 Gothenburg Coastal`, and `PKG-STK-04 Stockholm Monochrome`. |
| **2D Millimeter CAD Planner** (`roomPlanner.ts`, `RoomPlannerSection.tsx`) | Mặt bằng lưới 50mm đồng bộ 2 chiều với 3D, phát hiện va chạm AABB, đo lối đi, chiếu đa giác nắng thật và xuất `.svg`. | Bidirectional 2D CAD planner (`3.0-9.0m x 3.0-8.0m`), 3 presets, 50mm snap grid, `90 deg` center-preserving rotation, synced sun polygon, `localStorage` persistence (up to 6 plans). |
| **Building-Science & Circadian Lab** (`daylightErgonomicsEngine.ts`, `DaylightErgonomicsLab.tsx`) | Mô phỏng BRE/EN 17037 Daylight Factor, chói Wienold DGP, tải nhiệt, chuẩn bếp NKBA + tự động tối ưu 1 chạm và âm học Sabine RT60. | 1:1 parity physics with `.NET 10` backend: DF%, illuminance contours, DGP glare, cooling load (`W/m2`, `BTU/m2`), NKBA auto-optimizer, Sabine RT60, WELL v2 Melanopic EDI & EU Energy Class (`A+` - `C`). |
| **81-State Material & Carbon Optimizer** (`materialOptimizerEngine.ts`, `MaterialTradeoffLab.tsx`) | Tối ưu tổ hợp `3^4 = 81` cấu hình 4 bề mặt kiến trúc (Sàn, Mộc, Đá, Vách tiêu âm) khớp ngân sách mục tiêu cùng đồ thị Pareto Chi phí - Carbon. | Deterministic 81-state target-budget auto-fit solver across `Essential`, `Atelier`, and `Collector` tiers with pure-SVG Cost vs. Embodied Carbon Pareto frontier. |
| **Turnkey BOQ, VietQR & Escrow Booking** (`pricing.ts`, `vietqr.ts`, `apiClient.ts`) | Dự toán đa tiền tệ (`USD`, `EUR`, `VND`, `DKK`), xuất CSV UTF-8 BOM, JSON, Markdown, in hồ sơ A4, mã VietQR offline và khóa lịch tư vấn chuẩn idempotent. | Multi-currency BOQ (`6%` install, `8%` VAT, `30%` deposit), offline EMVCo CRC-16/CCITT-FALSE Techcombank VietQR (`970407`), and `LIVE API | DETERMINISTIC TWIN` idempotent booking. |

### Danh Mục Vật Liệu & Nội Thất Chuẩn Xưởng / Bespoke Catalog & Finish System

- **10 hạng mục nội thất đo ni đóng giày (`FURNITURE_CATALOG`)**: `NA-LIV-01 L-Shaped Linen Sofa`, `NA-DIN-02 Solid Oak Dining Table`, `NA-LIV-03 Lounge Armchair`, `NA-STR-04 Fluted Credenza`, `NA-BED-05 King Platform Bed`, `NA-LIV-06 Marble Coffee Table`, `NA-LGT-07 Architectural Floor Lamp`, `NA-STR-08 Bookshelf Wall`, `NA-TXT-09 Boucle Rug`, `NA-STD-10 Workspace Desk`.
- **3 dòng gỗ chuẩn FSC 0 g/L VOC (`WOOD_FINISHES`)**: `WD-OAK-01 Danish White Oak` (1.00x, 4 tuần), `WD-ASH-02 Japanese Ash` (1.08x, 5 tuần), `WD-WAL-03 Smoked Walnut` (1.18x, 6 tuần).
- **3 chất liệu bọc cao cấp (`FABRIC_FINISHES`)**: `TX-LIN-01 Belgian Oat Linen` (1.00x, 65,000 Martindale), `TX-BOU-02 Ivory Boucle` (1.12x, 85,000 Martindale), `TX-LEA-03 Cognac Saddle Leather` (1.28x, Heirloom Grade A+).

---

## Thế Giới Sống 3D / Living World 3D Actors

Khác với các bản xem trước nội thất tĩnh, **Copenhagen Loft** sở hữu hệ sinh thái nhân vật và thiết bị thông minh sống động được điều phối bởi `penthouseActivityDirector.ts` và dựng hình chi tiết trong `livingPenthouseActors.ts`:

- **Kiến Trúc Sư Astrid (`buildArchitectAstrid`)**: Mặc áo blazer cashmere màu yến mạch, cổ lọ kem, quần âu xám than và tóc bob vàng Bắc Âu; di chuyển dọc hành lang gỗ sồi mở giữa sofa và lò sưởi travertine, cầm máy tính bảng phát sáng hiển thị bản vẽ mặt bằng procedural `NORDIC LOFT 9.6x6.8m` và thực hiện cử chỉ thuyết trình tự nhiên.
- **Gia Chủ Freja (`buildSeatedResident`)**: Ngồi thư giãn trên sofa chữ L vải bouclé trong áo len xanh xô thơm, nhịp thở tinh tế, nghiêng người nhấp ngụm cà phê từ tách gốm stoneware với 3 dải khói nóng S-curve bay lên theo chu kỳ vật lý.
- **Gia Chủ Henrik (`buildTerraceResident`)**: Đứng cạnh vách kính toàn cảnh hướng Tây trong áo len merino xanh hải quân và quần chinos, thưởng thức espresso buổi sáng hoặc đưa tay chạm bảng điều khiển cảm ứng điều tiết rèm lanh tự động khi nắng gắt buổi trưa.
- **Robot Chăm Sóc Sàn Tự Hành (`buildAutonomousFloorCareBot`)**: Thân gốm kem, cản thép đen, tháp LiDAR đồng thau xoay liên tục kèm vòng quét sàn additive; luân chuyển giữa 4 chế độ `patrol`, `cruise`, `edge-scan` và `docked` (về trạm sạc buổi tối Hygge).
- **Môi Trường Thông Minh Đồng Bộ**: Bộ bình pha pour-over trên bàn trà có khói cà phê động, hệ rèm lanh Bỉ 2 cánh chạy motor kèm dải LED thanh ray đổi màu theo pha, cùng các vòng hào quang ánh sáng mặt trời, phòng khách, ban công và lò sưởi.

---

## Giá Trị Kinh Doanh & Hiệu Quả Kỹ Thuật / Business & Engineering ROI

- **Rút ngắn chu kỳ chốt phương án thiết kế (Design-to-Signoff Velocity)**: Khách hàng thấy ngay tác động của từng thay đổi vật liệu, ánh sáng theo giờ và vị trí đồ đạc trên cả 3D, 2D CAD, chỉ số năng lượng EU và tổng mức đầu tư theo 4 loại tiền tệ chỉ trong mili-giây, loại bỏ vòng lặp gửi PDF báo giá kéo dài nhiều ngày.
- **Triệt tiêu lỗi thi công tốn kém (Zero-Defect Spatial Validation)**: Kiểm tra đồng thời va chạm AABB, khoảng hở hành lang, và vi phạm tam giác bếp NKBA ngay trên trình duyệt lẫn API `.NET 10` với độ chính xác 1:1 qua bộ vector chuẩn (`goldenVectorsParity.test.ts`).
- **Tối ưu chi phí vận hành & khả năng trình diễn mọi nơi**: Chế độ kép `LIVE API | DETERMINISTIC TWIN` giúp ứng dụng chạy hoàn hảo cả khi triển khai full-stack Docker Compose (Nginx + `.NET 10` + PostgreSQL 16 + Redis 7) lẫn khi host tĩnh trên GitHub Pages với 0 lỗi console.
- **Hiệu năng 60 FPS phổ quát không kén phần cứng**: Kiến trúc `NUM_POINT_LIGHTS=0`, shadow map cache thông minh và bộ điều phối `StudioStageRuntime` giúp hiển thị mượt mà từ GPU rời, laptop iGPU cho tới trình duyệt giả lập SwiftShader mà không làm đơ giao diện.
