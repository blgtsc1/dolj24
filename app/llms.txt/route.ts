import { NextResponse } from 'next/server';
import {
  getCategories,
  getPublishedPages,
  getRealPublishedArticles,
  getSiteSettings,
} from '@/src/lib/content';
import { getCanonicalBaseUrl } from '@/src/lib/slugify';

export const dynamic = 'force-dynamic';

function cleanLine(text: string | undefined, maxLen = 180): string {
  return String(text || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export async function GET() {
  const [articles, categories, pages, settings] = await Promise.all([
    getRealPublishedArticles(),
    getCategories(),
    getPublishedPages(),
    getSiteSettings(),
  ]);

  const baseUrl = getCanonicalBaseUrl(settings.siteUrl);
  const siteName = settings.siteName || 'Dolj24';
  const latest = articles.slice(0, 20);

  const lines: string[] = [
    `# ${siteName}`,
    '',
    `> ${siteName} (${baseUrl}) este portalul de știri locale și informații utile pentru Craiova și județul Dolj, România: actualitate, administrație, economie, sport (Universitatea Craiova), vreme, curs valutar BNR, prețul aurului și alerte locale.`,
    '',
    '## Fluxuri și Indexare',
    `- [Pagina principală](${baseUrl}/): Ultimele știri verificate din Craiova și județul Dolj`,
    `- [Flux RSS 2.0](${baseUrl}/rss.xml): Ultimele 50 de articole publicate`,
    `- [Sitemap XML](${baseUrl}/sitemap.xml): Toate articolele, categoriile și paginile site-ului`,
    `- [Google News Sitemap](${baseUrl}/news-sitemap.xml): Articolele publicate în ultimele 48 de ore`,
    '',
    '## Secțiuni Utilitare Dolj & Craiova',
    `- [Vremea în Craiova](${baseUrl}/vreme/craiova): Prognoza meteo actualizată pe 5 zile`,
    `- [Curs valutar BNR](${baseUrl}/curs-valutar): Cotațiile zilnice oficiale BNR`,
    `- [Prețul aurului azi](${baseUrl}/pret-aur): Evoluția gramului de aur`,
    `- [Alerte Dolj](${baseUrl}/alerte-dolj): Avertizări meteo, trafic și întreruperi în județul Dolj`,
    `- [Util Dolj](${baseUrl}/util-dolj): Informații civice utile și carburanți`,
    `- [Fii Reporter](${baseUrl}/trimite-stire): Trimite o știre sau o fotografie către redacție`,
    `- [Autor — Enache Silviu](${baseUrl}/autor/enache-silviu): Profil editorial și articolele publicate pe ${siteName}`,
    `- [Contact](${baseUrl}/contact): Date de contact ale redacției ${siteName}`,
    '',
  ];

  if (categories.length > 0) {
    lines.push('## Categorii de Știri');
    for (const cat of categories) {
      lines.push(`- [${cleanLine(cat.name, 80)}](${baseUrl}/categorie/${cat.slug})`);
    }
    lines.push('');
  }

  if (latest.length > 0) {
    lines.push('## Ultimele Articole Publicate');
    for (const art of latest) {
      const summary = cleanLine(art.excerpt || art.metaDescription, 160);
      lines.push(
        `- [${cleanLine(art.title, 160)}](${baseUrl}/articol/${art.slug})${summary ? `: ${summary}` : ''}`
      );
    }
    lines.push('');
  }

  const staticPages = pages.filter(
    (p) => !['curs-valutar', 'pret-aur', 'vreme-craiova'].includes(p.slug)
  );
  if (staticPages.length > 0) {
    lines.push('## Pagini Editoriale și Politici');
    for (const p of staticPages) {
      lines.push(`- [${cleanLine(p.title, 120)}](${baseUrl}/pagina/${p.slug})`);
    }
    lines.push('');
  }

  return new NextResponse(lines.join('\n'), {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    },
  });
}
