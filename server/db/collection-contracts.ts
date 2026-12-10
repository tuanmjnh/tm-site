import 'server-only';
import {
  COLLECTION_REGISTRY,
  COMPANY_PRIVATE_FIELDS,
  DATA_CONTRACT_SCHEMA_VERSION,
  INQUIRY_PRIVATE_FIELDS,
  MEDIA_PRIVATE_FIELDS,
  ORDER_PRIVATE_FIELDS,
  PRODUCT_PRIVATE_FIELDS,
  STATIC_PAGE_PRIVATE_FIELDS,
  getCollectionContract,
} from '@tuanmjnh/tm-data-contracts';

export { DATA_CONTRACT_SCHEMA_VERSION, COLLECTION_REGISTRY };

/**
 * Canonical MongoDB projection that excludes every sensitive/internal field
 * declared across `@tuanmjnh/tm-data-contracts@0.2.0` plus credential fields.
 */
const BASE_PRIVATE_FIELDS = [
  ...PRODUCT_PRIVATE_FIELDS,
  ...COMPANY_PRIVATE_FIELDS,
  ...MEDIA_PRIVATE_FIELDS,
  ...STATIC_PAGE_PRIVATE_FIELDS,
  ...INQUIRY_PRIVATE_FIELDS,
  ...ORDER_PRIVATE_FIELDS,
  ...COLLECTION_REGISTRY.flatMap((entry) => entry.privateFields),
  'internalNotes',
  'passwordHash',
  'password',
  'refreshTokens',
  'secretKey',
  'apiKey',
  'privateKey',
  'bankAccounts',
  'history',
  'hits',
  'legacySource',
] as const;

export const PRIVATE_FIELD_EXCLUSION: Record<string, 0> = Object.freeze(
  Object.fromEntries(
    Array.from(new Set(BASE_PRIVATE_FIELDS))
      // Keep top-level public-facing lookup fields handled explicitly per endpoint
      .filter(
        (field) =>
          !field.includes('.') &&
          field !== 'customerPhone' &&
          field !== 'customerEmail' &&
          field !== 'note' &&
          field !== 'idempotencyKey' &&
          field !== 'maxUses' &&
          field !== 'usedCount'
      )
      .map((field) => [field, 0 as const])
  )
);

/**
 * Returns canonical collection name followed by contract-registered legacy aliases
 * (plus any optional extra aliases).
 */
export function getCollectionCandidates(
  canonicalName: string,
  extraAliases: readonly string[] = []
): string[] {
  const contract = getCollectionContract(canonicalName);
  const ordered = [
    contract?.collectionName ?? canonicalName,
    ...(contract?.legacyAliases ?? []),
    ...extraAliases,
  ];
  return Array.from(new Set(ordered.filter(Boolean)));
}
