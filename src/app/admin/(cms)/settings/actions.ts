'use server';

import { db } from '@/lib/db';
import { siteSettingsSchema } from '@/lib/content';
import { actor, audit, guarded, revalidateSite, type ActionState } from '@/lib/admin/guard';
import { str, ValidationError } from '@/lib/admin/forms';

const NETWORKS = ['facebook', 'instagram', 'youtube', 'x', 'linkedin', 'tiktok', 'rss'] as const;

export async function saveSettings(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await actor('ADMIN');
    const badgeImage = str(fd, 'badgeImage');
    const value = {
      name: { en: str(fd, 'nameEn'), sw: str(fd, 'nameSw') || undefined },
      logo: str(fd, 'logo'),
      logoAlt: str(fd, 'logoAlt') || 'State University of Zanzibar',
      defaultBanner: str(fd, 'defaultBanner') || undefined,
      badge: badgeImage
        ? { label: { en: str(fd, 'badgeLabelEn'), sw: str(fd, 'badgeLabelSw') || undefined }, image: badgeImage, href: str(fd, 'badgeHref') || undefined }
        : undefined,
      contact: {
        name: str(fd, 'contactName'),
        address: str(fd, 'contactAddress').split('\n').map((l) => l.trim()).filter(Boolean),
        phone: str(fd, 'contactPhone') || undefined,
        email: str(fd, 'contactEmail') || undefined,
      },
      socials: NETWORKS.map((network) => ({ network, url: str(fd, `social_${network}`) })).filter((s) => s.url),
      footerLogos: [0, 1, 2, 3, 4, 5]
        .map((i) => ({ image: str(fd, `footerLogo${i}`), alt: str(fd, `footerLogoAlt${i}`), href: str(fd, `footerLogoHref${i}`) }))
        .filter((l) => l.image && l.href),
    };
    if (!value.name.en) throw new ValidationError('The university name is required.');
    if (!value.logo) throw new ValidationError('Please choose a logo.');
    for (const s of value.socials) if (!/^https:\/\//.test(s.url)) throw new ValidationError(`The ${s.network} link must start with https://`);

    const parsed = siteSettingsSchema.safeParse(value);
    if (!parsed.success) throw new ValidationError(`Invalid settings: ${parsed.error.issues[0].path.join('.')} ${parsed.error.issues[0].message}`);
    await db.setting.upsert({ where: { key: 'site' }, update: { value: parsed.data }, create: { key: 'site', value: parsed.data } });
    await audit(user, 'settings.update', 'Setting', 'site');
    revalidateSite();
    return { ok: 'Settings saved.' };
  });
}
