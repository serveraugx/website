import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-surface-gray px-4 text-center">
      <p className="kicker mb-1">404</p>
      <h1 className="section-title mb-4">Page not found · Ukurasa haupatikani</h1>
      <Link href="/en" className="btn-primary">
        The State University of Zanzibar
      </Link>
    </main>
  );
}
