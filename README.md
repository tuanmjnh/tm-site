# TM-Site

**TM-Site** là ứng dụng storefront thương mại điện tử, tạp chí đa định dạng và BFF (Backend-for-Frontend) xây dựng trên **Next.js 15 App Router**, kết nối dữ liệu thực từ hệ thống **TM-Admin** thông qua **MongoDB (`@tuanmjnh/tm-mongo`)** hoặc **TM-Admin Public API v1 (`@tuanmjnh/tm-admin-contracts`)**.

---

## Tính năng chính

- **Kết nối dữ liệu thật từ TM-Admin (3 chế độ tự động):**
  - `mongo`: Kết nối trực tiếp tới MongoDB của TM-Admin bằng **`@tuanmjnh/tm-mongo`** + `mongoose` (connection pooling fail-fast, tự động lọc bỏ trường nhạy cảm và chuẩn hóa đầu ra qua Zod v4 contracts).
  - `live`: Kết nối qua HTTP tới TM-Admin Public API v1 bằng `@tuanmjnh/tm-admin-contracts/public/v1`.
  - `fixture`: Dữ liệu mẫu chuẩn hợp đồng dành cho phát triển nội bộ khi chưa cấu hình `MONGODB_URI` hoặc `TM_ADMIN_API_URL`.
- **Thương mại điện tử đầy đủ:** Danh mục sản phẩm, bộ lọc đa chiều, chi tiết biến thể SKU, giỏ hàng slide-over & trang giỏ hàng, thanh toán, và **tra cứu đơn hàng không cần đăng nhập** (`/orders/lookup`).
- **Tạp chí / Bài viết đa định dạng:** Hỗ trợ đủ 7 định dạng chuẩn TM-Admin (`standard`, `gallery`, `video`, `audio`, `dynamic`/`guide`, `quote`, `link`).
- **Tìm kiếm toàn cục & Quét mã QR:** Tìm kiếm tức thì (hỗ trợ tiếng Việt không dấu từ `@tuanmjnh/tm-core`) và quét QR sản phẩm bằng camera hoặc ảnh tải lên (`/scan`).
- **Đa ngôn ngữ (i18n VI / EN) & Tùy biến giao diện:** Chuyển đổi ngôn ngữ Việt/Anh đồng bộ SSR/Client, bảng slide-over tùy biến bảng màu, độ bo góc, mật độ giao diện và chế độ Sáng/Tối.
- **Tối ưu SEO, Ảnh & PWA:** Metadata động, OpenGraph, `sitemap.xml`, `robots.txt`, tối ưu ảnh AVIF/WebP với `next/image`, Web App Manifest (`app/manifest.ts`) và Service Worker (`public/sw.js`) hỗ trợ cài đặt PWA & duyệt ngoại tuyến an toàn.
- **Tối ưu đa thiết bị & Chuyển động mượt mà:** Responsive tối ưu song song cho Mobile (kèm thanh điều hướng nhanh đáy màn hình đồng bộ từ menu `quick` của TM-Admin), Tablet và Desktop cùng hệ thống animation từ `motion/react`.

---

## Kiến trúc công nghệ & Shared Packages

| Thành phần | Công nghệ / Gói sử dụng |
|---|---|
| Framework | Next.js 15 (App Router), React 19, TypeScript |
| Styling & Motion | Tailwind CSS v4, Radix UI, `lucide-react`, `motion/react` |
| Shared Platform Packages | `@tuanmjnh/tm-mongo@0.1.1`, `@tuanmjnh/tm-admin-contracts@0.2.0`, `@tuanmjnh/tm-core@0.6.0` |
| Database Driver | `mongoose` (được inject vào `createMongoConnectionManager` của `@tuanmjnh/tm-mongo`) |
| Validation & Sanitization | `zod` v4, `assertNoPrivatePublicFields`, `sanitizePublicHref`, `redactSecrets` |
| QR Code | `qrcode`, `jsqr` |

---

## Cấu hình biến môi trường (`.env.local`)

Sao chép `.env.example` thành `.env.local` và điền thông tin kết nối thật của hệ thống TM-Admin (toàn bộ biến nhạy cảm **chỉ chạy trên server**, tuyệt đối không thêm tiền tố `NEXT_PUBLIC_`):

```bash
cp .env.example .env.local
```

### 1. Kết nối trực tiếp MongoDB của TM-Admin (`@tuanmjnh/tm-mongo`) — Khuyên dùng

```env
APP_URL="http://localhost:3000"

# Để trống để tự động ưu tiên mongo -> live -> fixture, hoặc đặt rõ "mongo"
TM_SITE_DATA_SOURCE="mongo"

# Chuỗi kết nối MongoDB của hệ thống TM-Admin (Server-only)
MONGODB_URI="mongodb+srv://<user>:<password>@<cluster>.mongodb.net/tm-admin?retryWrites=true&w=majority"
MONGODB_DB_NAME="tm-admin"
MONGODB_AUTH_SOURCE="admin"
MONGODB_MAX_POOL_SIZE="3"
MONGODB_SERVER_SELECTION_TIMEOUT_MS="5000"
TM_ADMIN_TENANT_CODE="tm-site"

# Danh sách domain ảnh công khai của TM-Admin (phân tách bằng dấu phẩy)
TM_ADMIN_MEDIA_HOSTS=""
TM_SITE_DEFAULT_LOCALE="vi"
```

### 2. Hoặc kết nối qua TM-Admin Public API v1 (HTTP)

```env
TM_SITE_DATA_SOURCE="live"
TM_ADMIN_API_URL="https://admin.example.com"
TM_ADMIN_API_TOKEN=""
TM_ADMIN_REVALIDATE_SECRET=""
```

### 3. Kiểm tra trạng thái kết nối

Sau khi khởi động server, mở endpoint kiểm tra sức khỏe hệ thống:

```text
GET /api/v1/health
```

Phản hồi sẽ trả về `dataSourceMode` hiện tại (`"mongo"`, `"live"`, hoặc `"fixture"`) cùng trạng thái ping cơ sở dữ liệu (không bao giờ lộ chuỗi kết nối hay mật khẩu).

---

## Bảo mật dữ liệu công khai (MongoDB -> Storefront)

Khi chạy ở chế độ `mongo`:

1. Mọi mã kết nối DB (`server/db/mongo.ts`, `server/db/tm-admin-repository.ts`) đều được bảo vệ bởi `import 'server-only'`.
2. Mọi truy vấn chỉ đọc bản ghi đã xuất bản/đang hoạt động và áp dụng projection loại bỏ trường nội bộ (`costPrice`, `lastImportPrice`, `passwordHash`, `refreshTokens`, `internalNotes`, `apiKey`, `secretKey`, ...).
3. Toàn bộ dữ liệu trả về đều đi qua `parsePublicContract` và `assertNoPrivatePublicFields` của `@tuanmjnh/tm-admin-contracts/public/v1`.
4. Tra cứu đơn hàng (`/api/v1/public/orders/lookup`) yêu cầu khớp đồng thời **mã đơn hàng + số điện thoại đặt hàng** và luôn trả header `Cache-Control: no-store`.

---

## Lệnh phát triển & Kiểm thử

```bash
# Cài đặt phụ thuộc
npm install

# Chạy môi trường phát triển (cổng 3000)
npm run dev

# Kiểm tra lint
npm run lint

# Build production
npm run build

# Chạy bản production
npm run start
```

---

## Cấu trúc thư mục chính

```text
app/
├── (public)/          # Trang chủ, sản phẩm, danh mục, bài viết, giới thiệu, liên hệ, QR, tra cứu đơn
├── (commerce)/        # Giỏ hàng & Thanh toán
├── (account)/         # Trang tài khoản khách hàng
├── api/v1/            # Health check, tìm kiếm toàn cục, liên hệ, tra cứu đơn hàng, revalidation
├── layout.tsx         # Root layout, metadata SEO & providers
└── manifest.ts        # PWA Web App Manifest
components/            # UI components (layout, products, commerce, content, qr, pwa, site, motion)
lib/
├── api/               # Adapters, client HTTP, DTO schemas, contract fixtures
├── config/            # Server env parser & data source mode resolver
└── i18n/              # Từ điển VI / EN & server locale helper
server/
├── db/
│   ├── mongo.ts                # Connection pool qua @tuanmjnh/tm-mongo + mongoose
│   └── tm-admin-repository.ts  # Truy vấn & ánh xạ collection TM-Admin -> public/v1 contracts
└── loaders/
    └── storefront.ts           # Unified data loaders (mongo / live / fixture)
docs/                  # Tài liệu kiến trúc, tích hợp API, xác thực Google & QA
```

---

## Tài liệu liên quan

- [`docs/TM-SITE-BUILD-SPEC.md`](./docs/TM-SITE-BUILD-SPEC.md) — Đặc tả kiến trúc tổng thể TM-Site
- [`docs/API_INTEGRATION.md`](./docs/API_INTEGRATION.md) — Tích hợp hợp đồng công khai với TM-Admin
- [`docs/SHARED_PACKAGES_GUIDE.md`](./docs/SHARED_PACKAGES_GUIDE.md) — Hướng dẫn sử dụng hệ gói `@tuanmjnh/*`
- [`docs/GOOGLE_AUTH_AND_ADMIN_GOVERNANCE.md`](./docs/GOOGLE_AUTH_AND_ADMIN_GOVERNANCE.md) — Luồng xác thực Google & quản trị tài khoản khách hàng
- [`docs/STOREFRONT_FEATURES_AND_QA.md`](./docs/STOREFRONT_FEATURES_AND_QA.md) — Danh mục kiểm thử tính năng Storefront & Responsive
