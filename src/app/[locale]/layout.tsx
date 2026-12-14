import { notFound } from 'next/navigation';
import { isLocale, LOCALES } from '@/lib/i18n';
import SiteHeader from '@/components/site/SiteHeader';
import SiteFooter from '@/components/site/SiteFooter';

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export default function SiteLayout({ children, params }: { children: React.ReactNode; params: { locale: string } }) {
  if (!isLocale(params.locale)) notFound();
  const locale = params.locale;

  return (
    <div lang={locale} id="top" className="flex min-h-screen flex-col bg-surface-canvas">
      <SiteHeader locale={locale} />
      <main id="content" className="site-frame flex-1 overflow-x-clip bg-surface-gray">
        {children}
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
