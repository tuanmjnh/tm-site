import 'server-only';
import { Schema, type Connection, type Model } from 'mongoose';

export const SiteMediaAssetSchema = new Schema(
  {
    name: { type: String, default: '' },
    url: { type: String, required: true },
    provider: {
      type: String,
      enum: ['link', 'local', 'cloudinary', 's3', 'external'],
      default: 'external',
    },
    folder: { type: String, default: '' },
    resourceType: {
      type: String,
      enum: ['image', 'video', 'audio', 'document', 'model3d', 'other'],
      default: 'image',
    },
    mimeType: { type: String },
    sizeKb: { type: Number },
    sizeBytes: { type: Number },
    width: { type: Number },
    height: { type: Number },
    alt: { type: Schema.Types.Mixed },
    tags: { type: [String], default: [] },
    status: {
      type: String,
      enum: ['uploading', 'processing', 'ready', 'failed', 'archived'],
      default: 'ready',
    },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  {
    collection: 'media_assets',
    timestamps: true,
    strict: false,
  }
);

export function getSiteMediaAssetModel(
  conn: Connection,
  collectionName = 'media_assets'
): Model<Record<string, unknown>> {
  const modelName = `SiteMediaAsset_${collectionName}`;
  return (
    (conn.models[modelName] as Model<Record<string, unknown>> | undefined) ??
    conn.model<Record<string, unknown>>(
      modelName,
      SiteMediaAssetSchema,
      collectionName
    )
  );
}
