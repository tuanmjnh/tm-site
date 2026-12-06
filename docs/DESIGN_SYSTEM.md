# TM-Site — Design System & Component Guide

> **Visual Direction:** Linear Flat Glassmorphism + Bento UI
> **Themes:** Light / Dark / System (`next-themes` + Tailwind CSS v4 `@custom-variant dark`)

---

## 1. Semantic Token Architecture

All components consume CSS variables defined in `app/globals.css` rather than hardcoded colors:

| Token Group | CSS Variables | Purpose |
|---|---|---|
| Background | `--bg-page`, `--bg-elevated`, `--bg-subtle` | Canvas layers (60% neutral budget) |
| Surface | `--surface-card`, `--surface-glass`, `--surface-popover`, `--surface-modal` | Structural surfaces & restrained glass accents |
| Text | `--text-primary`, `--text-secondary`, `--text-muted`, `--text-inverse` | Contrast-verified typography (WCAG AA) |
| Border | `--border-hairline`, `--border-strong`, `--border-focus` | Crisp 1px flat boundaries |
| Accent | `--accent-primary`, `--accent-hover`, `--accent-selected`, `--accent-foreground` | Disciplined 10% action accent |
| Status | `--status-success`, `--status-warning`, `--status-danger`, `--status-info` | Paired with explicit text labels/icons |
| Product | `--product-price`, `--product-old-price`, `--product-promo`, `--product-available` | Storefront pricing & stock legibility |
| Overlay | `--overlay-scrim`, `--overlay-glass`, `--overlay-floating` | Modals, sheets, sticky nav, search overlay |
| Focus | `--focus-ring` | Visible keyboard focus outline |

---

## 2. Typography

- **Primary Sans (Display & Body):** `Plus Jakarta Sans` (`subsets: ['latin', 'vietnamese']`) — full Vietnamese diacritic fidelity, crisp geometric proportions.
- **Monospace / Tabular Data:** `JetBrains Mono` — used strictly for SKUs, product codes, structured specs, and tabular figures (`tabular-nums`).
- **Headline Containment:** `text-wrap: balance` on display and page headings to eliminate orphan words.

---

## 3. Three-Layer Component Architecture

1. **Layer 1 — `components/ui/*` (shadcn/ui primitives):** Source-owned Radix UI primitives (`Button`, `Input`, `Textarea`, `Label`, `Card`, `Separator`, `Skeleton`, `Dialog`, `Sheet`, `DropdownMenu`, `Tabs`, `Accordion`, `Select`, `Checkbox`, `Tooltip`, `Sonner`).
2. **Layer 2 — `components/site/*` (Reusable site composites):** `SiteContainer`, `SectionContainer`, `PageHeading`, `SectionHeading`, `GlassPanel`, `BentoPanel`, `ThemeProvider`, `ThemeToggle`, `Breadcrumbs`, `EmptyState`, `ErrorState`, `LoadingState`, `ResponsiveImage`, `PriceDisplay`, `AvailabilityBadge`, `SearchOverlay`, `JsonLd`.
3. **Layer 3 — Domain & Section components:**
   - `components/layout/*`: `SiteShell`, `AnnouncementBar`, `SiteHeader`, `SiteFooter`, `MobileNavSheet`
   - `components/storefront/*`: `ProductCard`, `ProductGrid`, `ProductGallery`, `ProductVariantSelector`, `ProductAttributeList`, `ProductFilterPanel`, `ProductSortSelect`, `ProductPagination`, `CategoryCard`, `SearchBar`, `GatedCommerceNotice`
   - `components/content/*`: `ContentCard`, `ArticleHeader`, `RichContentRenderer`, `SectionRegistry`
   - `components/sections/*`: `HeroSection`, `CategoryBentoSection`, `FeaturedProductsSection`, `BrandStorySection`, `EditorialContentSection`, `ContactForm`

---

## 4. Visual Discipline Rules

- **Flat before dimensional:** Hairline borders and clean surfaces; glassmorphism reserved for sticky header, search overlay, and sheet/dialog surfaces.
- **Zero-pill metadata:** Categories, SKUs, dates, and tags render as unboxed inline typography separated by `·` or `/`, never pill capsules.
- **No cards-within-cards:** Single elevation level per view; separate internal sections using whitespace and hairline dividers.
- **Reduced motion:** All transitions settle within `<= 200ms` on compositor-only properties (`transform`, `opacity`) and honor `prefers-reduced-motion`.
