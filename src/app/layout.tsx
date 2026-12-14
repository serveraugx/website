import type { Metadata } from 'next';
import localFont from 'next/font/local';
import '@/styles/globals.css';

// Inter (variable, latin subset) is self-hosted: no request to Google at build or view time.
const inter = localFont({
  src: '../fonts/Inter-latin-var.woff2',
  variable: '--font-inter',
  weight: '300 700',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:3000',
  ),
  title: {
    default: 'The State University of Zanzibar (SUZA)',
    template: '%s | SUZA',
  },
  description:
    'The State University of Zanzibar (SUZA) — teaching, research and community service for a prosperous Zanzibar.',
  icons: { icon: '/uploads/legacy/logos-removebg-preview.png' },
};

// Applies the saved contrast preference before first paint (avoids a flash).
const contrastScript = `try{if(localStorage.getItem('contrast')==='high')document.documentElement.dataset.contrast='high'}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: contrastScript }} />
      </head>
      <body className={`${inter.variable} font-sans antialiased`}>{children}</body>
    </html>
  );
}
