import { redirect } from 'next/navigation';
import { DEFAULT_LOCALE } from '@/lib/i18n';

// Old WordPress links (/?page_id=...) are redirected in middleware before reaching this page.
export default function RootPage() {
  redirect(`/${DEFAULT_LOCALE}`);
}
