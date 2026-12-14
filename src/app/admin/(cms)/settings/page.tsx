import { getSiteSettings } from '@/lib/content';
import { actor } from '@/lib/admin/guard';
import FormShell from '@/components/admin/FormShell';
import { MediaPicker } from '@/components/admin/MediaLibrary';
import { Card, Field, PageHeader, TextArea, TextInput } from '@/components/admin/ui';
import { saveSettings } from './actions';

export const dynamic = 'force-dynamic';

const NETWORKS = [
  ['facebook', 'Facebook'],
  ['instagram', 'Instagram'],
  ['youtube', 'YouTube'],
  ['x', 'X (Twitter)'],
  ['linkedin', 'LinkedIn'],
  ['tiktok', 'TikTok'],
  ['rss', 'RSS feed'],
] as const;

export default async function SettingsAdmin() {
  await actor('ADMIN');
  const s = await getSiteSettings();
  const social = (n: string) => s.socials.find((x) => x.network === n)?.url ?? '';

  return (
    <div>
      <PageHeader title="Site settings" description="Logo, contact details and other information shown on every page." />
      <FormShell action={saveSettings} saveLabel="Save settings">
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="University">
            <div className="space-y-4">
              <Field label="Name (English) *" htmlFor="nameEn">
                <TextInput name="nameEn" defaultValue={s.name.en} required />
              </Field>
              <Field label="Name (Kiswahili)" htmlFor="nameSw">
                <TextInput name="nameSw" defaultValue={s.name.sw ?? ''} />
              </Field>
              <MediaPicker name="logo" label="Logo *" defaultValue={s.logo} hint="Transparent PNG works best." />
              <Field label="Logo description" htmlFor="logoAlt">
                <TextInput name="logoAlt" defaultValue={s.logoAlt} />
              </Field>
              <MediaPicker name="defaultBanner" label="Default banner photo" defaultValue={s.defaultBanner} hint="Used on inner pages without their own banner." />
            </div>
          </Card>

          <Card title="Contact (footer)">
            <div className="space-y-4">
              <Field label="Name" htmlFor="contactName">
                <TextInput name="contactName" defaultValue={s.contact.name} />
              </Field>
              <Field label="Address" hint="One line per row." htmlFor="contactAddress">
                <TextArea name="contactAddress" rows={4} defaultValue={s.contact.address.join('\n')} />
              </Field>
              <Field label="Phone" htmlFor="contactPhone">
                <TextInput name="contactPhone" defaultValue={s.contact.phone ?? ''} />
              </Field>
              <Field label="Email" htmlFor="contactEmail">
                <TextInput type="email" name="contactEmail" defaultValue={s.contact.email ?? ''} />
              </Field>
            </div>
          </Card>

          <Card title="Social media (footer icons)">
            <div className="space-y-3">
              {NETWORKS.map(([key, label]) => (
                <Field key={key} label={label} htmlFor={`social_${key}`}>
                  <TextInput type="url" name={`social_${key}`} defaultValue={social(key)} placeholder="https://…" />
                </Field>
              ))}
            </div>
          </Card>

          <Card title="Header badge (next to the menu)">
            <div className="space-y-4">
              <MediaPicker name="badgeImage" label="Badge image" defaultValue={s.badge?.image} hint="Remove the image to hide the badge." />
              <Field label="Label (English)" htmlFor="badgeLabelEn">
                <TextInput name="badgeLabelEn" defaultValue={s.badge?.label.en ?? ''} />
              </Field>
              <Field label="Label (Kiswahili)" htmlFor="badgeLabelSw">
                <TextInput name="badgeLabelSw" defaultValue={s.badge?.label.sw ?? ''} />
              </Field>
              <Field label="Link" htmlFor="badgeHref">
                <TextInput type="url" name="badgeHref" defaultValue={s.badge?.href ?? ''} placeholder="https://… (optional)" />
              </Field>
            </div>
          </Card>

          <Card title="Partner logos (below the footer)" className="lg:col-span-2">
            <div className="grid gap-6 md:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((i) => {
                const logo = s.footerLogos[i];
                return (
                  <div key={i} className="space-y-2 border border-neutral-200 p-3">
                    <MediaPicker name={`footerLogo${i}`} label={`Logo ${i + 1}`} defaultValue={logo?.image} />
                    <TextInput name={`footerLogoAlt${i}`} defaultValue={logo?.alt ?? ''} placeholder="Organisation name" aria-label={`Logo ${i + 1} name`} />
                    <TextInput type="url" name={`footerLogoHref${i}`} defaultValue={logo?.href ?? ''} placeholder="https://…" aria-label={`Logo ${i + 1} link`} />
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </FormShell>
    </div>
  );
}
