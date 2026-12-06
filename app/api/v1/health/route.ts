import { NextResponse } from 'next/server';
import { getServerEnv } from '@/lib/config/env';

export async function GET() {
  const env = getServerEnv();
  return NextResponse.json(
    {
      status: 'ok',
      service: 'tm-site',
      dataSourceMode: env.dataSourceMode,
      defaultLocale: env.defaultLocale,
    },
    {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    }
  );
}
