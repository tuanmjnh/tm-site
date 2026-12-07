# TM-Site — Full E-Commerce Storefront Feature & Multi-Device QA Specification

> **Date:** 2026-12-07
> **Product Vision:** Professional full-featured e-commerce storefront (`Next.js 15 App Router · React 19 · Tailwind CSS v4 · shadcn/ui`) backed by `TM-Admin` MongoDB & `@tuanmjnh/*` shared contracts.
> **Mandatory Delivery Rule:** Every UI screen and interactive flow must be verified **simultaneously across Mobile (`375×812`), Tablet (`768×1024` / `820×1180`), and Desktop (`1440×900`)** in both Light and Dark themes.

---

## 1. Complete Feature Blueprint & Current `tm-site` Gap Alignment

Before writing new features, clean up the URL-encoded duplicate folders currently on disk (`app/%28account%29`, `app/%28commerce%29`, `app/%28public%29`) by consolidating active code into canonical Next.js route groups: `app/(public)`, `app/(commerce)`, and `app/(account)`.

| # | Feature Area | Required Production Behavior | Current `tm-site` Status | Key Files / `TM-Admin` Source |
|---|---|---|---|---|
| 1 | **E-Commerce Storefront, Cart & Checkout** | Catalog listing, category landings, facets/sort, PDP gallery, variant/attribute matrix, persistent cart drawer (`/cart`), promotions/vouchers, COD & VietQR bank transfer (`/checkout`), and guest tracking (`/orders/lookup`). | UI prototypes exist (`cart-provider.tsx`, `checkout-page-client.tsx`, `%28commerce%29`), `(commerce)/cart` currently gated (`D5`). Must switch order submission from Firestore/local to `TM-Admin` authoritative checkout. | `components/storefront/*`, `components/commerce/*`, `TM-Admin` `POST /api/v1/service/checkout/{preview,orders}` & live `GET /api/v1/public/orders/lookup` |
| 2 | **Multi-Format Articles (`Bài viết nhiều định dạng`)** | Render `standard`, `gallery`, `video`, `audio`, `quote`, `link`, `dynamic` / `guide` posts cleanly with sanitized HTML, lightbox/carousel gallery, media embeds, pull-quotes, external link cards, and article TOC. | `multi-format-article-view.tsx` + `content-card.tsx` exist, but embed hardcoded `GUIDE_STEPS_VI` and omit `audio` / `link` / `dynamic` formats supported by `TM-Admin`. | `TM-Admin` `GET /api/v1/public/posts`, `components/content/multi-format-article-view.tsx`, `lib/api/adapters.ts` |
| 3 | **Company Introduction (`Giới thiệu công ty`)** | Live brand story, mission, store address, hotline, email, hours, trust highlights, and static CMS `about` page content sourced from `TM-Admin`. | `app/(public)/about/page.tsx` + `BrandStorySection` exist; ensure all copy/metrics read from `bootstrap.company` and `GET /api/v1/public/pages?slug=about` (zero hardcoded mock company info in live mode). | `TM-Admin` `GET /api/v1/public/bootstrap` + `/pages?slug=about`, `components/sections/brand-story-section.tsx` |
| 4 | **Google Sign-In + Central Admin Governance** | One-tap / PKCE Google Sign-In on `/account` & `/checkout`, synced 1:1 to `TM-Admin` `Account` (`role: 'customer'`) + `Customer` CRM; Admin can suspend (`active=false`), set `vip`/`wholesale` segment, manage `loyaltyPoints`, and view orders/quotations. | Draft `firebase-provider.tsx` + `account-dashboard-client.tsx` exist but isolate data in Firestore (`firebase` not in `package.json`). Migrate to [`GOOGLE_AUTH_AND_ADMIN_GOVERNANCE.md`](./GOOGLE_AUTH_AND_ADMIN_GOVERNANCE.md) + `@tuanmjnh/tm-auth`. | [`GOOGLE_AUTH_AND_ADMIN_GOVERNANCE.md`](./GOOGLE_AUTH_AND_ADMIN_GOVERNANCE.md), live `GET /api/v1/portal/my-{orders,quotations}` |
| 5 | **SEO & Image Optimization (`Tối ưu SEO & Ảnh`)** | `next/image` + `TM_ADMIN_MEDIA_HOSTS` allowlist, reserved aspect ratios (`CLS <= 0.1`), `priority` strictly on hero/LCP, SSR metadata, `canonical`, `hreflang` (`vi`/`en`), JSON-LD (`Organization`, `WebSite`, `Product`, `Article`, `BreadcrumbList`), dynamic `sitemap.xml`, `robots.txt`, and 301/302 redirects. | `ResponsiveImage`, `JsonLd`, `lib/seo/metadata.ts`, `robots.ts`, `sitemap.ts`, and `/api/v1/public/redirects` exist; audit `components/` for any raw `<img>` tags without `ResponsiveImage`/`next/image`. | `components/site/responsive-image.tsx`, `components/site/json-ld.tsx`, `lib/seo/metadata.ts`, `next.config.ts` |
| 6 | **Full Search (`Tìm kiếm đầy đủ`)** | Instant keyboard `SearchOverlay` (`Ctrl/Cmd+K`) + full `/search` page searching products (name, SKU, barcode), categories, and multi-format articles using Vietnamese accent-insensitive matching (`removeVietnameseAccents`), debounced client queries, and `AbortController`. | `SearchOverlay`, `/search`, `/api/v1/public/search`, and `universalSearch` in `server/loaders/storefront.ts` are wired. Ensure `/search` carries `robots: { index: false, follow: true }` and preserves URL filter state cleanly. | `components/site/search-overlay.tsx`, `app/(public)/search/page.tsx`, `server/loaders/storefront.ts` |
| 7 | **QR Code Scanner & Sharing (`Quét mã QR`)** | `/scan` supports live camera scanning, uploaded QR image decoding (`jsqr`), and manual SKU/voucher lookup, plus `ProductQrDialog` shareable product QR cards. | `qr-scanner-client.tsx` + `product-qr-dialog.tsx` exist in `components/qr/`, currently containing hardcoded `SAMPLE_QR_ITEMS` / `VALID_PROMO_CODE`; move page to `app/(public)/scan/page.tsx` and query live catalog/promo validation in live mode. | `components/qr/qr-scanner-client.tsx`, `components/qr/product-qr-dialog.tsx`, `app/(public)/scan/page.tsx` |
| 8 | **Admin-Driven Header, Footer & Bottom Menus** | Desktop/Mobile Header (`location: 'header'`), Footer (`location: 'footer'`), and **Mobile Bottom Nav (`location: 'quick'`)** all pull dynamically from `TM-Admin` `MenusView` via `bootstrap.menus` and auto-revalidate on Admin changes. | `SiteHeader` and `SiteFooter` use `bootstrap.menus`, **but** `MobileBottomNav` (`mobile-bottom-nav.tsx`) currently hardcodes 4 routes, while `adaptNavigationFromBootstrap` sends `quickTree` only to a footer column. See Section 2 below to fix this cleanly. | `TM-Admin` `MenusView` -> `bootstrap.menus`, `lib/api/adapters.ts`, `components/layout/mobile-bottom-nav.tsx` |
| 9 | **Bilingual i18n (`vi` & `en`)** | Complete Vietnamese & English UI dictionaries, `TM-Admin` localized fields (`resolveLocalized`), locale switcher persisting preference without SSR hydration mismatch, and locale-aware currency/date formatting (`@tuanmjnh/tm-core`). | `LocaleProvider`, `lib/i18n/dictionaries.ts`, `lib/i18n/formatters.ts`, `server-locale.ts` exist; sweep components for any remaining hardcoded bilingual mock arrays (`GUIDE_STEPS_VI`, `SAMPLE_QR_ITEMS`, `announcement` strings). | `components/i18n/locale-provider.tsx`, `lib/i18n/*`, `@tuanmjnh/tm-core` |
| 10 | **Appearance Customizer Slideover** | Slideover sheet (`AppearanceCustomizerSheet`) letting customers customize Theme (`Light / Dark / System`), Accent Palette, Surface (`Glass / Solid`), Corner Radius, Density, UI Language, and PWA install; zero theme flash on SSR reload. | `appearance-customizer-sheet.tsx` + `appearance-provider.tsx` are implemented. Use `useSyncExternalStore` / pre-hydration class script cleanly, and sync preferences to `TM-Admin` `/api/v1/portal/profile` when signed in instead of Firestore. | `components/site/appearance-customizer-sheet.tsx`, `components/site/appearance-provider.tsx` |
| 11 | **Progressive Web App (PWA)** | Installable web manifest (`app/manifest.ts`) populated from `TM-Admin` branding, offline shell fallback (`public/sw.js`), one-click Install button + iOS A2HS modal, online/offline toast banner, and optional Web Push (`GET /api/v1/public/push-config`). | `app/manifest.ts`, `public/sw.js`, `components/pwa/pwa-controls.tsx`, `use-pwa-install.ts` exist. **Critical security rule:** `sw.js` must NEVER cache `/api/v1/auth/*`, `/api/v1/portal/*`, `/account*`, `/cart`, or `/checkout`. | `app/manifest.ts`, `public/sw.js`, `components/pwa/*`, `TM-Admin` `/api/v1/public/push-config` |

---

## 2. Header, Footer & Mobile Bottom Menu Integration (`TM-Admin -> TM-Site`)

`TM-Admin` (`server/models/MenuItem.ts` + `@tuanmjnh/tm-admin-contracts/public/v1`) already categorizes menu items into **three exact locations**:

- `'header'` — Top bar primary links (`SiteHeader` on Desktop, `MobileNavSheet` drawer on Mobile/Tablet)
- `'footer'` — Footer navigation columns (`SiteFooter`)
- `'quick'` — Mobile Bottom Navigation (`MobileBottomNav`, visible `< md`) + optional quick-access footer links

### Required Implementation Updates in `TM-Site`
1. **Extend `PublicNavigationDTO` (`lib/api/schemas.ts`)** to expose:
   - `primary: NavLinkDTO[]` (mapped from `buildPublicMenuTree(raw.menus.header)`)
   - `bottomQuick: NavLinkDTO[]` (mapped from `buildPublicMenuTree(raw.menus.quick)`, capped at **4 link slots** so slot #5 remains the interactive Cart Drawer badge button — total 5 equal columns in `MobileBottomNav`)
   - `footerColumns: { title: string; links: NavLinkDTO[] }[]` (mapped from `raw.categories` + `buildPublicMenuTree(raw.menus.footer)`)
2. **Icon Mapping for `bottomQuick` Links:**
   - Resolve `lucide-react` icons deterministically from safe `href` prefix matching (`/ -> Home`, `/products|/categories -> Store`, `/articles|/content -> BookOpen`, `/scan -> QrCode`, `/account -> User`, `/contact -> Phone`, external/other -> Compass`) so `TM-Admin` does not require custom icon string injection.
3. **Cache Invalidation:**
   - When an Admin creates, reorders, toggles `active`, or deletes a menu item in `TM-Admin` `MenusView`, `TM-Admin` calls `POST /api/v1/revalidate` (`TM_ADMIN_REVALIDATE_SECRET`) to invalidate `CACHE_TAGS.bootstrap`, updating `header`, `footer`, and `bottomQuick` immediately without redeploying `TM-Site`.

---

## 3. Multi-Format Articles & Media Contract Alignment

Align `TM-Site` (`lib/api/adapters.ts`, `lib/api/schemas.ts`, `components/content/multi-format-article-view.tsx`) with `TM-Admin`'s full `postFormatSchema`:

- Supported formats in `TM-Admin`: `standard`, `gallery`, `video`, `audio`, `quote`, `link`, `dynamic`
- **Rendering rules:**
  - `standard`: Editorial reading view with sanitized HTML (`sanitizeRichHtml`), hero `ResponsiveImage`, auto-generated heading TOC.
  - `gallery`: Touch-swipeable lightbox image gallery sourced from `post.gallery` (`ResponsiveImage` + `next/image`).
  - `video` / `audio`: Safe responsive media player rendering validated `https://` URLs from `post.media` (`allowlist` embed hosts only — never arbitrary `<iframe>` HTML strings).
  - `quote`: Styled editorial pull-quote card rendering `post.quote.text` + `post.quote.author` + body commentary.
  - `link`: Curated external/internal resource card validating `sanitizePublicHref(post.linkUrl)`.
  - `dynamic` / `guide`: Interactive section registry (`SectionRegistry`) + checklist blocks driven strictly by `TM-Admin` payload (no hardcoded static fallback arrays like `GUIDE_STEPS_VI` in live mode).

---

## 4. Parallel Mobile, Tablet & Desktop QA Matrix (`Mandatory Gate`)

AI agents building or modifying `TM-Site` UI **must verify layouts simultaneously** across all three breakpoints in both **Light** and **Dark** themes (plus `vi` and `en` locales) using Playwright or headless Chromium before reporting completion:

| Viewport Tier | Resolution | Mandatory Checks |
|---|---|---|
| **Mobile** | `375 × 812` | Zero horizontal overflow (`scrollWidth <= innerWidth`); `MobileBottomNav` (`h-14`) active cleanly from `TM-Admin` `quick` menu; main content has bottom safe padding (`pb-20`) so footer links, product sticky buy bar, and checkout submit buttons are never hidden behind bottom nav; touch targets `>= 44×44px`; filters open in accessible `Sheet`/drawer. |
| **Tablet** | `768 × 1024` & `820 × 1180` | Zero horizontal overflow; responsive Bento grids switch cleanly (`2 cols` products, readable `2-col` footer); header actions & `AppearanceCustomizerSheet` fit without wrapping onto awkward double rows; touch gallery swipe and modal drawers fit inside `100dvh`. |
| **Desktop** | `1440 × 900` | Sticky glass header (`max 5` top nav items from `TM-Admin` `header`, search trigger, QR link, theme/appearance sheet, cart drawer, account menu); `MobileBottomNav` hidden (`md:hidden`); multi-column category/article grids; keyboard navigation (`Tab`, `Esc`, `Ctrl/Cmd+K`) works across every interactive overlay. |

### Automated Regression Requirements
- **Zero Hydration Errors:** `console.error` / uncaught `pageerror` count `=== 0` on SSR reload across `/`, `/products`, `/products/[slug]`, `/articles`, `/about`, `/scan`, `/search`, `/contact`, `/cart`, `/account` in `375×812`, `820×1180`, and `1440×900`.
- **Zero Auth/Cache Leaks:** Service Worker cache (`public/sw.js`) and CDN/Next caches never store `/api/v1/auth/*` or `/api/v1/portal/*`.
