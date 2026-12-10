import 'server-only';
import mongoose from 'mongoose';
import {
  createMongoConnectionManager,
  redactMongoUriCredentials,
  type MongoConnectionManager,
} from '@tuanmjnh/tm-mongo';
import { redactSecrets } from '@tuanmjnh/tm-core';
import { getServerEnv } from '@/lib/config/env';
import { TmApiError } from '@/lib/api/errors';

export const TM_SITE_POOL_NAME = 'tm-site-mongo';

function sanitizeMongoLogMessage(message: string): string {
  return String(redactSecrets(redactMongoUriCredentials(message)));
}

const globalForMongo = globalThis as typeof globalThis & {
  __tmSiteMongoManager?: MongoConnectionManager<mongoose.Connection>;
};

function getSiteMongoManager(): MongoConnectionManager<mongoose.Connection> {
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
 * Returns the pooled Site-owned Mongoose connection managed by `@tuanmjnh/tm-mongo`,
 * or `null` if `MONGODB_URI` is unset or MongoDB is unreachable.
 */
export async function getSiteMongoConnection(): Promise<mongoose.Connection | null> {
  const env = getServerEnv();
  if (!env.mongo) return null;

  const manager = getSiteMongoManager();
  return manager.get(env.mongo.uri, env.mongo.dbName, TM_SITE_POOL_NAME, {
    maxPoolSize: env.mongo.maxPoolSize,
    serverSelectionTimeoutMS: env.mongo.serverSelectionTimeoutMS,
    socketTimeoutMS: 12_000,
    connectTimeoutMS: 8_000,
    heartbeatFrequencyMS: 10_000,
    authSource: env.mongo.authSource,
  });
}

export type SiteNativeDb = NonNullable<mongoose.Connection['db']>;

/**
 * Returns the active MongoDB native `Db` handle owned by TM-Site.
 * Throws a safe `TmApiError` without exposing raw connection strings if unavailable.
 */
export async function getSiteMongoDb(requestId = 'mongo'): Promise<SiteNativeDb> {
  const env = getServerEnv();
  if (!env.mongo) {
    throw new TmApiError(
      'UNCONFIGURED',
      'Kết nối cơ sở dữ liệu (MONGODB_URI) chưa được cấu hình.',
      503,
      requestId
    );
  }

  const conn = await getSiteMongoConnection();
  if (!conn || conn.readyState !== 1 || !conn.db) {
    throw new TmApiError(
      'UPSTREAM_UNAVAILABLE',
      'Không thể kết nối tới cơ sở dữ liệu MongoDB.',
      503,
      requestId
    );
  }

  return conn.db;
}

export async function pingSiteMongo(): Promise<{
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
    const conn = await getSiteMongoConnection();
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

export async function closeSiteMongo(): Promise<void> {
  if (!globalForMongo.__tmSiteMongoManager) return;
  await globalForMongo.__tmSiteMongoManager.close(TM_SITE_POOL_NAME);
}

// Backward-compatible aliases retained for smooth transition
export const getTmAdminMongoConnection = getSiteMongoConnection;
export const getTmAdminDb = getSiteMongoDb;
export const pingTmAdminMongo = pingSiteMongo;
export const closeTmAdminMongo = closeSiteMongo;
