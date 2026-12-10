import 'server-only';
import { Schema, type Connection, type Model } from 'mongoose';

const ProductModel3DSubSchema = new Schema(
  {
    url: { type: String, required: true },
    format: { type: String, enum: ['glb', 'gltf'], default: 'glb' },
    posterUrl: { type: String, default: '' },
    usdzUrl: { type: String },
    assetId: { type: Schema.Types.Mixed },
    posterAssetId: { type: Schema.Types.Mixed },
    usdzAssetId: { type: Schema.Types.Mixed },
    autoRotate: { type: Boolean, default: false },
    cameraControls: { type: Boolean, default: true },
    autoPlayAnimation: { type: Boolean, default: false },
    fileSizeBytes: { type: Number },
    checksum: { type: String },
  },
  { _id: false, strict: false }
);

export const SiteProductSchema = new Schema(
  {
    sku: { type: String, index: true },
    barcode: { type: String },
    uom: { type: String, default: 'pcs' },
    productType: { type: String, enum: ['simple', 'variable'], default: 'simple' },
    name: { type: Schema.Types.Mixed },
    slug: { type: Schema.Types.Mixed, index: true },
    description: { type: Schema.Types.Mixed },
    shortDescription: { type: Schema.Types.Mixed },
    categoryId: { type: Schema.Types.Mixed, index: true },
    categoryName: { type: Schema.Types.Mixed },
    price: { type: Number, default: 0 },
    salePrice: { type: Number },
    compareAtPrice: { type: Number, default: 0 },
    stock: { type: Number, default: 0 },
    inStock: { type: Boolean, default: true },
    status: { type: String, default: 'active', index: true },
    thumbnail: { type: String },
    gallery: { type: [Schema.Types.Mixed], default: [] },
    tags: { type: [String], default: [] },
    attributes: { type: [Schema.Types.Mixed], default: [] },
    options: { type: [Schema.Types.Mixed], default: [] },
    variants: { type: [Schema.Types.Mixed], default: [] },
    seo: { type: Schema.Types.Mixed },
    model3d: { type: ProductModel3DSubSchema, default: undefined },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  {
    collection: 'products',
    timestamps: true,
    strict: false,
  }
);

export function getSiteProductModel(
  conn: Connection,
  collectionName = 'products'
): Model<Record<string, unknown>> {
  const modelName = `SiteProduct_${collectionName}`;
  return (
    (conn.models[modelName] as Model<Record<string, unknown>> | undefined) ??
    conn.model<Record<string, unknown>>(modelName, SiteProductSchema, collectionName)
  );
}
