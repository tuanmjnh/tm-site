import { NextResponse } from 'next/server';
import { getServerEnv } from '@/lib/config/env';
import { pingSiteMongo } from '@/server/db/mongo';

export const dynamic = 'force-dynamic';

export async function GET() {
  const env = getServerEnv();
  const database =
    env.dataSourceMode === 'mongo' ? await pingSiteMongo() : undefined;

  return NextResponse.json(
    {
      status: 'ok',
      service: 'tm-site',
      appName: 'TM-Site',
      dataSourceMode: env.dataSourceMode,
      defaultLocale: env.defaultLocale,
      ...(database ? { database } : {}),
    },
    {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    }
  );
}
