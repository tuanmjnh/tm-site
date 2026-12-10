# TM-Site — Upgrade Brief: Independent MongoDB Storefront APIs & Full Storefront Completion

**Repository:** <https://github.com/tuanmjnh/tm-site>  
**Vai trò:** Storefront/public website độc lập, tối ưu dữ liệu, API và trải nghiệm dành riêng cho website.  
**Mục tiêu:** Hoàn thiện TM-Site bằng cách tự kết nối MongoDB qua `@tuanmjnh/tm-mongo` + `mongoose`, tự xây models/repositories/services/API; sử dụng shared collection contracts và libraries từ `tm-platform` để tương thích dữ liệu với `tm-admin`.

## 1. Kiến trúc đã thống nhất

- `tm-site` và `tm-admin` là hai app độc lập, build/deploy/run riêng.
- TM-Site được phép kết nối trực tiếp MongoDB dùng chung (ví dụ database `sen-tuan`) thông qua `@tuanmjnh/tm-mongo` và `mongoose`.
- TM-Site không bắt buộc gọi HTTP API của Admin để đọc products, categories, menus, posts/pages hoặc site configuration.
- TM-Site tự sở hữu BFF/API routes, repository, services, loaders, caching, filtering, aggregation và DTOs phù hợp với storefront.
- `tm-platform` cung cấp canonical collection data contracts, types, validation, constants, pure domain helpers và Mongo connection helpers dùng chung.
- TM-Site giữ Mongoose models và query logic riêng; không import runtime models hoặc Mongo connection singleton từ TM-Admin.
- Admin vẫn là nơi quản trị chính các dữ liệu catalog/content/menu/config; Site được read trực tiếp theo ownership matrix. Quyền ghi nghiệp vụ của Site phải được định nghĩa rõ, không suy ra từ quyền đọc.

**Điều này thay thế nhận định ở audit cũ rằng Site truy cập Mongo trực tiếp là sai kiến trúc.** Direct Mongo access là thiết kế mong muốn; cần nâng cấp implementation để an toàn, chính xác và đầy đủ.

## 2. Baseline từ lần audit trước

Snapshot đã audit:

- Commit `8e08be0e719136970fef1e3146831857db10e78e`.
- `server/db/mongo.ts` đã có Mongo connection path dùng `tm-mongo`/Mongoose.
- `server/db/tm-admin-repository.ts` đã có raw collection projections.
- `lib/config/env.ts` có modes `mongo`, `live`, `fixture`, `unconfigured` và auto mode selection cần kiểm tra lại.
- `server/loaders/storefront.ts` có nhánh direct Mongo và nhánh live/API/fixture.
- Site đã có BFF routes cho bootstrap, catalog, content, search, orders, revalidation, health…
- `lib/api/adapters.ts` đã có navigation adapter; adapter đang làm phẳng item và làm mất children/metadata.
- `MobileBottomNav` thực tế đã nhận `navigation.bottomQuick`; không được lặp lại việc coi tính năng này chưa được nối.
- Cart provider còn một số coupon/shipping values hard-code; trong live path, checkout đã có nguy cơ trả synthetic order từ fixture thay vì tạo order thực.
- Product/article/sitemap loaders có giới hạn chỉ xử lý 50 kết quả đầu ở một số path.
- Auth/account UI chưa phải một session/auth implementation hoàn chỉnh.
- Chưa có GitHub Actions workflow ở snapshot; package scripts chưa có typecheck/test; `next.config.ts` bỏ qua ESLint trong build.

Agent phải kiểm tra lại latest `main` trước khi sửa và đánh dấu từng item: `confirmed`, `fixed`, `drift`, `unknown`.

## 3. Đọc trước khi sửa

- `README.md`, `docs/**`, `docs/API_INTEGRATION.md`, `docs/BASELINE_AND_GAP_REPORT.md`.
- `lib/config/env.ts` và server-only config.
- `server/db/**`, `server/models/**` (nếu có), repositories và loaders.
- `server/loaders/storefront.ts`.
- `lib/api/adapters.ts`, `lib/api/client.ts`.
- `app/api/**` toàn bộ API handlers.
- `components/layout/**`, `components/commerce/**`, account/auth components.
- `package.json`, `pnpm-lock.yaml`, `next.config.ts`, hosting configs và CI.
- Shared contracts/versions trong `tm-platform` và collection definitions thật trong `tm-admin`.

Không đọc/in secret values. Chỉ báo tên biến môi trường và trạng thái configured/missing.

## 4. MongoDB connection và server boundaries

### 4.1 Connection layer

Chuẩn hóa `server/db/mongo.ts` theo API thật của `@tuanmjnh/tm-mongo`:

- Chỉ chạy server-side; đặt boundary rõ bằng `server-only` hoặc convention phù hợp.
- Một connection cache đúng cho process/serverless runtime, không mở connection cho mỗi request.
- Hỗ trợ hot reload development mà không đăng ký connection/model lặp.
- Có connect timeout, selection timeout, error path và logging không chứa credentials.
- Database name phải rõ ràng theo env. Không âm thầm fallback sang database khác.
- Production không được tự chuyển sang fixture hoặc `live` giả khi Mongo config lỗi.
- Test có thể inject test connection/URI và đóng connection sau test suite.

### 4.2 Model layer riêng của Site

- Site tự định nghĩa Mongoose schemas/models phù hợp với queries của storefront.
- Model phải trỏ đúng collection name thực tế; tránh Mongoose tự pluralize sai.
- Dùng shared persisted-data contracts từ `tm-platform` để kiểm chứng shape.
- Không copy một bộ schema TypeScript độc lập không có parity tests.
- Không import TM-Admin server model hoặc repository trực tiếp.
- Read model/projection riêng của Site được phép, nhưng không thay đổi persisted schema/semantics ngầm.

Nếu Site cần collection riêng (cache/search analytics/revalidation/session…), dùng namespace rõ ràng và ghi owner là Site; không tạo collection thay thế cho dữ liệu Admin khi chưa có quyết định.

## 5. Repository / service / API architecture

Dùng các layers phù hợp cấu trúc hiện tại; không refactor toàn bộ chỉ để đổi tên folder.

```text
app/api/v1/...              # Request/response, validation, status codes
server/services/...         # Storefront use-cases/domain orchestration
server/repositories/...     # Mongoose queries, projections, pagination
server/models/...           # Local Mongoose models
server/db/...               # Mongo connection and model registry
lib/adapters/...            # DB/domain -> Site DTO mapping
lib/validators/...          # Request validation (shared schema where appropriate)
```

Yêu cầu:

- API route không chứa truy vấn Mongo dài hoặc business logic phức tạp.
- Không trả raw Mongoose document; luôn serialize qua DTO và lọc fields.
- Validate query params/body bằng Zod/shared schemas phù hợp.
- Có consistent error envelope/status codes, input limits, rate limit cho public write/search endpoints.
- Query projections tối thiểu; chống NoSQL injection, regex abuse, unbounded limit và unsafe sort field.
- Caching/revalidation theo domain; không cache private/customer-specific response ở shared CDN.
- Log request correlation và lỗi có cấu trúc; không log PII không cần thiết.

## 6. Dùng shared contracts từ `tm-platform`

Khi `tm-platform` phát hành persisted data-contract package:

- Cài đúng version đã release.
- Dùng schemas/types/constants theo public exports.
- Viết local Mongoose models nhưng thêm parity tests với shared contract.
- Tách persisted Mongo document, domain model và Site response DTO.
- Nếu cần storefront-specific projection, đặt trong Site adapter; không chỉnh shared contract để phục vụ riêng một UI.
- Với field mới, báo cáo Admin/Platform và tuân thủ versioning/migration.

Giữ `@tuanmjnh/tm-admin-contracts` chỉ nếu Site còn dùng API HTTP contracts/client hoặc utilities hợp lệ. Không xóa dependency trước khi tìm hết imports/consumers.

## 7. Menu/navigation — yêu cầu ưu tiên P0

Site phải đọc menu collection trực tiếp từ Mongo theo shared contract và giữ đầy đủ cấu trúc.

### Nguồn dữ liệu

- MenuGroup và MenuItem (tên collection/field phải xác minh từ Admin source thật).
- Group positions/locations: header, footer, quick hoặc giá trị đã được xác nhận.
- Parent-child theo parentId hoặc relation thực tế.
- Localized label/href, linkType, active state, sortOrder, openInNewTab.

### Adapter/DTO

Không được reduce mỗi node thành `{ label, href }` ở bước bootstrap. Site DTO cần bảo tồn ít nhất:

- `id`, `label`, `href`, `children`.
- `sortOrder`, group/position context.
- `linkType`, `openInNewTab`, active/visibility semantics cần cho rendering.
- locale-resolved values.

Không expose nội bộ Mongo fields không cần thiết.

### UI behavior

- Desktop header: hỗ trợ nested dropdown/mega-menu theo depth và cấu trúc menu đã cấu hình.
- Mobile sheet/drawer: hỗ trợ nested navigation rõ ràng, back/expand/collapse và accessible keyboard/focus behavior.
- Footer: render đúng group và children, không flatten làm mất nhóm.
- Bottom nav: tiếp tục dùng `navigation.bottomQuick` đã được nối; không thay bằng cấu hình tĩnh. Có fallback rõ ràng khi thiếu hoặc không đủ quick links.
- Empty/disabled group, inactive item, orphan parent, circular parent, external URL và locale fallback có behavior xác định.
- Sanitize URL và chỉ cho phép protocol an toàn.

### Kiểm thử

- Tree ordering.
- Nested levels.
- Active/inactive group và item.
- Orphan/cycle handling.
- Locale fallback.
- URL sanitization.
- Header/footer/quick position mapping.
- Rendering desktop/mobile/bottom navigation.

## 8. Storefront data loaders và catalog

Không giới hạn toàn bộ storefront trong 50 records đầu tiên.

### Product listing

- Repository query hỗ trợ page/cursor, limit có cap, category, text search, availability, featured và sort keys đã được xác minh.
- Count/facets chỉ chạy khi cần; tối ưu index theo query patterns.
- Pagination phải nhất quán khi dữ liệu cập nhật.
- Không lấy 50 products rồi filter/sort/paginate trong memory nếu collection lớn.

### Product detail

- Truy vấn trực tiếp theo slug/index và locale/status.
- Không tải page đầu rồi tìm slug trong memory.
- Có canonical/404 behavior, variants, images, category breadcrumbs và SEO mapping.

### Categories/content

- Phân trang server-side cho categories/posts/pages nếu số lượng có thể vượt giới hạn.
- Publication/active/locale semantics trùng với Admin contracts.
- Tránh query lấy toàn bộ content vào memory.

### Search

- Có request schema, min/max query length, allowlisted filters/sorts, result limits và timeout.
- Tránh dynamic regex không escape hoặc truy vấn dễ gây full collection scan.
- Nếu dùng Mongo text/search indexes, document yêu cầu index và fallback behavior.

### Sitemap/SEO

- Sitemap phải lấy đủ products/posts/pages/URLs, dùng pagination/cursor hoặc partition hợp lệ.
- Không cắt cứng ở 50 entries.
- Tuân thủ published/active/canonical/redirect rules.
- Có sitemap index nếu vượt giới hạn phù hợp.
- Cache/revalidate có version/tag phù hợp; không trả URL draft/private.

## 9. Cart, checkout, order và inventory — critical

Không được giữ synthetic success trong live/production path.

### Hiện trạng cần kiểm tra

Audit trước phát hiện cart provider có localStorage state, hard-coded coupon/shipping values và `createPublicOrder()` có nhánh fixture có thể trả orderCode giả trong live mode. Xác minh lại trước khi sửa.

### Target behavior

1. Cart local state chỉ là trải nghiệm client; server phải đọc lại product/variant, price, stock/availability và business rules hiện tại.
2. Coupon, shipping fee, discount, tax (nếu có) phải lấy từ cấu hình/dữ liệu đã được quản trị; không tin giá trị client.
3. Có endpoint preview/validate checkout để trả calculation từ server.
4. Khi submit, server tính lại và ghi order vào collection dùng chung theo canonical contract.
5. Site không tự ý đổi pricing/inventory master data; stock reservation/deduction phải dùng operation/atomic update/transaction phù hợp.
6. Có idempotency key để double-click/retry không tạo duplicate orders.
7. Có trạng thái pending/payment/confirmed/cancelled rõ ràng; không báo paid nếu payment gateway chưa xác nhận.
8. Admin phải đọc/hiển thị order do Site tạo.
9. Nếu transaction/atomic stock guarantee chưa đạt, giữ checkout production ở trạng thái disabled hoặc inquiry-only; tuyệt đối không trả success giả.
10. Không lưu card data nhạy cảm; chỉ lưu payment reference/provider metadata cần thiết.

Các API path cụ thể là đề xuất cho agent, không coi là API đã tồn tại. Agent phải chốt với Admin data contract trước khi implement. Có thể dùng naming convention hiện có.

## 10. Authentication/account

- Audit session implementation thật; không xem local state/toast/redirect stub là authentication hoàn chỉnh.
- Không mở profile/order history APIs nếu chưa có trusted identity/session và ownership checks.
- Không giả lập sign-in thành công.
- Nếu OAuth/session chưa hoàn chỉnh, giữ UI gated với trạng thái rõ ràng; không để authReady mặc định tạo cảm giác user đã đăng nhập.
- Không tự phát minh auth protocol riêng nếu chưa đối chiếu shared platform/auth decisions.
- Session cookie phải HttpOnly, Secure ở production, SameSite phù hợp; server kiểm tra session trên mọi private request.
- Account/order routes không được cho phép truy cập dữ liệu khách khác bằng cách đoán order id.

## 11. Security / resilience / performance

- MongoDB URI chỉ server-side.
- Least-privilege DB user nếu hạ tầng hỗ trợ; phân biệt credentials dev/test/prod.
- Không bật debug database logs ở production có thể lộ document data.
- Rate limit public writes, search, contact and lookup endpoints.
- Validate ObjectId/slug; không query tùy ý từ client-supplied object.
- Apply safe projections and output encoding.
- Timeouts, bounded pagination, request cancellation where supported.
- Graceful error states; database outage không fallback sang fixture ở production.
- Cache public content có invalidation strategy; không cache personal data.

## 12. Quality gates / CI

Tạo hoặc hoàn thiện GitHub Actions workflow vì snapshot chưa có CI workflow.

Scripts tối thiểu:

- `lint`
- `typecheck`
- `test` (unit + integration subset)
- `build`

Yêu cầu:

- Commit lockfile; dùng package manager version pin rõ ràng.
- Không dùng `eslint.ignoreDuringBuilds: true` để che lint failures; nếu cần migration tạm thời phải tạo ticket và bật lint CI độc lập.
- Kiểm tra dependency compatibility: snapshot có Next 15 và eslint-config-next 16; xác minh compatibility và đồng bộ major phù hợp, không tự nâng cấp toàn bộ stack không có test.
- Tests repository với Mongo test DB/memory server phù hợp; contract tests; API tests; menu tests; checkout/idempotency tests.
- Build/test phải chạy từ clean checkout.
- Không dùng production MongoDB/credentials trong CI.

## 13. Docs cần cập nhật

Cập nhật docs theo code mới:

- `docs/ARCHITECTURE.md` hoặc file tương đương: direct Mongo, layer boundaries, independence.
- `docs/DATA_ACCESS.md`: env vars, database/collection access, ownership, local models, shared contracts.
- `docs/API_INTEGRATION.md`: chỉ rõ nguồn Mongo direct cho nội dung/catalog; API Admin chỉ là optional integration nếu còn dùng.
- `docs/BASELINE_AND_GAP_REPORT.md`: xóa stale findings, đánh dấu fixed/remaining và commit SHA.
- `docs/CHECKOUT_FLOW.md`: server pricing, inventory, order persistence, idempotency, payment state.
- `docs/LOCAL_DEVELOPMENT.md`: setup env mẫu không chứa secret, seed/fixtures, test commands.

Không ghi thông tin connection string thật vào tài liệu.

## 14. Phases triển khai

### Phase 0 — Audit & reconcile

- Xác minh latest SHA và hiện trạng code.
- Đối chiếu Admin collection models và Platform contracts.
- Inventory các Mongo modes, API routes, loaders, fixtures, dependencies và stale docs.
- Không sửa code trước khi xác định production path đang chọn datasource nào.

### Phase 1 — Stabilize direct Mongo foundation

- Chuẩn hóa connection lifecycle, environment mode, model registry và server-only boundary.
- Xác định production source duy nhất là Mongo direct; fixtures chỉ dành cho tests/dev explicit.
- Gỡ fallback không an toàn; không xóa optional integration nếu có consumer khác.

### Phase 2 — Build local model/repository layer

- Models tối thiểu cho menu/config/catalog/content theo contracts đã xác minh.
- Repository methods và indexes/query plans.
- Shared contract parity tests.

### Phase 3 — Complete navigation and storefront loaders

- Giữ menu tree/group metadata.
- Header/footer/mobile/bottom nav render theo config Admin.
- Hoàn thiện products/categories/content/search/detail/sitemap pagination.

### Phase 4 — Commerce correctness

- Chốt shared order/inventory contracts với Admin/Platform.
- Preview, revalidation, idempotent create order và admin visibility.
- Không bật live checkout trước integration tests.

### Phase 5 — Authentication and account

- Chỉ triển khai sau khi session/identity contract đã rõ.
- Private order/profile access có ownership enforcement.

### Phase 6 — Quality/CI/docs/release

- Thêm CI, scripts, tests, dependency compatibility.
- Chạy production build (không deploy), update docs và close stale issues.

## 15. Acceptance criteria

- [ ] TM-Site khởi động và vận hành độc lập, không cần TM-Admin API online.
- [ ] Mongo connection độc lập, server-only, pooled/cached đúng runtime, không tạo connection theo từng request.
- [ ] Site local Mongoose models tương thích `tm-platform` data contracts.
- [ ] Không có import runtime model/repository từ `tm-admin`.
- [ ] Production không fallback sang fixtures hoặc synthetic data.
- [ ] Menu header/footer/quick đọc trực tiếp từ database, giữ nested children, group/order/active/location/link metadata.
- [ ] Mobile bottom nav vẫn dùng `bottomQuick` từ menu Admin với fallback có kiểm soát.
- [ ] Product detail query theo slug; listing/search/filter/sitemap không bị giới hạn ở 50 records đầu.
- [ ] Cart total/coupon/shipping được server xác minh; client không thể tự quyết giá.
- [ ] Checkout không trả synthetic success; order hợp lệ được lưu theo contract và nhìn thấy từ Admin.
- [ ] Idempotency/concurrency/privacy tests pass; production checkout disabled nếu invariants chưa bảo đảm.
- [ ] Auth/account không giả lập session; private data có authorization.
- [ ] CI chạy lint/typecheck/test/build từ clean checkout.
- [ ] Docs khớp implementation hiện tại.

## 16. Giới hạn quyền của agent

Không được tự ý:

- Xóa direct Mongo path — đây là kiến trúc mong muốn.
- Thay collection names/fields hoặc chạy migration production.
- Cấp quyền ghi rộng cho Site chỉ vì Site đã có Mongo URI.
- Sửa giá/tồn kho master hoặc trạng thái order tùy ý từ client input.
- Bật checkout production khi chưa có transaction/atomicity/idempotency và Admin integration tests.
- Bỏ qua RBAC/auth hoặc public privacy safeguards.
- Merge vào `main`, deploy hoặc thay đổi secrets nếu chưa được yêu cầu.

## 17. Báo cáo cuối cùng

Agent phải cung cấp commit SHA, datasource thực tế theo environment, connection lifecycle design, collection/model mapping, menu flow, loaders/query pagination, checkout status, auth status, CI/test commands và outputs, docs updated, risks và owner decisions còn thiếu.
