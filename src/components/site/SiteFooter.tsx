import Image from 'next/image';
import Link from 'next/link';
import { ChevronUp, Facebook, Instagram, Linkedin, Music2, Rss, Twitter, Youtube } from 'lucide-react';
import { getMenu, getSiteSettings } from '@/lib/content';
import { ui, type Locale } from '@/lib/i18n';
import { toNavItems, type NavItem } from './nav-types';

const SOCIAL_ICONS = {
  facebook: Facebook,
  instagram: Instagram,
  youtube: Youtube,
  x: Twitter,
  linkedin: Linkedin,
  tiktok: Music2,
  rss: Rss,
} as const;

function FooterLinks({ items, className }: { items: NavItem[]; className: string }) {
  return (
    <ul className="flex flex-col items-center gap-x-6 gap-y-2 md:flex-row md:flex-wrap md:justify-center">
      {items.map((item) => (
        <li key={item.id}>
          <Link
            href={item.href ?? '#'}
            {...(item.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            className={className}
          >
            {item.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function SiteFooter({ locale }: { locale: Locale }) {
  const t = ui(locale);
  const [settings, footer] = await Promise.all([getSiteSettings(), getMenu('FOOTER')]);
  const items = toNavItems(footer, locale);
  const services = items.filter((i) => i.navRow === 1);
  const legal = items.filter((i) => i.navRow !== 1);
  const { contact } = settings;

  return (
    <>
      <div className="site-frame bg-surface-gray">
        <div className="site-container flex justify-end py-3">
          <a href="#top" className="flex h-9 w-9 items-center justify-center bg-brand text-white hover:bg-brand-dark">
            <ChevronUp className="h-5 w-5" aria-hidden />
            <span className="sr-only">{t.toTop}</span>
          </a>
        </div>
      </div>

      <footer className="site-frame bg-surface-dark pb-14 text-white lg:pb-0">
        {services.length > 0 && (
          <nav aria-label="Services" className="border-b border-white/20 py-5">
            <div className="site-container">
              <FooterLinks items={services} className="text-sm font-semibold text-white hover:underline" />
            </div>
          </nav>
        )}

        <div className="site-container flex flex-col items-center py-10 text-center text-sm leading-relaxed md:items-start md:pl-[45%] md:text-left">
          <address className="not-italic">
            <p className="mb-1 font-semibold">{contact.name}</p>
            {contact.address.map((line) => (
              <p key={line}>{line}</p>
            ))}
            {contact.phone && (
              <p className="mt-1">
                Tel: <a href={`tel:${contact.phone.replace(/\s/g, '')}`} className="hover:underline">{contact.phone}</a>
              </p>
            )}
            {contact.email && (
              <p>
                {t.contact}: <a href={`mailto:${contact.email}`} className="hover:underline">{contact.email}</a>
              </p>
            )}
          </address>

          {settings.socials.length > 0 && (
            <ul className="mt-5 flex gap-3" aria-label={t.followUs}>
              {settings.socials.map((s) => {
                const Icon = SOCIAL_ICONS[s.network];
                return (
                  <li key={s.network}>
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="block hover:text-brand-light">
                      <Icon className="h-5 w-5" aria-hidden />
                      <span className="sr-only">SUZA on {s.network}</span>
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {legal.length > 0 && (
          <nav aria-label="Legal" className="pb-8">
            <div className="site-container">
              <FooterLinks items={legal} className="text-sm text-white/90 hover:underline" />
            </div>
          </nav>
        )}
      </footer>

      {settings.footerLogos.length > 0 && (
        <div className="site-frame bg-surface pb-20 lg:pb-0">
          <ul className="site-container flex flex-wrap items-center justify-center gap-x-14 gap-y-6 py-10">
            {settings.footerLogos.map((logo) => (
              <li key={logo.href}>
                <a href={logo.href} target="_blank" rel="noopener noreferrer">
                  <Image src={logo.image} alt={logo.alt} width={140} height={80} className="h-16 w-auto object-contain" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
