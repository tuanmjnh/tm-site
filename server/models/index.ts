import 'server-only';
import { Schema, type Connection, type Model } from 'mongoose';

export const SiteCategorySchema = new Schema(
  {
    type: { type: String, default: 'product', index: true },
    parentId: { type: Schema.Types.Mixed, default: null },
    name: { type: Schema.Types.Mixed },
    slug: { type: Schema.Types.Mixed, index: true },
    locales: { type: [Schema.Types.Mixed], default: undefined },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { collection: 'categories', timestamps: true, strict: false }
);

export const SitePostSchema = new Schema(
  {
    title: { type: Schema.Types.Mixed },
    slug: { type: Schema.Types.Mixed, index: true },
    excerpt: { type: Schema.Types.Mixed },
    body: { type: Schema.Types.Mixed },
    thumbnail: { type: String },
    gallery: { type: [Schema.Types.Mixed], default: [] },
    format: { type: String, default: 'standard' },
    tags: { type: [String], default: [] },
    category: { type: Schema.Types.Mixed },
    status: { type: String, default: 'published', index: true },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { collection: 'posts', timestamps: true, strict: false }
);

export const SiteStaticPageSchema = new Schema(
  {
    title: { type: Schema.Types.Mixed },
    slug: { type: Schema.Types.Mixed, index: true },
    body: { type: Schema.Types.Mixed },
    template: { type: String, default: 'standard' },
    showInSitemap: { type: Boolean, default: true },
    seo: { type: Schema.Types.Mixed },
    status: { type: String, default: 'published', index: true },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { collection: 'static_pages', timestamps: true, strict: false }
);

function getOrCreateModel(
  conn: Connection,
  modelPrefix: string,
  schema: Schema,
  collectionName: string
): Model<Record<string, unknown>> {
  const modelName = `${modelPrefix}_${collectionName}`;
  return (
    (conn.models[modelName] as Model<Record<string, unknown>> | undefined) ??
    conn.model<Record<string, unknown>>(modelName, schema, collectionName)
  );
}

export function getSiteCategoryModel(
  conn: Connection,
  collectionName = 'categories'
): Model<Record<string, unknown>> {
  return getOrCreateModel(conn, 'SiteCategory', SiteCategorySchema, collectionName);
}

export function getSitePostModel(
  conn: Connection,
  collectionName = 'posts'
): Model<Record<string, unknown>> {
  return getOrCreateModel(conn, 'SitePost', SitePostSchema, collectionName);
}

export function getSiteStaticPageModel(
  conn: Connection,
  collectionName = 'static_pages'
): Model<Record<string, unknown>> {
  return getOrCreateModel(
    conn,
    'SiteStaticPage',
    SiteStaticPageSchema,
    collectionName
  );
}

export { getSiteCompanyModel, SiteCompanySchema } from './Company';
export { getSiteProductModel, SiteProductSchema } from './Product';
export { getSiteMediaAssetModel, SiteMediaAssetSchema } from './MediaAsset';
