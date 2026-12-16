import type { Metadata } from 'next';
import './globals.css';
import Link from 'next/link';
import Header from '@/components/Header';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: { default: 'Boulevard of Cards', template: '%s · Boulevard of Cards' },
  description: 'Topps kartice i kutije za kolekcionare na Balkanu: zvanična prodavnica, izvlačenja, aukcije i razmena.',
  icons: { icon: '/boc-b.png' },
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://boulevard-of-cards.vercel.app'),
  openGraph: {
    type: 'website',
    siteName: 'Boulevard of Cards',
    locale: 'sr_RS',
    images: [{ url: '/og.jpg', width: 1200, height: 630, alt: 'Boulevard of Cards' }],
  },
  twitter: { card: 'summary_large_image', images: ['/og.jpg'] },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: settings } = await supabase
    .from('platform_settings')
    .select('banner_on, banner_text, maintenance')
    .eq('id', 1)
    .single();

  return (
    <html lang="sr-Latn">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600;700;800&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        {settings?.banner_on && settings.banner_text ? <div className="banner">{settings.banner_text}</div> : null}
        {settings?.maintenance ? (
          <div className="banner" style={{ background: 'var(--bc-carbon)' }}>
            Sajt je u održavanju. Porudžbine su privremeno pauzirane.
          </div>
        ) : null}
        <Header />
        <main className="main">{children}</main>
        <footer className="ftr">
          <div className="ftr-in">
            <Link href="/" aria-label="Boulevard of Cards početna">
              <img src="/boc-b.png" alt="Boulevard of Cards" style={{ height: 28 }} />
            </Link>
            <span className="mono" style={{ fontSize: 12 }}>
              Pošta Srbije · Plaćanje pouzećem
            </span>
          </div>
          <div className="ftr-legal">
            <span>© {new Date().getFullYear()} Boulevard of Cards. Sva prava zadržana.</span>
            <span>
              Sadržaj, dizajn i kod sajta zaštićeni su autorskim pravom. Topps i nazivi setova su zaštitni znaci svojih vlasnika.
            </span>
            <span>
              Dizajn i izrada: <b style={{ color: 'var(--bc-line)' }}>Bulevar.IT</b>
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
