# 03. Công Nghệ Bên Trong / Tech Stack & Architecture — Nordic Home Atelier v5.0

## 1. Danh Mục Công Nghệ Xác Thực / Verified Technology Stack

Mọi phiên bản dưới đây được đối chiếu trực tiếp từ `package.json`, `tsconfig.app.json`, `vite.config.ts`, `backend/src/NordicAtelier.Api/NordicAtelier.Api.csproj`, `docker-compose.yml` và `nginx.conf`:

| Tầng Kiến Trúc / Layer | Công Nghệ & Phiên Bản Thực Tế | Vai Trò Trong Hệ Thống |
| :--- | :--- | :--- |
| **Frontend Runtime** | `react ^19.0.0`, `react-dom ^19.0.0` | UI phản ứng độ trễ thấp, sử dụng `React.lazy`, `Suspense`, `useDeferredValue`, `startTransition`. |
| **Language & Type Safety** | `typescript ~5.7.3` (`ES2022`, `strict: true`, `noUnusedLocals`, `noUnusedParameters`, `noUncheckedIndexedAccess`) | Kiểm soát kiểu tĩnh nghiêm ngặt tuyệt đối cho toàn bộ 12 engine toán học và đồ họa 3D. |
| **Build & Styling** | `vite ^6.2.2`, `@vitejs/plugin-react ^4.3.4`, `tailwindcss ^4.0.14`, `@tailwindcss/vite ^4.0.14` | Đóng gói Rollup phân mảnh (`manualChunks`), hỗ trợ `?raw` Markdown import và CSS token Light/Dark. |
| **3D WebGL Engine** | `three ^0.187.0` (`@types/three ^0.187.0`) | Dựng sân khấu Copenhagen Loft 3D, vật liệu PBR procedural, PMREM cubemap, GLSL shaders và raycasting. |
| **Offline QR Encoding** | `qrcode ^1.5.4` (`@types/qrcode ^1.5.5`) | Sinh mã SVG EMVCo NAPAS 247 VietQR hoàn toàn ngoại tuyến trên trình duyệt, 0 lời gọi bên thứ ba. |
| **Backend API** | `.NET 10` (`net10.0`, `Nullable=enable`, `TreatWarningsAsErrors=true`) Minimal API (`NordicAtelier.Api` + `NordicAtelier.Domain`) | Xác thực mặt bằng AABB milimét, tính vật lý công trình BRE/NKBA/Sabine, BOQ 81 trạng thái và khóa lịch idempotent. |
| **Data & Edge Gateway** | `postgres:16-alpine`, `redis:7-alpine` (AOF, `128mb`, `allkeys-lru`), Nginx Reverse Proxy (`nginx.conf`) | Lưu sổ cái tư vấn, bộ nhớ đệm khóa idempotency, nén Gzip, cache immutable 1 năm cho `/assets/` và OWASP headers. |
| **Automated Verification** | `vitest ^3.0.9` (Frontend Node test runner), `.NET 10` xUnit / `WebApplicationFactory`, Playwright Chromium | Kiểm thử đơn vị, đối chiếu golden-vector đa ngôn ngữ, kiểm thử tranh chấp đồng thời và visual QA 1440x900 / 390x844. |

---

## 2. Kiến Trúc Hệ Thống & Phân Tách Module / Modular System Architecture

```text
+-------------------------------------------------------------------------+
| Browser SPA (React 19 + Vite 6 + Tailwind v4 + Three.js 0.187)          |
|  - Chunk [react]: react, react-dom, scheduler                           |
|  - Chunk [three]: three core + RoundedBoxGeometry + postprocessing      |
|  - Chunk [graphics-aaa]: src/graphics/*, Penthouse3DStage, Builders     |
|  - Chunk [workbench-deep]: src/engines/*, LoftInspectorRail, Studios    |
|  - Lazy Chunk [ProjectDocsDrawer]: Pure JSX Markdown Reader + 4 .md raw |
+-----------------------+-----------------------------------+-------------+
                        |                                   |
     [Default Static / GitHub Pages]              [?api=live / Docker Compose]
                        |                                   |
                        v                                   v
  +-------------------------------------+    +-----------------------------+
  | Deterministic Twin (src/engines/*)  |    | Nginx Gateway (:4340 -> :80)|
  | Bit-exact TypeScript mirror of      |    | Strict CSP + Gzip + Proxy   |
  | .NET 10 physics, BOQ & Escrow lock  |    +--------------+--------------+
  +-------------------------------------+                   |
                                                            v
                                             +-----------------------------+
                                             | .NET 10 Minimal API (:5340) |
                                             | NordicAtelier.Api -> Domain |
                                             +---------+---------+---------+
                                                       |         |
                                                       v         v
                                              +----------+   +---------+
                                              |Postgres16|   | Redis 7 |
                                              +----------+   +---------+
```

### Phân Chia Trách Nhiệm Mã Nguồn / Codebase Module Breakdown

- **`src/graphics/` (7 module đồ họa cấp studio)**:
  - `studioStageRuntime.ts`: Trình quản lý vòng đời WebGL (`StudioStageRuntime`), tự động phân tầng GPU/SwiftShader, backpressure WebGL2 `fenceSync`, shadow caching, vòng lặp 0 cấp phát (`StageScratchPool`), tạm dừng theo viewport/tab/modal và xuất telemetry `window.__TVT_STAGE_METRICS__`.
  - `proceduralPbrFoundry.ts`: Nhà máy sinh texture PBR xác định bằng thuật toán tuần hoàn (seeded fBM, Worley, Sobel normal map) cho gỗ sồi xương cá, đá travertine, đồng thau xước, thép đen, bê tông, vữa khoáng và vải bouclé kèm `DisposableRegistry` triệt tiêu rò rỉ VRAM.
  - `proceduralPmrem.ts`: Nướng sẵn (pre-bake) 4 bản đồ môi trường PMREM cubemap khớp độ sáng (`dawn`, `noon`, `golden`, `night`) với ngưỡng chuyển giao `DIURNAL_CROSSOVER_HOURS`, loại bỏ hoàn toàn độ trễ rebuild PMREM khi kéo thanh giờ nắng.
  - `nordicInteriorShaders.ts` & `glslShaderLibrary.ts`: Thư viện shader GLSL tùy biến gồm `FireplaceEmberGLSL` (ngọn lửa fBM 3 tầng và than hồng nhấp nháy), `NordicSunShaftGLSL` (tia nắng volumetric kèm hạt bụi Bắc Âu làm mềm theo góc nhìn), `WaterFresnelGLSL` (đạo hàm sóng Gerstner 5 tầng giải tích + GGX specular) và shader mặt cắt cutaway.
  - `spatialToolsOverlay.ts`: `SectionPlaneController` điều khiển mặt cắt công trình và `MeasurementRulerTool` chiếu tọa độ 3D sang 2D viewport không cấp phát rác (`projectWorldToViewport`).
- **`src/engines/` (12 engine miền nghiệp vụ thuần túy, 0 phụ thuộc DOM)**:
  - `penthouse3DEngine.ts`: Thiên văn học góc nắng (`06:00 - 22:00`), chuyển đổi vật đen Kelvin sang sRGB (Tanner Helland), biến đổi tọa độ 2 chiều `room2DToWorld3D` / `world3DToRoom2D`, bộ giải kéo thả 3D chống va chạm (`resolve3DFurnitureDrag`) và phân tích tam giác bếp NKBA trong không gian 3D (`computePenthouseNkbaAnalysis`).
  - `penthouseActivityDirector.ts`: Máy trạng thái đạo diễn 4 pha Living World (`stepPenthouseDirector`, `evaluateLivingPenthousePose`) với giới hạn `MAX_DIRECTOR_DT_SEC = 0.05`, nội suy góc ngắn nhất `lerpAngle`, neo ghế sofa động cho Freja và quỹ đạo elip cho robot sàn.
  - `daylightErgonomicsEngine.ts`: Công thức BRE/CIBSE Lynes `DF%`, tích phân bức xạ bầu trời quang Meinel 11 giờ (`Saigon 10.8 deg N` / `Copenhagen 55.7 deg N`), độ chói Wienold DGP, kiểm định & tự tối ưu tam giác bếp NKBA, và âm học Sabine `RT60 = 0.161 * V / A`.
  - `materialOptimizerEngine.ts`: Đánh giá 4 bề mặt x 3 hạng mức, cấu hình nhịp sinh học Kelvin (`2400K - 4000K`) và bộ giải tối ưu ngân sách vét cạn xác định `3^4 = 81` trạng thái (`BudgetAutoFitResult`).
  - `designPackages.ts`: 4 gói thẩm mỹ Bắc Âu, 6 bề mặt raycast 3D, mô phỏng năng lượng EU (`A+` - `C`) và WELL v2 Melanopic EDI Lux, đa giác ánh nắng 2D, thước đo `m / ft`, và trình xuất tài liệu kỹ thuật JSON / Markdown.
  - `roomPlanner.ts`, `catalog.ts`, `materials.ts`, `pricing.ts`, `vietqr.ts`, `apiClient.ts`, `studioMotion.ts`: Quy hoạch mặt bằng AABB 50mm, danh mục 10 nội thất, hệ số vật liệu, dự toán 4 tiền tệ, sinh chuỗi EMVCo CRC-16/CCITT-FALSE VietQR, client API chế độ kép và hệ thống phím tắt.
- **`backend/src/NordicAtelier.Api/` & `NordicAtelier.Domain/` (`.NET 10` Minimal API)**:
  - Cung cấp 7 endpoint chuẩn OpenAPI 3.1.0 (`docs/openapi.yaml`): `GET /health`, `GET /api/v1/catalog/furniture`, `POST /api/v1/floorplan/validate`, `POST /api/v1/spatial/daylight-ergonomics`, `POST /api/v1/boq/calculate`, `POST /api/v1/consultations/reserve`, và `GET /api/v1/consultations/{reservationId}`.
  - Đối chiếu số học 1:1 với frontend qua bộ test `goldenVectorsParity.test.ts` và 3 bản Ghi Nhận Quyết Định Kiến Trúc (`ADR-001`, `ADR-002`, `ADR-003`).

---

## 3. Chiến Lược 60 FPS, `NUM_POINT_LIGHTS=0` & Chống Giật Lag SwiftShader

Để sân khấu 3D chạy ổn định **60 FPS trên phần cứng thực** đồng thời **không bao giờ treo tiến trình GPU trên phần mềm giả lập SwiftShader** (CI/CD, Playwright headless, máy không có GPU rời), hệ thống áp dụng 6 lớp phòng thủ hiệu năng:

1. **Kiến Trúc Không Đèn Điểm (`NUM_POINT_LIGHTS=0`)**:
   - Toàn bộ cảnh 3D không dùng bất kỳ `THREE.PointLight` nào trên mọi tầng GPU/SW, loại bỏ hoàn toàn chi phí tính toán vòng lặp đèn điểm trong fragment shader.
   - Ánh sáng được kết hợp từ đúng **1 đèn mặt trời `DirectionalLight` đổ bóng**, **1 đèn hắt `DirectionalLight` không đổ bóng**, **1 `HemisphereLight`**, bản đồ IBL **PMREM nướng sẵn**, cùng các lớp ánh hắt emissive/additive cho đèn sàn, đèn thả, vòng sáng thông minh và shader lò sưởi `FireplaceEmberGLSL`.
2. **Tự Động Nhận Diện Tầng GPU (`detectRenderTier`) & Giới Hạn DPR Thông Minh**:
   - Đọc `WEBGL_debug_renderer_info` để phân loại:
     - **Discrete GPU (`high-gpu`)**: `maxDpr = 1.5`, shadow map `1024x1024` PCF, không ép trễ khung hình (`minFrameIntervalMs = 0`).
     - **Integrated GPU (`high-gpu`, Intel/Iris/Apple M/Vega)**: `maxDpr = 1.25` để giữ tốc độ lấp đầy pixel ổn định 60 FPS.
     - **Software Rasterizer (`balanced-swiftshader`)**: `maxDpr <= 0.85`, shadow map `512x512`, ép `anisotropy = 1` cho toàn bộ 25+ texture PBR, tắt hậu kỳ Bloom, và giãn nhịp khung hình bằng `setTimeout(110ms)` để nhường luồng chính Chromium xử lý sự kiện click/screenshot tức thì.
   - **Adaptive Hardware Step-Down**: Nếu GPU thực có 6 khung hình liên tiếp `> 22ms`, hệ thống hạ DPR mượt (`1.0 -> 0.85 -> 0.72`) mà không bao giờ rơi vào chế độ 7 FPS của SwiftShader.
3. **WebGL2 Non-Blocking `fenceSync` Backpressure**:
   - Trên tầng `balanced-swiftshader`, sau mỗi khung hình, runtime đặt một hàng rào đồng bộ `gl2.fenceSync(SYNC_GPU_COMMANDS_COMPLETE, 0)` + `gl2.flush()`. Ở nhịp kế tiếp, `clientWaitSync(swFence, 0, 0)` kiểm tra không chặn; nếu GPU phần mềm chưa xử lý xong khung trước, khung mới lập tức bỏ qua, đảm bảo tối đa chỉ có `<= 1` khung hình đang xếp hàng trong tiến trình GPU Chromium.
4. **Cache Bản Đồ Đổ Bóng (`shadowMap.autoUpdate = false`) Trên Mọi Tầng**:
   - Thay vì tính lại bản đồ bóng 60 lần mỗi giây, `shadowMap.autoUpdate` bị tắt hoàn toàn; bản đồ bóng chỉ tái tạo đúng lúc cần thiết thông qua `runtime.invalidateShadows()` khi thay đổi giờ nắng, độ cao mặt cắt, bố cục nội thất hoặc pha Living World.
5. **Vòng Lặp Không Cấp Phát Rác (Zero-GC rAF) & Tạm Dừng Theo Vòng Đời**:
   - `StageScratchPool` cấp phát sẵn duy nhất 1 lần toàn bộ `Vector3`, `Vector2`, `Matrix4`, `Quaternion`, `Color`, `Raycaster`, `Box3`, `Frustum` bên ngoài `requestAnimationFrame`.
   - Vòng lặp tự động dừng (0% GPU) khi: tab trình duyệt bị ẩn (`visibilitychange`), sân khấu 3D cuộn ra ngoài khung nhìn (`IntersectionObserver({ threshold: 0.05 })`), người dùng đang cuộn trang nhanh (`220ms` scroll burst guard), hoặc mở modal/tài liệu (`window.dispatchEvent(new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: true } }))`).
6. **Tiết Lưu Raycast & Đồng Bộ React 19 Bất Đồng Bộ**:
   - Hover raycast tiết lưu `>= 48ms` (khử trùng lặp qua ref, 0 `setState`), drag raycast tiết lưu `>= 46ms`, và bỏ qua 100% raycast khi xoay orbit/nhìn walkthrough.
   - `App.tsx` dùng `useDeferredValue` cho `solarHour`, `kelvin`, `items` và `startTransition` khi chuyển tab Workbench để thanh trượt luôn mượt 60 FPS kể cả khi đồng bộ BOM và Circadian Lab.

---

## 4. Bảo Mật OWASP, Strict CSP & Chống XSS / Security Architecture

Hệ thống áp dụng nguyên tắc **Security-by-Construction** xuyên suốt từ HTML, Nginx Gateway, bộ đọc tài liệu Markdown đến API `.NET 10`:

- **Chính Sách Bảo Mật Nội Dung Nghiêm Ngặt (Strict CSP)**:
  - Trong `index.html`: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self' data: blob:; object-src 'none'; base-uri 'self';`
  - Trong `nginx.conf`: bổ sung đầy đủ header OWASP gồm `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, và `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- **Tuyệt Đối 0 Lỗ Hổng XSS (`Zero-XSS Invariant`)**:
  - Toàn bộ mã nguồn React/TypeScript có **0 lời gọi `dangerouslySetInnerHTML`, 0 `innerHTML`, 0 `eval`, 0 `new Function`**.
  - Trình đọc tài liệu `ProjectDocsDrawer.tsx` phân tích cú pháp Markdown trực tiếp sang cây phần tử React JSX thuần túy (tiêu đề, bảng biểu, danh sách, khối mã nguồn, in đậm, mã nội tuyến), tự động chống chèn thẻ HTML/script ở cấp độ kiến trúc.
- **Chính Sách Không Rò Rỉ Kết Nối Mạng (`apiClient.ts`)**:
  - Không bao giờ tự động gọi `fetch('http://localhost:...')` trên bản dựng tĩnh nhằm tuân thủ tuyệt đối `connect-src 'self'` và giữ log trình duyệt sạch 0 lỗi mạng.
- **Chống Tranh Chấp & Bảo Vệ Lặp Yêu Cầu (`POST /api/v1/consultations/reserve`)**:
  - Bắt buộc header `Idempotency-Key` (`<= 128` ký tự); lặp lại cùng khóa và payload trả về `200 OK` kèm header `X-Idempotent-Replay: true`; dùng lại khóa với payload khác hoặc tranh chấp cùng khung giờ trả về `409 Conflict` theo chuẩn RFC 7807 `ProblemDetails`.
