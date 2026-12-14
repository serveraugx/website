import { isExternal, localizeHref, pick, type Locale } from '@/lib/i18n';
import type { MenuNode } from '@/lib/content';

/** Menu item already localized on the server; safe to pass to client components. */
export interface NavItem {
  id: number;
  label: string;
  href: string | null;
  external: boolean;
  navRow: number;
  teaser: { image: string | null; title: string; text: string } | null;
  children: NavItem[];
}

export function toNavItems(nodes: MenuNode[], locale: Locale): NavItem[] {
  return nodes.map((node) => {
    const teaserText = pick(node, 'teaserText', locale);
    const teaserTitle = pick(node, 'teaserTitle', locale);
    return {
      id: node.id,
      label: pick(node, 'label', locale),
      href: node.href ? localizeHref(node.href, locale) : null,
      external: node.newTab || isExternal(node.href),
      navRow: node.navRow,
      teaser:
        node.teaserImage || teaserText || teaserTitle
          ? { image: node.teaserImage, title: teaserTitle, text: teaserText }
          : null,
      children: toNavItems(node.children, locale),
    };
  });
}
