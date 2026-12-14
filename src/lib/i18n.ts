/**
 * Locales and helpers for bilingual (English / Kiswahili) content.
 * Content stores paired fields (titleEn / titleSw); Kiswahili falls back to English.
 */

export const LOCALES = ['en', 'sw'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

/** Localized text inside JSON blocks/settings: { en: '...', sw: '...' } */
export type L10n = { en: string; sw?: string };

export function tr(text: L10n | null | undefined, locale: Locale): string {
  if (!text) return '';
  return (locale === 'sw' && text.sw?.trim()) || text.en;
}

/**
 * Pick a paired column from a database row: pick(page, 'title', 'sw')
 * returns page.titleSw if filled, otherwise page.titleEn.
 */
export function pick<T extends Record<string, unknown>, K extends string>(
  row: T,
  field: K,
  locale: Locale,
): string {
  const en = row[`${field}En`] as string | null | undefined;
  const sw = row[`${field}Sw`] as string | null | undefined;
  return (locale === 'sw' && sw?.trim()) || en || '';
}

/** Prefix internal links with the locale; leave external/mailto/anchor links untouched. */
export function localizeHref(href: string | null | undefined, locale: Locale): string {
  if (!href) return '#';
  if (/^(https?:|mailto:|tel:|#)/i.test(href)) return href;
  if (href.startsWith('/uploads/')) return href;
  const clean = href.startsWith('/') ? href : `/${href}`;
  return clean === '/' ? `/${locale}` : `/${locale}${clean}`;
}

export function isExternal(href: string | null | undefined) {
  return !!href && /^https?:/i.test(href);
}

export function formatDate(date: Date | string, locale: Locale) {
  return new Intl.DateTimeFormat(locale === 'sw' ? 'sw-TZ' : 'en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
    .format(new Date(date))
    .replace(/\//g, '.');
}

const UI = {
  en: {
    languageName: 'English',
    otherLanguage: 'Kiswahili',
    otherLanguageShort: 'SW',
    search: 'Search',
    searchPlaceholder: 'Search the website…',
    contrast: 'Contrast',
    menu: 'Menu',
    close: 'Close',
    mainMenu: 'Main menu',
    toTop: 'To top of page',
    skipToContent: 'Skip to content',
    readMore: 'Read more',
    moreNews: 'More news',
    news: 'News',
    announcements: 'Announcements',
    noResults: 'No results found.',
    resultsFor: 'Results for',
    home: 'Home',
    memberOf: 'Government of Zanzibar',
    playVideo: 'Play video',
    videoConsent: 'This video is hosted on YouTube. By playing it, data is sent to YouTube.',
    published: 'Published',
    attachment: 'Download attachment',
    contact: 'Contact',
    followUs: 'Follow us',
    inThisSection: 'In this section',
    showSubmenu: 'Show submenu for',
    allNews: 'All news',
    allAnnouncements: 'All announcements',
    page: 'Page',
    previous: 'Previous',
    next: 'Next',
    gallery: 'Photo gallery',
    previousPhoto: 'Previous photo',
    nextPhoto: 'Next photo',
    play: 'Play slideshow',
    pause: 'Pause slideshow',
    fullscreen: 'View full screen',
    photo: 'Photo',
    of: 'of',
    openPdf: 'Open',
    downloadPdf: 'Download',
    pdfFallback: 'Your browser cannot show this PDF here. Open it instead:',
  },
  sw: {
    languageName: 'Kiswahili',
    otherLanguage: 'English',
    otherLanguageShort: 'EN',
    search: 'Tafuta',
    searchPlaceholder: 'Tafuta kwenye tovuti…',
    contrast: 'Utofautishaji',
    menu: 'Menyu',
    close: 'Funga',
    mainMenu: 'Menyu kuu',
    toTop: 'Juu ya ukurasa',
    skipToContent: 'Nenda kwenye maudhui',
    readMore: 'Soma zaidi',
    moreNews: 'Habari zaidi',
    news: 'Habari',
    announcements: 'Matangazo',
    noResults: 'Hakuna matokeo.',
    resultsFor: 'Matokeo ya',
    home: 'Mwanzo',
    memberOf: 'Serikali ya Mapinduzi Zanzibar',
    playVideo: 'Cheza video',
    videoConsent: 'Video hii iko YouTube. Ukiicheza, taarifa zitatumwa kwa YouTube.',
    published: 'Imechapishwa',
    attachment: 'Pakua kiambatisho',
    contact: 'Mawasiliano',
    followUs: 'Tufuate',
    inThisSection: 'Katika sehemu hii',
    showSubmenu: 'Onyesha menyu ndogo ya',
    allNews: 'Habari zote',
    allAnnouncements: 'Matangazo yote',
    page: 'Ukurasa',
    previous: 'Iliyotangulia',
    next: 'Inayofuata',
    gallery: 'Picha',
    previousPhoto: 'Picha iliyotangulia',
    nextPhoto: 'Picha inayofuata',
    play: 'Endesha picha',
    pause: 'Simamisha picha',
    fullscreen: 'Tazama skrini nzima',
    photo: 'Picha',
    of: 'kati ya',
    openPdf: 'Fungua',
    downloadPdf: 'Pakua',
    pdfFallback: 'Kivinjari chako hakiwezi kuonyesha PDF hii hapa. Ifungue:',
  },
} as const;

export type UiKey = keyof (typeof UI)['en'];

/** Labels for the photo slideshow component. */
export function galleryLabels(locale: Locale) {
  const t = UI[locale];
  return {
    gallery: t.gallery,
    previous: t.previousPhoto,
    next: t.nextPhoto,
    play: t.play,
    pause: t.pause,
    fullscreen: t.fullscreen,
    close: t.close,
    photo: t.photo,
    of: t.of,
  };
}

export function ui(locale: Locale) {
  return UI[locale];
}
