import 'server-only';
import mongoose, { Schema, type Connection, type Model } from 'mongoose';

const CompanyAddressSubSchema = new Schema(
  {
    id: { type: String },
    label: { type: Schema.Types.Mixed },
    address: { type: Schema.Types.Mixed },
    fullAddress: { type: Schema.Types.Mixed },
    phone: { type: String },
    email: { type: String },
    mapEmbed: { type: String, default: null },
    isDefault: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { _id: false, strict: false }
);

export const SiteCompanySchema = new Schema(
  {
    key: { type: String, default: 'primary', index: true },
    companyName: { type: Schema.Types.Mixed },
    name: { type: Schema.Types.Mixed },
    brandName: { type: String },
    shortName: { type: Schema.Types.Mixed },
    taxCode: { type: String },
    email: { type: String },
    phone: { type: String },
    hotline: { type: String },
    fax: { type: String },
    address: { type: Schema.Types.Mixed },
    addresses: { type: [CompanyAddressSubSchema], default: undefined },
    about: { type: Schema.Types.Mixed },
    desc: { type: Schema.Types.Mixed },
    website: { type: String },
    logo: { type: String },
    favicon: { type: String },
    slogan: { type: Schema.Types.Mixed },
    banner: { type: String },
    openingHours: { type: Schema.Types.Mixed },
    gallery: { type: [Schema.Types.Mixed], default: [] },
    social: { type: Schema.Types.Mixed },
  },
  {
    collection: 'companies',
    timestamps: true,
    strict: false,
  }
);

export function getSiteCompanyModel(
  conn: Connection,
  collectionName = 'companies'
): Model<Record<string, unknown>> {
  const modelName = `SiteCompany_${collectionName}`;
  return (
    (conn.models[modelName] as Model<Record<string, unknown>> | undefined) ??
    conn.model<Record<string, unknown>>(modelName, SiteCompanySchema, collectionName)
  );
}

export { mongoose };
