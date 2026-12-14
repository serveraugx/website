import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { isLocale, pick } from '@/lib/i18n';
import { parseBlocks } from '@/lib/blocks/schema';
import BlockRenderer from '@/components/site/blocks/BlockRenderer';

export const revalidate = 60;

async function getHome() {
  return db.page.findFirst({ where: { slug: 'home', status: 'PUBLISHED' } });
}

export async function generateMetadata({ params }: { params: { locale: string } }): Promise<Metadata> {
  const page = await getHome();
  if (!page || !isLocale(params.locale)) return {};
  return {
    title: { absolute: pick(page, 'title', params.locale) },
    description: pick(page, 'summary', params.locale) || undefined,
    alternates: { languages: { en: '/en', sw: '/sw' } },
  };
}

export default async function HomePage({ params }: { params: { locale: string } }) {
  if (!isLocale(params.locale)) notFound();
  const page = await getHome();
  if (!page) {
    return (
      <div className="site-container py-32 text-center text-ink-muted">
        The homepage has not been set up yet. Create a published page with the slug “home” in the CMS.
      </div>
    );
  }
  return <BlockRenderer blocks={parseBlocks(page.blocks)} locale={params.locale} />;
}
