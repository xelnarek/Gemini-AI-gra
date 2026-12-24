import { redirect } from 'next/navigation';
import { LoboApp } from '@/src/components/LoboApp';
import { shouldUseLegacyWeb, type EntrySearchParams } from '@/src/lib/room-links';

export default async function HomePage({ searchParams }: { searchParams: Promise<EntrySearchParams> }) {
  const params = await searchParams;
  if (!shouldUseLegacyWeb(params)) redirect('/unity/');
  return <LoboApp />;
}
