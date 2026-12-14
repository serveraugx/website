'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Play } from 'lucide-react';

/**
 * Green title panel + photo with a play button. The YouTube iframe (privacy-enhanced
 * domain) only loads after the visitor clicks, like the reference site's consent step.
 */
export default function VideoBlock({
  title,
  image,
  youtubeId,
  logo,
  playLabel,
  consentText,
}: {
  title: string;
  image: string;
  youtubeId: string;
  logo: string;
  playLabel: string;
  consentText: string;
}) {
  const [playing, setPlaying] = useState(false);

  if (playing) {
    return (
      <div className="relative aspect-video w-full bg-black">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0`}
          title={title}
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 h-full w-full"
        />
      </div>
    );
  }

  return (
    <div className="grid overflow-hidden md:grid-cols-[46%_54%]">
      <div className="relative flex flex-col justify-between gap-10 bg-gradient-to-br from-[#76ad12] to-brand p-6 text-white lg:p-8">
        <div className="flex items-center gap-3">
          <span className="rounded-full bg-white p-1.5">
            <Image src={logo} alt="" width={56} height={48} className="h-12 w-auto" />
          </span>
          <span className="text-lg leading-tight lg:text-2xl">
            The State University
            <br />
            of Zanzibar
          </span>
        </div>
        <p className="text-3xl font-bold leading-tight lg:text-5xl">{title}</p>
      </div>
      <div className="relative min-h-[260px] md:min-h-[420px]">
        <Image src={image} alt="" fill sizes="(min-width: 768px) 54vw, 100vw" className="object-cover" />
        <button
          type="button"
          onClick={() => setPlaying(true)}
          title={consentText}
          className="absolute left-0 top-1/2 flex h-14 w-14 -translate-y-1/2 items-center justify-center border-2 border-white bg-brand text-white transition hover:bg-brand-dark md:-translate-x-1/2"
        >
          <Play className="h-6 w-6 fill-current" aria-hidden />
          <span className="sr-only">{playLabel}</span>
        </button>
      </div>
      <p className="bg-surface-gray px-4 py-2 text-xs text-ink-muted md:col-span-2">{consentText}</p>
    </div>
  );
}
