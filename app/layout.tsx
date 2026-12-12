import type { Metadata } from 'next';
import Script from 'next/script';
import { Plus_Jakarta_Sans, Source_Serif_4 } from 'next/font/google';
import './globals.css';
import { AppProviders } from '@/components/ThemeAndProviders';
import { KissFmPlayer } from '@/components/KissFmPlayer';
import { getSiteSettings } from '@/src/lib/content';
import { getCanonicalBaseUrl } from '@/src/lib/slugify';

const sourceSerif = Source_Serif_4({
  subsets: ['latin', 'latin-ext'],
  weight: ['600', '700'],
  display: 'swap',
  variable: '--font-serif',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '600'],
  display: 'swap',
  variable: '--font-sans',
});

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const baseUrl = getCanonicalBaseUrl(settings.siteUrl);
  const googleVer = settings.googleSiteVerification || '';
  const bingVer = settings.bingSiteVerification || '';

  return {
    metadataBase: new URL(baseUrl),
    title: {
      default: 'Dolj24 | Știri locale din Craiova și județul Dolj',
      template: '%s | Dolj24',
    },
    description:
      'Dolj24 – portal de știri locale din Craiova și județul Dolj: administrație, economie, sport Universitatea Craiova, vreme, curs BNR și preț aur azi.',
    alternates: {
      canonical: `${baseUrl}/`,
      types: {
        'application/rss+xml': `${baseUrl}/rss.xml`,
      },
    },
    openGraph: {
      type: 'website',
      locale: 'ro_RO',
      siteName: 'Dolj24',
      title: 'Dolj24 | Știri locale din Craiova și județul Dolj',
      description:
        'Știri verificate din Craiova, Calafat, Băilești, Filiași și tot județul Dolj, plus curs BNR, prețul aurului și prognoza meteo.',
      url: `${baseUrl}/`,
      images: [
        {
          url: `${baseUrl}/media/dolj-craiova-center.jpg`,
          width: 1280,
          height: 720,
          alt: 'Centrul istoric al Craiovei — Dolj24',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Dolj24 | Știri locale din Craiova și județul Dolj',
      description:
        'Portal de jurnalism local din Craiova și județul Dolj: actualitate, sport, curs BNR, prețul aurului și vremea.',
      images: [`${baseUrl}/media/dolj-craiova-center.jpg`],
    },
    verification: {
      google: googleVer || undefined,
      other: bingVer ? { 'msvalidate.01': bingVer } : undefined,
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settings = await getSiteSettings();
  const ga4Id = settings.ga4MeasurementId || '';

  const themeInitScript = `(function(){try{var t=localStorage.getItem('dolj_stiri_theme');if(t==='intunecata'||t==='oceanica'||t==='naturala'||t==='aurie'){document.documentElement.dataset.theme=t;}}catch(e){}})();`;

  return (
    <html
      lang="ro"
      data-theme={settings.defaultTheme || 'intunecata'}
      data-scroll-behavior="smooth"
      className={`${sourceSerif.variable} ${plusJakarta.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen antialiased">
        <Script id="dolj-theme-init" strategy="beforeInteractive">
          {themeInitScript}
        </Script>
        <AppProviders
          defaultTheme={settings.defaultTheme || 'intunecata'}
          ga4MeasurementId={ga4Id}
        >
          {children}
          <KissFmPlayer />
        </AppProviders>
      </body>
    </html>
  );
}
