/**
 * Normalizes raw MongoDB / BSON documents into plain JS values safe for
 * Zod v4 validation (`@tuanmjnh/tm-data-contracts@0.2.0` `PersistedObjectIdSchema`
 * strips class methods via `z.object({ toString: z.unknown() })` before calling
 * `toString()`, which throws `this.toHexString is not a function` on raw BSON ObjectIds).
 */
export function normalizeMongoValue(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;
  if (depth > 8) return value;

  if (typeof value !== 'object') return value;

  if (value instanceof Date) return value;

  // Detect BSON ObjectId (driver/mongoose) safely without relying on instanceof across realms
  const maybeBson = value as {
    _bsontype?: unknown;
    toHexString?: unknown;
  };
  if (typeof maybeBson.toHexString === 'function') {
    return (maybeBson.toHexString as () => string)();
  }
  if (
    maybeBson._bsontype === 'ObjectId' ||
    maybeBson._bsontype === 'ObjectID'
  ) {
    return String(value);
  }

  if (value instanceof Map) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of value.entries()) {
      out[String(k)] = normalizeMongoValue(v, depth + 1);
    }
    return out;
  }

  if (Array.isArray(value)) {
    return value.map((item) => normalizeMongoValue(item, depth + 1));
  }

  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = normalizeMongoValue(v, depth + 1);
  }
  return out;
}
