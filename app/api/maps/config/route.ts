import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const apiKey = (
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
    ''
  ).trim();

  return NextResponse.json(
    {
      apiKey,
      configured: Boolean(apiKey),
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
