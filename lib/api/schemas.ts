import { z } from 'zod';

/**
 * Strict URL validator: permits only relative paths ("/...") or http(s) URLs.
 * Blocks javascript:, data:, vbscript:, and malformed URLs.
 */
export const SafeUrlSchema = z
  .string()
  .trim()
  .refine((value) => {
    if (!value) return false;
    if (value.startsWith('/') && !value.startsWith('//')) return true;
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }, 'Invalid or unsafe URL');

export const AvailabilitySchema = z.enum([
  'in_stock',
  'low_stock',
  'out_of_stock',
  'preorder',
  'contact_for_price',
]);
export type AvailabilityStatus = z.infer<typeof AvailabilitySchema>;

export const PublicMediaSchema = z.object({
  url: SafeUrlSchema.optional(),
  alt: z.string().max(240),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  placeholderKind: z
    .enum([
      'luminaires',
      'workspace',
      'acoustics',
      'hardware',
      'material',
      'editorial',
      'brand',
    ])
    .optional(),
  accentTone: z.enum(['slate', 'cobalt', 'bronze', 'graphite', 'sage']).optional(),
});
export type PublicMediaDTO = z.infer<typeof PublicMediaSchema>;

export const PublicPriceSchema = z.object({
  amount: z.number().nonnegative(),
  compareAtAmount: z.number().nonnegative().optional(),
  currency: z.string().min(3).max(6).default('VND'),
  discountPercent: z.number().min(0).max(99).optional(),
});
export type PublicPriceDTO = z.infer<typeof PublicPriceSchema>;

export const PublicBrandRefSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
});
export type PublicBrandRefDTO = z.infer<typeof PublicBrandRefSchema>;

export const PublicCategoryRefSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
});
export type PublicCategoryRefDTO = z.infer<typeof PublicCategoryRefSchema>;

export const PublicCategorySchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string().optional(),
  productCount: z.number().int().nonnegative().optional(),
  featured: z.boolean().optional(),
  image: PublicMediaSchema.optional(),
  seo: z
    .object({
      title: z.string().optional(),
      description: z.string().optional(),
    })
    .optional(),
  updatedAt: z.string().optional(),
});
export type PublicCategoryDTO = z.infer<typeof PublicCategorySchema>;

export const PublicProductPriceRangeSchema = z.object({
  min: z.number().nonnegative(),
  max: z.number().nonnegative(),
  currency: z.string().min(3).max(6).default('VND'),
});

export const PublicProductCardSchema = z.object({
  id: z.string(),
  slug: z.string(),
  sku: z.string().optional(),
  barcode: z.string().optional(),
  uom: z.string().optional(),
  stock: z.number().int().nonnegative().optional(),
  manageStock: z.boolean().optional(),
  inStock: z.boolean().optional(),
  productType: z.enum(['simple', 'variable']).optional(),
  variantCount: z.number().int().nonnegative().optional(),
  variantPreviewLabels: z.array(z.string()).default([]),
  priceRange: PublicProductPriceRangeSchema.optional(),
  name: z.string(),
  shortDescription: z.string().optional(),
  thumbnail: PublicMediaSchema,
  price: PublicPriceSchema.optional(),
  brand: PublicBrandRefSchema.optional(),
  category: PublicCategoryRefSchema,
  availability: AvailabilitySchema.optional(),
  highlightLabel: z.string().max(48).optional(),
  matchedHint: z.string().max(96).optional(),
  hasModel3d: z.boolean().optional(),
  canonicalPath: z.string().startsWith('/'),
  updatedAt: z.string().optional(),
});
export type PublicProductCardDTO = z.infer<typeof PublicProductCardSchema>;

export const PublicProductVariantAttrSchema = z.object({
  k: z.string(),
  v: z.string(),
});
export type PublicProductVariantAttrDTO = z.infer<
  typeof PublicProductVariantAttrSchema
>;

export const PublicProductOptionSchema = z.object({
  title: z.string(),
  code: z.string(),
  values: z.array(z.string()).default([]),
});
export type PublicProductOptionDTO = z.infer<typeof PublicProductOptionSchema>;

export const PublicProductVariantSchema = z.object({
  id: z.string(),
  sku: z.string().optional(),
  barcode: z.string().optional(),
  label: z.string(),
  optionName: z.string(),
  attributes: z.array(PublicProductVariantAttrSchema).default([]),
  swatchHex: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  thumbnail: PublicMediaSchema.optional(),
  stock: z.number().int().nonnegative().optional(),
  price: PublicPriceSchema.optional(),
  availability: AvailabilitySchema.optional(),
});
export type PublicProductVariantDTO = z.infer<typeof PublicProductVariantSchema>;

export const PublicProductAttributeSchema = z.object({
  group: z.string().optional(),
  label: z.string(),
  value: z.string(),
});
export type PublicProductAttributeDTO = z.infer<
  typeof PublicProductAttributeSchema
>;

export const BreadcrumbItemSchema = z.object({
  label: z.string(),
  href: z.string().startsWith('/'),
});
export type BreadcrumbItemDTO = z.infer<typeof BreadcrumbItemSchema>;

export const PublicProductModel3DSchema = z.object({
  url: SafeUrlSchema,
  format: z.enum(['glb', 'gltf']).default('glb'),
  posterUrl: SafeUrlSchema.optional(),
  usdzUrl: SafeUrlSchema.optional(),
  autoRotate: z.boolean().default(false),
  cameraControls: z.boolean().default(true),
  autoPlayAnimation: z.boolean().default(false),
  fileSizeBytes: z.number().int().positive().optional(),
});
export type PublicProductModel3DDTO = z.infer<
  typeof PublicProductModel3DSchema
>;

export const PublicProductDetailSchema = PublicProductCardSchema.extend({
  descriptionHtml: z.string().optional(),
  gallery: z.array(PublicMediaSchema).default([]),
  model3d: PublicProductModel3DSchema.optional(),
  options: z.array(PublicProductOptionSchema).default([]),
  variants: z.array(PublicProductVariantSchema).default([]),
  attributes: z.array(PublicProductAttributeSchema).default([]),
  breadcrumbs: z.array(BreadcrumbItemSchema).default([]),
  relatedProducts: z.array(PublicProductCardSchema).default([]),
  seo: z
    .object({
      title: z.string().optional(),
      description: z.string().optional(),
      canonicalPath: z.string().startsWith('/').optional(),
    })
    .optional(),
});
export type PublicProductDetailDTO = z.infer<typeof PublicProductDetailSchema>;

export const PublicFacetOptionSchema = z.object({
  value: z.string(),
  label: z.string(),
  count: z.number().int().nonnegative(),
});

export const PublicFacetGroupSchema = z.object({
  key: z.string(),
  label: z.string(),
  kind: z.enum(['standard', 'attribute']).optional(),
  options: z.array(PublicFacetOptionSchema),
});
export type PublicFacetGroupDTO = z.infer<typeof PublicFacetGroupSchema>;

export const PublicPriceRangeSchema = z.object({
  min: z.number().nonnegative(),
  max: z.number().nonnegative(),
  currency: z.string().min(3).max(6).default('VND'),
});
export type PublicPriceRangeDTO = z.infer<typeof PublicPriceRangeSchema>;

export const PublicProductListResponseSchema = z.object({
  items: z.array(PublicProductCardSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  totalPages: z.number().int().nonnegative(),
  facets: z.array(PublicFacetGroupSchema).default([]),
  priceRange: PublicPriceRangeSchema.optional(),
  appliedSort: z.string().default('featured'),
  availableSorts: z
    .array(
      z.object({
        value: z.string(),
        label: z.string(),
      })
    )
    .default([]),
});
export type PublicProductListResponseDTO = z.infer<
  typeof PublicProductListResponseSchema
>;

export interface NavLinkDTO {
  id?: string;
  label: string;
  href: string;
  description?: string;
  sortOrder?: number;
  linkType?: 'internal' | 'category' | 'external';
  openInNewTab?: boolean;
  children?: NavLinkDTO[];
}

export const NavLinkSchema: z.ZodType<NavLinkDTO> = z.lazy(() =>
  z.object({
    id: z.string().optional(),
    label: z.string(),
    href: SafeUrlSchema,
    description: z.string().optional(),
    sortOrder: z.number().int().optional(),
    linkType: z.enum(['internal', 'category', 'external']).optional(),
    openInNewTab: z.boolean().optional(),
    children: z.array(NavLinkSchema).optional(),
  })
);

export const FooterColumnSchema = z.object({
  title: z.string(),
  links: z.array(NavLinkSchema),
});
export type FooterColumnDTO = z.infer<typeof FooterColumnSchema>;

export const PublicNavigationSchema = z.object({
  primary: z.array(NavLinkSchema),
  footerColumns: z.array(FooterColumnSchema),
  legalLinks: z.array(NavLinkSchema).default([]),
  bottomQuick: z.array(NavLinkSchema).default([]),
});
export type PublicNavigationDTO = z.infer<typeof PublicNavigationSchema>;

export const CompanyLocationSchema = z.object({
  id: z.string(),
  label: z.string(),
  address: z.string(),
  placeName: z.string().max(240).optional(),
  coordinates: z
    .object({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
    })
    .optional(),
  phone: z.string().optional(),
  email: z.string().optional(),
  mapEmbedUrl: SafeUrlSchema.optional(),
  externalMapUrl: SafeUrlSchema,
  isDefault: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
});
export type CompanyLocationDTO = z.infer<typeof CompanyLocationSchema>;

export const PublicBootstrapSchema = z.object({
  brand: z.object({
    name: z.string(),
    tagline: z.string(),
    description: z.string(),
    legalName: z.string().optional(),
    logoUrl: SafeUrlSchema.optional(),
    ogImageUrl: SafeUrlSchema.optional(),
  }),
  locale: z.enum(['vi', 'en']).default('vi'),
  supportedLocales: z.array(z.enum(['vi', 'en'])).default(['vi', 'en']),
  currency: z.string().default('VND'),
  announcement: z
    .object({
      id: z.string(),
      message: z.string(),
      href: SafeUrlSchema.optional(),
      actionLabel: z.string().optional(),
    })
    .optional(),
  contact: z.object({
    email: z.string().email(),
    phone: z.string(),
    address: z.string(),
    hours: z.string(),
    locations: z.array(CompanyLocationSchema).default([]),
  }),
  features: z.object({
    accountEnabled: z.boolean().default(true),
    commerceEnabled: z.boolean().default(true),
    searchEnabled: z.boolean().default(true),
  }),
  commerce: z
    .object({
      freeShippingThreshold: z.number().nonnegative().nullable().optional(),
      standardShippingFee: z.number().nonnegative().default(0),
    })
    .optional(),
  inventory: z
    .object({
      mode: z.enum(['off', 'simple', 'full']).default('full'),
    })
    .optional(),
  seo: z
    .object({
      titleTemplate: z.string().optional(),
      siteShortName: z.string().optional(),
      defaultTitle: z.string().optional(),
      defaultDescription: z.string().optional(),
      ogImage: SafeUrlSchema.optional(),
      footerNote: z.string().optional(),
    })
    .optional(),
  localization: z
    .object({
      urlStrategy: z
        .enum(['prefix_except_default', 'prefix_all', 'query', 'prefix_always', 'no_prefix', 'none'])
        .optional(),
      defaultLocale: z.enum(['vi', 'en']).optional(),
      fallbackLocale: z.string().optional(),
    })
    .optional(),
});
export type PublicBootstrapDTO = z.infer<typeof PublicBootstrapSchema>;

export const ArticleFormatSchema = z.enum([
  'standard',
  'gallery',
  'video',
  'audio',
  'guide',
  'quote',
  'link',
]);
export type ArticleFormat = z.infer<typeof ArticleFormatSchema>;

export const ContentKindSchema = z.enum(['article', 'page']);
export type ContentKind = z.infer<typeof ContentKindSchema>;

export const PageTemplateSchema = z.enum([
  'standard',
  'landing',
  'policy',
  'contact',
]);
export type PageTemplate = z.infer<typeof PageTemplateSchema>;

export const PublicContentSummarySchema = z.object({
  id: z.string(),
  slug: z.string(),
  contentKind: ContentKindSchema.default('article'),
  pageTemplate: PageTemplateSchema.optional(),
  title: z.string(),
  excerpt: z.string(),
  category: z.string(),
  format: ArticleFormatSchema.default('standard'),
  author: z.string().optional(),
  tags: z.array(z.string()).default([]),
  publishedAt: z.string(),
  updatedAt: z.string().optional(),
  readingTimeMinutes: z.number().int().positive().optional(),
  wordCount: z.number().int().nonnegative().optional(),
  cover: PublicMediaSchema.optional(),
  canonicalPath: z.string().startsWith('/'),
});
export type PublicContentSummaryDTO = z.infer<typeof PublicContentSummarySchema>;

export const CmsBlockSchema = z.discriminatedUnion('type', [
  z.object({
    id: z.string(),
    type: z.literal('rich_text'),
    heading: z.string().optional(),
    html: z.string(),
  }),
  z.object({
    id: z.string(),
    type: z.literal('spec_list'),
    heading: z.string(),
    items: z.array(
      z.object({
        label: z.string(),
        value: z.string(),
      })
    ),
  }),
  z.object({
    id: z.string(),
    type: z.literal('callout'),
    title: z.string(),
    body: z.string(),
    actionLabel: z.string().optional(),
    actionHref: SafeUrlSchema.optional(),
  }),
]);
export type CmsBlockDTO = z.infer<typeof CmsBlockSchema>;

export const PublicContentPageSchema = PublicContentSummarySchema.extend({
  author: z.string().optional(),
  showInSitemap: z.boolean().optional(),
  bodyHtml: z.string(),
  gallery: z.array(PublicMediaSchema).default([]),
  model3d: PublicProductModel3DSchema.optional(),
  blocks: z.array(z.unknown()).default([]),
  seo: z
    .object({
      title: z.string().optional(),
      description: z.string().optional(),
    })
    .optional(),
});
export type PublicContentPageDTO = z.infer<typeof PublicContentPageSchema>;

export const PublicHomeResponseSchema = z.object({
  hero: z.object({
    eyebrow: z.string().optional(),
    headline: z.string(),
    subheadline: z.string(),
    primaryAction: z.object({
      label: z.string(),
      href: SafeUrlSchema,
    }),
    secondaryAction: z
      .object({
        label: z.string(),
        href: SafeUrlSchema,
      })
      .optional(),
    visual: PublicMediaSchema,
    highlights: z
      .array(
        z.object({
          label: z.string(),
          value: z.string(),
        })
      )
      .max(3)
      .default([]),
  }),
  featuredCategories: z.array(PublicCategorySchema),
  featuredProducts: z.array(PublicProductCardSchema),
  brandStory: z.object({
    heading: z.string(),
    summary: z.string(),
    pillars: z.array(
      z.object({
        index: z.string(),
        title: z.string(),
        description: z.string(),
      })
    ),
  }),
  editorialArticles: z.array(PublicContentSummarySchema).default([]),
});
export type PublicHomeResponseDTO = z.infer<typeof PublicHomeResponseSchema>;

export const PublicSitemapEntrySchema = z.object({
  path: z.string().startsWith('/'),
  lastModified: z.string().optional(),
  changeFrequency: z
    .enum(['daily', 'weekly', 'monthly', 'yearly'])
    .default('weekly'),
  priority: z.number().min(0).max(1).default(0.7),
});
export type PublicSitemapEntryDTO = z.infer<typeof PublicSitemapEntrySchema>;

export const ContactInquiryInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Vui lòng nhập họ tên tối thiểu 2 ký tự.')
    .max(120, 'Họ tên không vượt quá 120 ký tự.'),
  email: z
    .string()
    .trim()
    .email('Địa chỉ email không hợp lệ.')
    .max(160),
  phone: z
    .string()
    .trim()
    .max(30)
    .optional()
    .or(z.literal('')),
  subject: z
    .string()
    .trim()
    .min(3, 'Vui lòng nhập chủ đề liên hệ.')
    .max(160),
  message: z
    .string()
    .trim()
    .min(10, 'Nội dung cần tối thiểu 10 ký tự.')
    .max(2000, 'Nội dung không vượt quá 2000 ký tự.'),
  productSlug: z.string().trim().max(120).optional(),
});
export type ContactInquiryInput = z.infer<typeof ContactInquiryInputSchema>;

export interface SearchQuickPageDTO {
  id: string;
  kind: 'contact' | 'about' | 'page' | 'utility';
  title: string;
  subtitle: string;
  href: string;
  badge?: string;
  meta?: {
    phone?: string;
    email?: string;
    address?: string;
    hours?: string;
  };
}

export interface SearchArticleCategoryDTO {
  id: string;
  kind: 'format' | 'category';
  label: string;
  href: string;
  count: number;
  format?: ArticleFormat;
}

export interface UniversalSearchResultDTO {
  query: string;
  products: PublicProductCardDTO[];
  articles: PublicContentSummaryDTO[];
  categories: PublicCategoryDTO[];
  articleCategories: SearchArticleCategoryDTO[];
  pages: SearchQuickPageDTO[];
}

