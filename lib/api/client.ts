import 'server-only';
import crypto from 'node:crypto';
import {
  createPublicAdminClient,
  PublicAdminClientError,
  assertNoPrivatePublicFields,
  type PublicAdminClient,
} from '@tuanmjnh/tm-admin-contracts/public/v1';
import { redactSecrets } from '@tuanmjnh/tm-core';
import { getServerEnv } from '@/lib/config/env';
import type { CachePolicyOptions } from '@/lib/cache/policy';
import { TmApiError } from '@/lib/api/errors';

const DEFAULT_TIMEOUT_MS = 6000;
const MAX_GET_RETRIES = 1;

function createServerFetch(
  cachePolicy: CachePolicyOptions,
  requestId: string
): typeof globalThis.fetch {
  return async (input, init) => {
    const method = (init?.method ?? 'GET').toUpperCase();
    const isIdempotentRead = method === 'GET' || method === 'HEAD';
    const maxAttempts = isIdempotentRead ? MAX_GET_RETRIES + 1 : 1;

    let lastError: unknown;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

      try {
        const nextInit: RequestInit & {
          next?: { revalidate?: number | false; tags?: string[] };
        } = {
          ...init,
          signal: init?.signal ?? controller.signal,
          headers: {
            ...(init?.headers as Record<string, string> | undefined),
            'X-Request-Id': requestId,
            'X-TM-Client': 'tm-site-bff',
          },
        };

        if (isIdempotentRead) {
          if (cachePolicy.cache === 'no-store') {
            nextInit.cache = 'no-store';
          } else {
            nextInit.next = {
              revalidate: cachePolicy.revalidate,
              tags: cachePolicy.tags,
            };
          }
        } else {
          nextInit.cache = 'no-store';
        }

        const response = await fetch(input, nextInit);
        clearTimeout(timer);

        if (
          isIdempotentRead &&
          (response.status >= 500 || response.status === 429) &&
          attempt < maxAttempts
        ) {
          continue;
        }

        return response;
      } catch (err) {
        clearTimeout(timer);
        lastError = err;
        if (attempt < maxAttempts) {
          continue;
        }
        throw err;
      }
    }

    throw lastError;
  };
}

export function getPublicAdminClient(
  cachePolicy: CachePolicyOptions,
  requestId: string = crypto.randomUUID()
): { client: PublicAdminClient; requestId: string } {
  const env = getServerEnv();
  if (!env.adminApiUrl) {
    throw new TmApiError(
      'UNCONFIGURED',
      'Kết nối TM-Admin chưa được cấu hình (TM_ADMIN_API_URL).',
      503,
      requestId
    );
  }

  const headers: Record<string, string> = {
    'X-Request-Id': requestId,
    'X-TM-Client': 'tm-site-bff',
  };

  if (env.adminApiToken) {
    headers.Authorization = `Bearer ${env.adminApiToken}`;
  }

  const client = createPublicAdminClient({
    baseUrl: env.adminApiUrl,
    defaultLocale: env.defaultLocale,
    headers,
    fetch: createServerFetch(cachePolicy, requestId),
  });

  return { client, requestId };
}

export async function runContractCall<T>(
  cachePolicy: CachePolicyOptions,
  fn: (client: PublicAdminClient) => Promise<T>,
  requestId: string = crypto.randomUUID(),
  options?: { suppressLog?: boolean }
): Promise<T> {
  const { client } = getPublicAdminClient(cachePolicy, requestId);

  try {
    const data = await fn(client);
    // Defense-in-depth: guarantee no forbidden internal Admin fields leak past the BFF
    assertNoPrivatePublicFields(data);
    return data;
  } catch (err) {
    if (err instanceof TmApiError) {
      throw err;
    }

    if (err instanceof PublicAdminClientError) {
      if (err.status === 404) {
        throw new TmApiError(
          'NOT_FOUND',
          'Không tìm thấy dữ liệu công khai được yêu cầu.',
          404,
          requestId
        );
      }
      if (err.code === 'invalid_response_contract') {
        if (!options?.suppressLog) {
          console.error('[tm-site][contract-mismatch]', {
            requestId,
            status: err.status,
            message: redactSecrets(err.message || ''),
          });
        }
        throw new TmApiError(
          'INVALID_CONTRACT',
          'Phản hồi từ TM-Admin không khớp hợp đồng @tuanmjnh/tm-admin-contracts v1.',
          502,
          requestId
        );
      }
      if (err.code === 'invalid_request_input') {
        throw new TmApiError(
          'VALIDATION_ERROR',
          err.message || 'Tham số yêu cầu không hợp lệ.',
          400,
          requestId
        );
      }
      throw new TmApiError(
        'UPSTREAM_UNAVAILABLE',
        'Dịch vụ TM-Admin tạm thời không phản hồi.',
        err.status >= 400 && err.status < 600 ? err.status : 502,
        requestId
      );
    }

    const isAbort =
      err instanceof Error &&
      (err.name === 'AbortError' || err.message.includes('aborted'));

    if (!options?.suppressLog) {
      const reason = err instanceof Error ? err.message : 'unknown';
      console.error('[tm-site][upstream-error]', {
        requestId,
        reason: redactSecrets(reason),
      });
    }

    throw new TmApiError(
      isAbort ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_UNAVAILABLE',
      isAbort
        ? 'Kết nối tới TM-Admin quá thời gian chờ.'
        : 'Không thể kết nối tới dịch vụ TM-Admin.',
      504,
      requestId
    );
  }
}
