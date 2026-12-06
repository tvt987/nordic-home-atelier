# 04. Kỹ Năng Kỹ Thuật Đã Dùng / Engineering Skills Matrix — Nordic Home Atelier v5.0

## 1. Định Vị Năng Lực Kiến Trúc Sư Giải Pháp / Solution Architect Positioning

**Nordic Home Atelier v5.0** không chỉ là một ứng dụng giao diện 3D mà là minh chứng hoàn chỉnh cho năng lực **Solution Architect & Senior/Master Full-Stack Graphics Engineer**: biết chuyển hóa yêu cầu nghiệp vụ phức tạp (thiết kế kiến trúc, vật lý công trình, tối ưu chi phí - carbon, thanh toán escrow) thành một kiến trúc phân tầng rõ ràng, xác định (deterministic), đo lường được và chịu lỗi tốt từ trình duyệt đến backend `.NET 10`.

---

## 2. Ma Trận Kỹ Năng Kỹ Thuật Chi Tiết / Concrete Engineering Skills Matrix

| Nhóm Năng Lực / Domain | Kỹ Năng Chuyên Sâu / Engineering Skill | Bằng Chứng Thực Thi Trong Mã Nguồn (`nordic-home-atelier`) | Cấp Độ / Level |
| :--- | :--- | :--- | :--- |
| **Kiến Trúc Hệ Thống / System Architecture** | Dual-Mode `LIVE API \| DETERMINISTIC TWIN` & Cross-Language Parity | `src/engines/apiClient.ts`, `backend/src/NordicAtelier.Api/Program.cs`, `goldenVectorsParity.test.ts` — đảm bảo độ khớp số học 1:1 giữa TypeScript và `.NET 10` khi chạy cả online lẫn static offline. | Master / Architect |
| **Kiến Trúc Hệ Thống / System Architecture** | ADR Documentation & OpenAPI 3.1 Contract-First Design | `docs/openapi.yaml`, `ADR-001` (2D AABB), `ADR-002` (Turnkey BOQ & 81-State Solver), `ADR-003` (Daylight/NKBA/Sabine) và bộ 4 tài liệu kỹ thuật tích hợp. | Master / Architect |
| **Đồ Họa 3D & Toán Học / 3D Graphics & Math** | Three.js PBR Pipeline, Procedural Textures & Pre-Baked PMREM | `proceduralPbrFoundry.ts` (seeded fBM/Worley/Sobel `DataTexture`), `proceduralPmrem.ts` (4 cubemap nướng sẵn theo giờ nắng, 0ms rebuild), `penthouse3DBuilders.ts`. | Senior / Master |
| **Đồ Họa 3D & Toán Học / 3D Graphics & Math** | Custom GLSL Shader Authoring (Fragment & Vertex) | `nordicInteriorShaders.ts` (`FireplaceEmberGLSL`, `NordicSunShaftGLSL`), `glslShaderLibrary.ts` (`WaterFresnelGLSL` đạo hàm sóng Gerstner giải tích + GGX specular, section cutaway). | Senior / Master |
| **Đồ Họa 3D & Toán Học / 3D Graphics & Math** | Real-Time Kinematics, Coordinate Transforms & 3D Raycasting | `penthouseActivityDirector.ts` (4-phase smoothstep choreography, `lerpAngle`), `livingPenthouseActors.ts` (3 nhân vật khớp nối + LiDAR bot), `spatialToolsOverlay.ts` (3D-to-2D frustum projection). | Senior / Master |
| **Vật Lý Công Trình & Tối Ưu / Physics & Optimization** | Building-Science Physics Modeling | `daylightErgonomicsEngine.ts` (BRE/CIBSE Lynes DF%, tích phân Meinel 11 giờ, Wienold DGP, Sabine `RT60 = 0.161 * V / A`), `designPackages.ts` (WELL v2 Melanopic EDI & EU Energy Class). | Master / Domain Expert |
| **Vật Lý Công Trình & Tối Ưu / Physics & Optimization** | Computational Geometry & Combinatorial Optimization | `roomPlanner.ts` & `penthouse3DEngine.ts` (2D AABB collision, `>= 600/800mm` clearance, point-to-segment NKBA encroachment, 1-click NKBA auto-optimizer), `materialOptimizerEngine.ts` (vét cạn xác định `3^4 = 81` cấu hình ngân sách + biên Pareto). | Senior / Master |
| **Kỹ Thuật Hiệu Năng / Performance Engineering** | Universal 60 FPS WebGL & SwiftShader Anti-Lag Runtime | `studioStageRuntime.ts` (`detectRenderTier`, `NUM_POINT_LIGHTS=0`, WebGL2 `fenceSync` backpressure, `shadowMap.autoUpdate = false`, `StageScratchPool` zero-GC rAF, `IntersectionObserver` + `visibilitychange` + `tvt:pause-bg-webgl`). | Master / Principal |
| **Kỹ Thuật Hiệu Năng / Performance Engineering** | Bundle Splitting & React 19 Concurrent Rendering | `vite.config.ts` (`manualChunks`: `react`, `three`, `graphics-aaa`, `workbench-deep`), `React.lazy` + `Suspense`, `useDeferredValue`, `startTransition`, `content-visibility: auto`. | Senior / Master |
| **Backend & Đồng Thời / Backend & Concurrency** | `.NET 10` Minimal API, Race-Safe Idempotency & Atomic Locking | `backend/src/NordicAtelier.Api/Program.cs` (`TreatWarningsAsErrors=true`, `Idempotency-Key` replay `200 OK` + `X-Idempotent-Replay: true`, tranh chấp song song `1x 201` + `(N-1)x 409`, RFC 7807 `ProblemDetails`). | Senior / Master |
| **Tài Chính & Thương Mại / FinTech & Commercial** | Multi-Currency BOQ & Offline EMVCo VietQR Protocol | `pricing.ts` (`USD/EUR/VND/DKK`, làm tròn 100k VND, 6% lắp đặt, 8% VAT, 30% cọc, UTF-8 BOM CSV), `vietqr.ts` (đóng gói TLV NAPAS 247 + kiểm tổng `CRC-16/CCITT-FALSE` đa thức `0x1021`). | Senior |
| **Bảo Mật & UI/UX / Security & UI Craft** | OWASP Strict CSP, Zero-XSS Pure JSX & Accessible Design | `index.html`, `nginx.conf` (CSP, `X-Frame-Options: DENY`, `nosniff`, `Permissions-Policy`), `ProjectDocsDrawer.tsx` (parser Markdown JSX thuần, 0 `dangerouslySetInnerHTML`, hỗ trợ `Escape` & ARIA), responsive 0px overflow trên 390px và 1440px. | Senior / Master |
| **Kiểm Thử & DevOps / Testing & CI/CD** | Multi-Gate Testing, Docker Compose & Playwright Visual QA | Vitest unit & parity tests, `.NET 10` integration & concurrency tests, multi-service Docker Compose (`web`, `api`, `postgres`, `redis`), Playwright SwiftShader DOM + screenshot gates. | Senior / Master |

---

## 3. Phân Tích 4 Quyết Định Kiến Trúc Tiêu Biểu / Deep Dive on 4 Architectural Decisions

### Quyết Định 1: Kiến Trúc Bản Sao Xác Định (Deterministic Twin) & Đối Chiếu Golden Vector
- **Vấn đề**: Ứng dụng web toàn phần có backend `.NET 10` nhưng cần trình diễn mượt mà cả trên GitHub Pages tĩnh lẫn môi trường Docker doanh nghiệp mà không bị sai lệch kết quả tính toán.
- **Giải pháp**: Tách toàn bộ công thức vật lý (BRE/EN 17037, Wienold DGP, NKBA, Sabine RT60), thuật toán BOQ 81 trạng thái và logic khóa lịch idempotent thành hàm thuần túy không phụ thuộc framework ở cả `src/engines/` và `NordicAtelier.Domain`. Tập kiểm thử `goldenVectorsParity.test.ts` khóa cứng các vector đầu vào/đầu ra để ngăn trôi lệch (drift) giữa C# và TypeScript.

### Quyết Định 2: `NUM_POINT_LIGHTS=0` + WebGL2 `fenceSync` + Shadow Invalidation
- **Vấn đề**: Cảnh nội thất nhiều đèn thường gây rớt khung hình nặng trên laptop iGPU và làm treo hàng đợi IPC 20-30 giây trên trình duyệt giả lập SwiftShader.
- **Giải pháp**: Loại bỏ hoàn toàn `THREE.PointLight`, thay bằng PMREM cubemap nướng sẵn + 1 đèn mặt trời đổ bóng cache (`shadowMap.autoUpdate = false`) + shader GLSL lò sưởi & vòng sáng additive. Kết hợp hàng rào WebGL2 `fenceSync` và tự động tạm dừng khi mở modal (`tvt:pause-bg-webgl`), giữ mượt 60 FPS trên GPU và phản hồi tức thì trên SwiftShader.

### Quyết Định 3: Không Hủy Sân Khấu 3D Khi Chuyển Tab & Phân Mảnh Bundle Bốn Tầng
- **Vấn đề**: Chuyển giữa cấu hình vật liệu, 2D CAD, ánh sáng và đặt hàng nếu unmount `<canvas>` sẽ mất WebGL context (~500ms khởi tạo lại) và làm gián đoạn trải nghiệm khách hàng.
- **Giải pháp**: Thiết kế thanh `LoftInspectorRail` cạnh bên sân khấu WebGL bền bỉ, đồng thời cấu hình Rollup `manualChunks` tách riêng `react`, `three`, `graphics-aaa`, `workbench-deep` và lazy-load `ProjectDocsDrawer` + 4 tài liệu `.md?raw` chỉ khi người dùng chủ động mở xem tài liệu.

### Quyết Định 4: Trình Đọc Tài Liệu Markdown Pure-JSX Không Phụ Thuộc & Zero-XSS
- **Vấn đề**: Nhúng tài liệu kỹ thuật trực tiếp vào ứng dụng bằng thư viện chuyển Markdown sang chuỗi HTML kèm `dangerouslySetInnerHTML` làm tăng kích thước bundle và mở rộng bề mặt tấn công XSS.
- **Giải pháp**: Tự xây dựng bộ phân tích cú pháp Markdown thuần React JSX trong `ProjectDocsDrawer.tsx` (hỗ trợ đầy đủ tiêu đề `H1 - H4`, bảng GFM, danh sách có/không thứ tự, khối mã nguồn, in đậm, mã nội tuyến), 0 thư viện ngoài, 0 `dangerouslySetInnerHTML`, tự động phát sự kiện `tvt:pause-bg-webgl` giải phóng 100% GPU trong khi đọc.

---

## 4. Bằng Chứng Kiểm Chứng Chất Lượng / Verification Rigor

Chất lượng kỹ thuật của `nordic-home-atelier` được bảo chứng bằng quy trình kiểm định đa tầng lặp lại tự động:

1. **Tầng Kiểm Thử Đơn Vị & Đối Chiếu Frontend (`npm test` - Vitest)**:
   - `daylightErgonomics.test.ts` (28 tests): Kiểm định DF%, DGP, tải lạnh, tam giác bếp NKBA + auto-optimize, Sabine RT60.
   - `materialOptimizer.test.ts` (27 tests): Kiểm định 4 bề mặt x 3 hạng mức, Kelvin nhịp sinh học, bộ giải ngân sách 81 trạng thái.
   - `penthouse3DEngine.test.ts` (28 tests): Kiểm định góc nắng 06:00-22:00, kéo thả 3D chống va chạm, NKBA 3D, camera preset & walkthrough.
   - `nordicEngines.test.ts` (28 tests): Kiểm định AABB, 50mm snap, BOQ đa tiền tệ, CSV UTF-8 BOM, chuỗi VietQR CRC-16.
   - `goldenVectorsParity.test.ts` (15 tests): Đối chiếu 1:1 giữa Frontend TypeScript và `.NET 10` Domain.
   - `penthouseActivityDirector.test.ts` (8 tests) & `studioMotion.test.ts` (6 tests): Kiểm định 4 pha Living World, phím tắt và rAF damping.
   - `projectDocs.test.ts`: Kiểm định tính đầy đủ, cấu trúc song ngữ, 0 emoji/dingbat và 0 thẻ HTML/XSS trong cả 4 tài liệu `docs/01..04-*.md`.
2. **Tầng Biên Dịch Nghiêm Ngặt (`npm run build`)**: `tsc -b && vite build` đạt 0 lỗi kiểu, 0 cảnh báo biến thừa, tách chunk tối ưu.
3. **Tầng Backend `.NET 10` (`dotnet test backend/NordicAtelier.sln`)**: 41 bài kiểm thử miền và tích hợp API (`TreatWarningsAsErrors=true`), bao gồm kiểm thử tải tranh chấp đồng thời trên endpoint đặt lịch tư vấn.
4. **Tầng Kiểm Định Giao Diện Trực Quan Playwright (`1440x900` & `390x844`)**: Chạy trên bản dựng `dist/` qua SwiftShader, xác minh `0` lỗi console/pageerror, `0px` tràn ngang desktop & mobile, mở/chuyển đủ 4 tab tài liệu và kiểm duyệt ảnh chụp thực tế.
