import crypto from 'node:crypto';
import { revalidatePath, revalidateTag } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { resolveRevalidationPathsForTags } from '@/lib/cache/policy';
import { invalidateServerTtlCacheByTags } from '@/lib/cache/server-memory-cache';
import { getServerEnv } from '@/lib/config/env';

const RevalidateBodySchema = z.object({
  tags: z
    .array(
      z
        .string()
        .regex(/^tm:[a-z0-9:_-]{2,120}$/i, 'Invalid cache tag format')
    )
    .min(1)
    .max(25),
  paths: z
    .array(
      z
        .string()
        .regex(/^\/[a-z0-9/_.-]{0,160}$/i, 'Invalid revalidation path')
        .refine((p) => !p.includes('..') && !p.startsWith('//'), 'Unsafe path')
    )
    .max(20)
    .optional(),
});

function timingSafeCompare(expected: string, actual: string): boolean {
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(actual, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  const requestId = req.headers.get('x-request-id') ?? crypto.randomUUID();
  const env = getServerEnv();

  if (!env.revalidateSecret) {
    return NextResponse.json(
      {
        error: {
          code: 'UNCONFIGURED',
          message: 'Webhook revalidation secret is not configured.',
          requestId,
        },
      },
      { status: 503 }
    );
  }

  const provided = req.headers.get('x-tm-revalidate-secret') ?? '';
  if (!timingSafeCompare(env.revalidateSecret, provided)) {
    return NextResponse.json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Unauthorized revalidation request.',
          requestId,
        },
      },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid JSON body.',
          requestId,
        },
      },
      { status: 400 }
    );
  }

  const parsed = RevalidateBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid cache tags payload.',
          requestId,
        },
      },
      { status: 400 }
    );
  }

  const { tags, paths: explicitPaths } = parsed.data;
  const resolvedPaths = Array.from(
    new Set([
      ...resolveRevalidationPathsForTags(tags),
      ...(explicitPaths ?? []),
    ])
  );

  for (const tag of tags) {
    revalidateTag(tag, { expire: 0 });
  }
  for (const routePath of resolvedPaths) {
    revalidatePath(routePath);
  }

  // Selective in-memory eviction: only entries matching the revalidated tags are cleared
  const evictedMemoryEntries = invalidateServerTtlCacheByTags(tags);

  return NextResponse.json(
    {
      ok: true,
      revalidated: tags,
      revalidatedPaths: resolvedPaths,
      evictedMemoryEntries,
      requestId,
    },
    { status: 200 }
  );
}
