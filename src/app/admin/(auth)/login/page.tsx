import type { Metadata } from 'next';
import LoginForm from './LoginForm';

export const metadata: Metadata = {
  title: 'Staff Login',
  robots: { index: false, follow: false },
};

export default function LoginPage({ searchParams }: { searchParams: { next?: string } }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-100 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 border-l-4 border-brand pl-4">
          <p className="text-sm font-semibold uppercase tracking-wide text-neutral-500">SUZA CMS</p>
          <h1 className="text-2xl font-bold text-neutral-900">Staff login</h1>
        </div>
        <div className="bg-white p-6 shadow-sm">
          <LoginForm next={searchParams.next} />
        </div>
      </div>
    </main>
  );
}
