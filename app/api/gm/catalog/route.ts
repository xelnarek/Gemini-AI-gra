import { NextResponse } from 'next/server';
import { ALL_FALLBACK_CASES } from '@/src/lib/fallback';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const cases = ALL_FALLBACK_CASES.map((item) => ({
    id: item.id,
    theme: item.theme,
    title: item.title,
    spark: item.spark,
    settingLabel: item.settingLabel,
  }));

  return NextResponse.json(
    { cases },
    {
      headers: {
        'Cache-Control': 'public, max-age=300',
      },
    }
  );
}
