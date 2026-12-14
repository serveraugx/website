import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

// Rendered inside the site layout (header + footer); not-found pages don't receive params, so it's bilingual.
export default function NotFound() {
  return (
    <div className="bg-surface-gray">
      <div className="site-container py-24 lg:pt-40">
        <p className="kicker mb-1">404</p>
        <h1 className="section-title mb-4">Page not found · Ukurasa haupatikani</h1>
        <p className="mb-8 max-w-2xl">
          The page you are looking for does not exist or has moved. Use the menu or search to find it.
          <br />
          Ukurasa unaoutafuta haupo au umehamishwa. Tumia menyu au utafutaji kuupata.
        </p>
        <div className="flex flex-wrap gap-4">
          <Link href="/en" className="btn-primary">
            Home <ArrowRight className="h-5 w-5" aria-hidden />
          </Link>
          <Link href="/sw" className="btn-primary">
            Mwanzo <ArrowRight className="h-5 w-5" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}
