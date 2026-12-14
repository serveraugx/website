import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CalendarDays, MapPin } from 'lucide-react';
import { db } from '@/lib/db';
import { cleanHtml } from '@/lib/content';
import { isLocale, pick, type Locale } from '@/lib/i18n';
import { cn } from '@/utils/helpers';
import InnerPage from '@/components/site/InnerPage';

export const revalidate = 300;

type Props = { params: { locale: string }; searchParams: { past?: string } };

const label = (locale: Locale) =>
  locale === 'sw'
    ? { title: 'Kalenda ya Matukio', upcoming: 'Yajayo', past: 'Yaliyopita', none: 'Hakuna matukio.', noUpcoming: 'Hakuna matukio yaliyopangwa kwa sasa. Haya ni matukio ya hivi karibuni:' }
    : { title: 'Events Calendar', upcoming: 'Upcoming', past: 'Past', none: 'No events.', noUpcoming: 'No upcoming events are scheduled at the moment. These are the most recent events:' };

export function generateMetadata({ params }: Props): Metadata {
  return { title: isLocale(params.locale) ? label(params.locale).title : 'Events' };
}

function dateRange(start: Date, end: Date | null, allDay: boolean, locale: Locale) {
  const tz = 'Africa/Dar_es_Salaam';
  const lang = locale === 'sw' ? 'sw-TZ' : 'en-GB';
  const day = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', year: 'numeric', timeZone: tz });
  const time = new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit', timeZone: tz });
  if (!end || day.format(start) === day.format(end)) {
    return allDay ? day.format(start) : `${day.format(start)}, ${time.format(start)}${end ? `–${time.format(end)}` : ''}`;
  }
  return allDay ? `${day.format(start)} – ${day.format(end)}` : `${day.format(start)}, ${time.format(start)} – ${day.format(end)}, ${time.format(end)}`;
}

export default async function EventsPage({ params, searchParams }: Props) {
  if (!isLocale(params.locale)) notFound();
  const locale = params.locale;
  const t = label(locale);
  const past = searchParams.past === '1';
  const now = new Date();

  const events = await db.event.findMany({
    where: {
      status: 'PUBLISHED',
      ...(past
        ? { OR: [{ endsAt: { lt: now } }, { endsAt: null, startsAt: { lt: now } }] }
        : { OR: [{ endsAt: { gte: now } }, { endsAt: null, startsAt: { gte: now } }] }),
    },
    orderBy: { startsAt: past ? 'desc' : 'asc' },
    take: 60,
  });
  // Nothing scheduled: show the latest past events instead of an empty page.
  const fallback =
    !past && events.length === 0
      ? await db.event.findMany({ where: { status: 'PUBLISHED', startsAt: { lt: now } }, orderBy: { startsAt: 'desc' }, take: 10 })
      : [];
  const list = events.length ? events : fallback;

  return (
    <InnerPage locale={locale} crumbs={[{ label: t.title }]}>
      <div className="inner-frame-text pb-8 lg:pb-10">
        <header className="mb-8">
          <span className="kicker">{locale === 'sw' ? 'Tarehe na Matukio' : 'Dates & Events'}</span>
          <h1 className="section-title">{t.title}</h1>
        </header>
        <div className="flex gap-1 border-b border-line">
          {[
            { active: !past, label: t.upcoming, href: `/${locale}/events` },
            { active: past, label: t.past, href: `/${locale}/events?past=1` },
          ].map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={tab.active ? 'page' : undefined}
              className={cn(
                '-mb-px border-b-2 px-4 py-2 font-semibold',
                tab.active ? 'border-brand text-brand' : 'border-transparent text-ink hover:text-brand',
              )}
            >
              {tab.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="inner-frame-text pt-2">
        {list.length === 0 && <p className="text-ink-muted">{t.none}</p>}
        {fallback.length > 0 && <p className="mb-4 border-l-4 border-brand bg-surface px-4 py-3 text-sm">{t.noUpcoming}</p>}
        <ul className="space-y-4">
          {list.map((ev) => {
            const body = pick(ev, 'body', locale);
            return (
              <li key={ev.id} className="border-l-4 border-brand bg-surface p-6">
                <p className="mb-1 flex items-center gap-2 text-sm text-ink-muted">
                  <CalendarDays className="h-4 w-4" aria-hidden /> {dateRange(ev.startsAt, ev.endsAt, ev.allDay, locale)}
                </p>
                <h2 className="text-lg font-semibold text-ink-strong">{pick(ev, 'title', locale)}</h2>
                {ev.location && (
                  <p className="mt-1 flex items-center gap-2 text-sm">
                    <MapPin className="h-4 w-4 text-brand" aria-hidden /> {ev.location}
                  </p>
                )}
                {body && (
                  <details className="mt-2 text-sm">
                    <summary className="cursor-pointer text-brand-dark">{locale === 'sw' ? 'Maelezo' : 'Details'}</summary>
                    <div className="prose-site mt-2" dangerouslySetInnerHTML={{ __html: cleanHtml(body, locale) }} />
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </InnerPage>
  );
}
