import 'server-only';

/**
 * Domain-split MongoDB repository barrel for TM-Admin collections.
 * Preserves 100% backward compatibility for existing callers while keeping
 * bootstrap, catalog, content, and commerce queries cleanly separated.
 */
export {
  loadBootstrapFromMongo,
  loadBrandingFromMongo,
  loadCompanyShowcaseFromMongo,
  loadStorefrontCommerceAndAnnouncementFromMongo,
  type CompanyShowcaseData,
  type StorefrontCommerceAndAnnouncement,
} from '@/server/db/repositories/bootstrap-repository';

export {
  loadCategoryThumbnailsFromMongo,
  loadModel3dProductIdsFromMongo,
  loadProductBySlugFromMongo,
  loadProductFacetsFromMongo,
  loadProductsFromMongo,
  type ProductAttributeFacet,
} from '@/server/db/repositories/catalog-repository';

export {
  listRedirectsFromMongo,
  loadAllSitemapRecordsFromMongo,
  loadArticleFacetsFromMongo,
  loadContentModel3dFromMongo,
  loadPagesFromMongo,
  loadPostsFromMongo,
  lookupRedirectInMongo,
  type ArticleFacetsFromMongo,
  type ArticleMongoSort,
} from '@/server/db/repositories/content-repository';

export {
  createPublicOrderInMongo,
  findPublicOrderInMongo,
  previewPublicOrderInMongo,
  submitInquiryToMongo,
  type CreatePublicOrderInput,
  type CreatedPublicOrder,
  type MongoPublicOrderResult,
  type OrderPreviewResult,
} from '@/server/db/repositories/commerce-repository';
