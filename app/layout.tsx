import type { Metadata } from 'next';
import Script from 'next/script';
import {
  Big_Shoulders,
  Big_Shoulders_Inline,
  Roboto_Slab,
  Work_Sans,
} from 'next/font/google';
import './globals.css';
import { AppProviders } from '@/components/ThemeAndProviders';
import { getSiteSettings } from '@/src/lib/content';
import { getCanonicalBaseUrl } from '@/src/lib/slugify';

const robotoSlab = Roboto_Slab({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '700'],
  display: 'swap',
  variable: '--font-serif',
});

const workSans = Work_Sans({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-sans',
});

const bigShoulders = Big_Shoulders({
  subsets: ['latin', 'latin-ext'],
  weight: ['700', '800'],
  display: 'swap',
  adjustFontFallback: false,
  fallback: ['Arial Narrow', 'sans-serif'],
  variable: '--font-display',
});

const bigShouldersInline = Big_Shoulders_Inline({
  subsets: ['latin', 'latin-ext'],
  weight: ['700', '800', '900'],
  display: 'swap',
  adjustFontFallback: false,
  fallback: ['Arial Narrow', 'Impact', 'sans-serif'],
  variable: '--font-masthead',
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
    robots: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
      googleBot: {
        index: true,
        follow: true,
        'max-image-preview': 'large',
        'max-snippet': -1,
        'max-video-preview': -1,
      },
    },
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

  const initialTheme = 'urban' as const;
  const themeInitScript = `(function(){try{var t=localStorage.getItem('dolj24_theme_v2');if(t==='urban'||t==='intunecata'||t==='oceanica'||t==='naturala'||t==='aurie'){document.documentElement.dataset.theme=t;}}catch(e){}})();`;

  return (
    <html
      lang="ro"
      data-theme={initialTheme}
      data-scroll-behavior="smooth"
      className={`${robotoSlab.variable} ${workSans.variable} ${bigShoulders.variable} ${bigShouldersInline.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen antialiased">
        <Script id="dolj-theme-init" strategy="beforeInteractive">
          {themeInitScript}
        </Script>
        <AppProviders
          defaultTheme={initialTheme}
          ga4MeasurementId={ga4Id}
        >
          {children}
        </AppProviders>
      </body>
    </html>
  );
}
