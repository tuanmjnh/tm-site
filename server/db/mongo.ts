import 'server-only';
import mongoose from 'mongoose';
import {
  createMongoConnectionManager,
  type MongoConnectionManager,
} from '@tuanmjnh/tm-mongo';
import { redactSecrets } from '@tuanmjnh/tm-core';
import { getServerEnv } from '@/lib/config/env';
import { TmApiError } from '@/lib/api/errors';

const TM_ADMIN_POOL_NAME = 'tm-site-tm-admin';

function sanitizeMongoLogMessage(message: string): string {
  // Strip credentials from any mongodb URI that could appear in driver error strings
  const strippedUri = message.replace(
    /mongodb(?:\+srv)?:\/\/[^@\s]+@/gi,
    'mongodb://[REDACTED]@'
  );
  return String(redactSecrets(strippedUri));
}

const globalForMongo = globalThis as typeof globalThis & {
  __tmSiteMongoManager?: MongoConnectionManager<mongoose.Connection>;
};

function getMongoManager(): MongoConnectionManager<mongoose.Connection> {
  if (!globalForMongo.__tmSiteMongoManager) {
    globalForMongo.__tmSiteMongoManager = createMongoConnectionManager({
      createConnection: (uri, options) => mongoose.createConnection(uri, options),
      cooldownMs: 30_000,
      log: (level, message) => {
        const safe = sanitizeMongoLogMessage(message);
        if (level === 'warn') {
          console.warn(`[tm-site] ${safe}`);
        } else if (process.env.NODE_ENV !== 'production') {
          console.info(`[tm-site] ${safe}`);
        }
      },
    });
  }
  return globalForMongo.__tmSiteMongoManager;
}

/**
 * Returns the pooled Mongoose connection managed by `@tuanmjnh/tm-mongo`,
 * or `null` if `MONGODB_URI` is unset or MongoDB is unreachable.
 */
export async function getTmAdminMongoConnection(): Promise<mongoose.Connection | null> {
  const env = getServerEnv();
  if (!env.mongo) return null;

  const manager = getMongoManager();
  return manager.get(env.mongo.uri, env.mongo.dbName, TM_ADMIN_POOL_NAME, {
    maxPoolSize: env.mongo.maxPoolSize,
    serverSelectionTimeoutMS: env.mongo.serverSelectionTimeoutMS,
    socketTimeoutMS: 12_000,
    connectTimeoutMS: 8_000,
    heartbeatFrequencyMS: 10_000,
    authSource: env.mongo.authSource,
  });
}

type NativeDb = NonNullable<mongoose.Connection['db']>;

/**
 * Returns the active MongoDB native `Db` handle for querying TM-Admin collections.
 * Throws a safe `TmApiError` without exposing raw connection strings if unavailable.
 */
export async function getTmAdminDb(requestId = 'mongo'): Promise<NativeDb> {
  const env = getServerEnv();
  if (!env.mongo) {
    throw new TmApiError(
      'UNCONFIGURED',
      'Kết nối cơ sở dữ liệu TM-Admin (MONGODB_URI) chưa được cấu hình.',
      503,
      requestId
    );
  }

  const conn = await getTmAdminMongoConnection();
  if (!conn || conn.readyState !== 1 || !conn.db) {
    throw new TmApiError(
      'UPSTREAM_UNAVAILABLE',
      'Không thể kết nối tới cơ sở dữ liệu TM-Admin MongoDB.',
      503,
      requestId
    );
  }

  return conn.db;
}

export async function pingTmAdminMongo(): Promise<{
  configured: boolean;
  connected: boolean;
  dbName?: string;
  latencyMs?: number;
}> {
  const env = getServerEnv();
  if (!env.mongo) {
    return { configured: false, connected: false };
  }

  const startedAt = Date.now();
  try {
    const conn = await getTmAdminMongoConnection();
    if (!conn || conn.readyState !== 1 || !conn.db) {
      return {
        configured: true,
        connected: false,
        dbName: env.mongo.dbName,
      };
    }
    await conn.db.admin().ping();
    return {
      configured: true,
      connected: true,
      dbName: env.mongo.dbName,
      latencyMs: Date.now() - startedAt,
    };
  } catch {
    return {
      configured: true,
      connected: false,
      dbName: env.mongo.dbName,
    };
  }
}

export async function closeTmAdminMongo(): Promise<void> {
  if (!globalForMongo.__tmSiteMongoManager) return;
  await globalForMongo.__tmSiteMongoManager.close(TM_ADMIN_POOL_NAME);
}
