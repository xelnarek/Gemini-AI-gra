import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { redirect } from 'next/navigation';
import { LoboApp } from '@/src/components/LoboApp';
import { shouldUseLegacyWeb, type EntrySearchParams } from '@/src/lib/room-links';

export default async function HomePage({ searchParams }: { searchParams: Promise<EntrySearchParams> }) {
  const params = await searchParams;
  const hasUnityBuild = existsSync(join(process.cwd(), 'public', 'unity', 'index.html'));
  if (hasUnityBuild && !shouldUseLegacyWeb(params)) redirect('/unity/');
  return <LoboApp />;
}
