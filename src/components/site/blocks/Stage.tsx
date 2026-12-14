import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { localizeHref, tr, type Locale } from '@/lib/i18n';
import type { Block } from '@/lib/blocks/schema';

type StageBlock = Extract<Block, { type: 'stage' }>;

/** Homepage hero: full-width photo, claim box bottom-right, green button hanging below. */
export default function Stage({ block, locale }: { block: StageBlock; locale: Locale }) {
  const claim = (
    <div className="bg-surface p-6 lg:p-8">
      <h2 className="mb-4 text-[1.75rem] leading-tight text-brand lg:text-[1.9rem]">{tr(block.title, locale)}</h2>
      <p className="leading-relaxed text-ink">{tr(block.text, locale)}</p>
    </div>
  );
  const button = (
    <Link
      href={localizeHref(block.href, locale)}
      className="flex items-center justify-between border-l-4 border-brand-dark bg-brand px-6 py-4 font-semibold text-white transition hover:bg-brand-dark"
    >
      {tr(block.buttonLabel, locale)}
      <ArrowRight className="h-5 w-5" aria-hidden />
    </Link>
  );

  return (
    <section className="relative w-full bg-surface">
      {/* Desktop: photo with overlapping claim */}
      <div className="relative hidden h-[520px] overflow-hidden lg:block xl:h-[560px]">
        <Image
          src={block.image}
          alt={block.imageAlt ? tr(block.imageAlt, locale) : ''}
          fill
          priority
          sizes="(min-width: 1025px) 85vw, 100vw"
          className="object-cover"
        />
        {block.credit && (
          <span className="absolute right-0 top-1/3 origin-bottom-right -rotate-90 bg-white/80 px-2 py-0.5 text-[0.65rem] text-ink">
            © {block.credit}
          </span>
        )}
        <div className="absolute inset-x-0 bottom-0">
          <div className="site-container flex justify-end">
            <div className="w-[380px] xl:w-[404px]">{claim}</div>
          </div>
        </div>
      </div>
      <div className="site-container hidden justify-end bg-surface pb-4 lg:flex">
        <div className="w-[380px] xl:w-[404px]">{button}</div>
      </div>

      {/* Mobile: claim only */}
      <div className="site-container pt-4 lg:hidden">
        <div className="[&>div]:px-0">{claim}</div>
        {button}
      </div>
    </section>
  );
}
