import Image from 'next/image';
import Link from 'next/link';
import { getMenu, getSiteSettings } from '@/lib/content';
import { localizeHref, tr, ui, type Locale } from '@/lib/i18n';
import { toNavItems } from './nav-types';
import MainNav from './MainNav';
import MobileNav from './MobileNav';
import HeaderTools from './HeaderTools';

export default async function SiteHeader({ locale }: { locale: Locale }) {
  const [settings, main, meta] = await Promise.all([getSiteSettings(), getMenu('MAIN'), getMenu('META')]);
  const t = ui(locale);
  const mainItems = toNavItems(main, locale);
  const metaItems = toNavItems(meta, locale);
  const name = tr(settings.name, locale);

  return (
    <>
      <div className="site-frame sticky top-0 z-50 flex h-[74px] items-center justify-between gap-6 border-b border-line/60 bg-surface px-4 lg:border-b-0 lg:pl-5 lg:pr-8">
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-brand focus:px-4 focus:py-2 focus:text-white"
        >
          {t.skipToContent}
        </a>

        <Link href={localizeHref('/', locale)} className="flex shrink-0 items-center gap-3" aria-label={name}>
          <Image src={settings.logo} alt={settings.logoAlt} width={64} height={54} className="h-12 w-auto" priority />
          <span className="hidden text-[0.95rem] leading-[1.1] text-ink sm:block">
            {locale === 'sw' ? 'Chuo Kikuu cha Taifa' : 'The State University'}
            <br />
            {locale === 'sw' ? 'cha Zanzibar' : 'of Zanzibar'}
          </span>
        </Link>

        <HeaderTools locale={locale} metaItems={metaItems} />
      </div>

      <header className="site-frame relative z-40">
        {/* Desktop navigation floats over the top of the stage image, as in the reference design. */}
        <div className="relative hidden h-0 lg:block">
          <div className="site-container">
            <MainNav
              items={mainItems}
              label={t.mainMenu}
              badge={
                settings.badge
                  ? { label: tr(settings.badge.label, locale), image: settings.badge.image, href: settings.badge.href }
                  : null
              }
            />
          </div>
        </div>

        <MobileNav locale={locale} items={mainItems} metaItems={metaItems} />
      </header>
    </>
  );
}
