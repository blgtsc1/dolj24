/**
 * Dolj24 — Conținut editorial inițial semnat de SILVIU
 * Folosit ca bază editorială și sincronizabil direct în Firestore din panoul Admin.
 */

export type ThemeId = 'urban' | 'intunecata' | 'oceanica' | 'naturala' | 'aurie';

export interface ArticleRecord {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  category: string;
  categorySlug: string;
  tags: string[];
  coverImageUrl: string;
  coverImageAlt: string;
  coverImageWidth: number;
  coverImageHeight: number;
  authorName: string;
  status: 'draft' | 'published' | 'scheduled';
  publishedAt: string;
  updatedAt: string;
  commentsEnabled: boolean;
  metaTitle?: string;
  metaDescription?: string;
  videoUrl?: string;
  videoType?: 'youtube' | 'mp4' | 'hls' | 'embed';
  sourceUrl?: string;
  views24h: number;
  viewsTotal: number;
}

export interface CategoryRecord {
  id: string;
  slug: string;
  name: string;
  intro: string;
  metaTitle?: string;
  metaDescription?: string;
  order: number;
  visible: boolean;
}

export interface PageRecord {
  id: string;
  slug: string;
  title: string;
  body: string;
  metaTitle?: string;
  metaDescription?: string;
  status: 'draft' | 'published';
  updatedAt: string;
}

export interface NavItemRecord {
  id: string;
  label: string;
  href: string;
  order: number;
  visible: boolean;
  location: 'header' | 'footer';
}

export interface TickerMessageRecord {
  id: string;
  text: string;
  href?: string;
  order: number;
  active: boolean;
}

export interface SiteSettingsRecord {
  siteName: string;
  siteUrl: string;
  tagline: string;
  defaultTheme: ThemeId;
  footerText: string;
  popupTitle: string;
  popupText: string;
  popupDelaySeconds: number;
  popupEnabled: boolean;
  pushEnabled: boolean;
  pushAutoOnPublish: boolean;
  contactEmail: string;
  socialFacebook: string;
  socialInstagram: string;
  socialYoutube: string;
  googleSiteVerification: string;
  bingSiteVerification: string;
  ga4MeasurementId: string;
  updatedAt: string;
}

export interface PushNotificationRecord {
  id: string;
  title: string;
  body: string;
  url: string;
  imageUrl?: string;
  articleSlug?: string;
  autoTriggered?: boolean;
  createdAt: string;
}

export interface SportMatch {
  id: string;
  competition: 'Liga 1' | 'Tenis ATP/WTA';
  homeTeam: string;
  awayTeam: string;
  score: string;
  status: string;
  dateLabel: string;
  isCraiova?: boolean;
}

export interface LeagueStandingRow {
  pos: number;
  team: string;
  played: number;
  points: number;
  goalDiff: string;
  isCraiova?: boolean;
}

export interface SportsDataProvider {
  getMatches(): Promise<SportMatch[]>;
  getLiga1Standings(): Promise<LeagueStandingRow[]>;
}

export const DEMO_SETTINGS: SiteSettingsRecord = {
  siteName: 'Dolj24',
  siteUrl: 'https://dolj24.com',
  tagline: 'Jurnalism independent pentru Craiova și județul Dolj',
  defaultTheme: 'urban',
  footerText:
    'Dolj24 este publicația locală independentă dedicată cetățenilor din Craiova, Calafat, Băilești, Filiași, Segarcea, Bechet și comunelor județului Dolj.',
  popupTitle: 'Știrile dimineții din Dolj, direct pe email',
  popupText: 'Primește cele mai importante știri din Dolj în fiecare dimineață',
  popupDelaySeconds: 5,
  popupEnabled: true,
  pushEnabled: true,
  pushAutoOnPublish: true,
  contactEmail: 'redactia@dolj24.com',
  socialFacebook: 'https://web.facebook.com/profile.php?id=61597470661104&locale=ro_RO',
  socialInstagram: '',
  socialYoutube: '',
  googleSiteVerification: '',
  bingSiteVerification: '',
  ga4MeasurementId: '',
  updatedAt: '2026-12-10T08:00:00.000Z',
};

export const DEMO_CATEGORIES: CategoryRecord[] = [
  {
    id: 'ultima-ora',
    slug: 'ultima-ora',
    name: 'Ultima oră',
    intro:
      'Cele mai recente informații verificate din Craiova și județul Dolj, actualizate pe parcursul întregii zile de redacția Dolj24.',
    order: 1,
    visible: true,
  },
  {
    id: 'local',
    slug: 'local',
    name: 'Local',
    intro:
      'Reportaje, investiții publice, trafic și decizii administrative din Craiova, Calafat, Băilești, Filiași, Segarcea, Bechet și satele din Dolj.',
    order: 2,
    visible: true,
  },
  {
    id: 'politica',
    slug: 'politica',
    name: 'Politică',
    intro:
      'Hotărâri ale Consiliului Județean Dolj, dezbateri din Consiliul Local Craiova și inițiativele parlamentarilor de Dolj.',
    order: 3,
    visible: true,
  },
  {
    id: 'economie',
    slug: 'economie',
    name: 'Economie',
    intro:
      'Mediul de afaceri din Oltenia, porturile dunărene Calafat și Bechet, agricultura din Dolj, piața muncii și cursul valutar BNR.',
    order: 4,
    visible: true,
  },
  {
    id: 'sport',
    slug: 'sport',
    name: 'Sport',
    intro:
      'Totul despre Universitatea Craiova în Liga 1, handbal, baschet, tenis și competițiile sportive din județul Dolj.',
    order: 5,
    visible: true,
  },
  {
    id: 'cultura',
    slug: 'cultura',
    name: 'Cultură',
    intro:
      'Spectacole la Teatrul Național Marin Sorescu, expoziții la Muzeul de Artă Craiova, festivaluri și patrimoniu oltenesc.',
    order: 6,
    visible: true,
  },
  {
    id: 'sanatate',
    slug: 'sanatate',
    name: 'Sănătate',
    intro:
      'Informații utile de la Spitalul Clinic Județean de Urgență Craiova, programe de prevenție, farmacii de gardă și investiții medicale.',
    order: 7,
    visible: true,
  },
  {
    id: 'opinii',
    slug: 'opinii',
    name: 'Opinii',
    intro:
      'Editoriale, analize semnate de jurnaliști și comentatori locali despre direcția de dezvoltare a Craiovei și a județului Dolj.',
    order: 8,
    visible: true,
  },
];

export const DEMO_NAVIGATION: NavItemRecord[] = [
  { id: 'nav-1', label: 'Ultima oră', href: '/categorie/ultima-ora', order: 1, visible: true, location: 'header' },
  { id: 'nav-2', label: 'Local', href: '/categorie/local', order: 2, visible: true, location: 'header' },
  { id: 'nav-3', label: 'Politică', href: '/categorie/politica', order: 3, visible: true, location: 'header' },
  { id: 'nav-4', label: 'Economie', href: '/categorie/economie', order: 4, visible: true, location: 'header' },
  { id: 'nav-5', label: 'Sport', href: '/categorie/sport', order: 5, visible: true, location: 'header' },
  { id: 'nav-6', label: 'Cultură', href: '/categorie/cultura', order: 6, visible: true, location: 'header' },
  { id: 'nav-7', label: 'Sănătate', href: '/categorie/sanatate', order: 7, visible: true, location: 'header' },
  { id: 'nav-8', label: 'Opinii', href: '/categorie/opinii', order: 8, visible: true, location: 'header' },
  { id: 'fnav-1', label: 'Despre noi', href: '/pagina/despre-noi', order: 1, visible: true, location: 'footer' },
  { id: 'fnav-2', label: 'Politica de confidențialitate', href: '/pagina/politica-de-confidentialitate', order: 2, visible: true, location: 'footer' },
  { id: 'fnav-3', label: 'Contact & Redacție', href: '/pagina/contact', order: 3, visible: true, location: 'footer' },
  { id: 'fnav-4', label: 'Termeni și condiții', href: '/pagina/termeni-si-conditii', order: 4, visible: true, location: 'footer' },
];

export const DEMO_TICKER_MESSAGES: TickerMessageRecord[] = [
  {
    id: 'tick-1',
    text: 'Primăria Craiova a aprobat proiectul de modernizare a transportului electric și a pasajului rutier spre Aeroport.',
    href: '/articol/modernizare-transport-electric-craiova-si-coridor-aeroport',
    order: 1,
    active: true,
  },
  {
    id: 'tick-2',
    text: 'Universitatea Craiova pregătește derby-ul de pe Ion Oblemenco — peste 22.000 de bilete vândute.',
    href: '/articol/universitatea-craiova-pregateste-derby-ul-de-pe-ion-oblemenco',
    order: 2,
    active: true,
  },
  {
    id: 'tick-3',
    text: 'Portul Calafat înregistrează o creștere de 18% a volumului de cereale tranzitate pe Dunăre în acest trimestru.',
    href: '/articol/portul-calafat-si-bechet-investitii-noi-pentru-transport-dunare',
    order: 3,
    active: true,
  },
];

const nowIso = new Date().toISOString();
const hoursAgo = (h: number) => new Date(Date.now() - h * 3600 * 1000).toISOString();

export const DEMO_ARTICLES: ArticleRecord[] = [
  {
    id: 'art-craiova-transport',
    slug: 'modernizare-transport-electric-craiova-si-coridor-aeroport',
    title: 'Craiova lansează coridorul verde spre Aeroport: autobuze electrice și stații inteligente',
    excerpt:
      'Municipalitatea din Craiova a semnat contractul de finanțare europeană pentru modernizarea axei est-vest, legând centrul istoric de Aeroportul Internațional Craiova în mai puțin de 18 minute.',
    body: `<p>Primăria Municipiului Craiova a anunțat astăzi demararea lucrărilor pentru noul coridor de mobilitate urbană care va conecta Piața Mihai Viteazul de Aeroportul Internațional Craiova și parcurile industriale din zona de est. Proiectul, finanțat în proporție de 85% din fonduri europene nerambursabile, vizează reducerea timpilor de deplasare și scăderea emisiilor poluante din traficul zilnic.</p>
<h2>Ce schimbări aduce proiectul pentru șoferi și călători</h2>
<p>Pe lângă achiziția a 22 de autobuze electrice articulate cu autonomie extinsă, proiectul prevede amenajarea de benzi dedicate transportului public pe Calea București, 34 de stații dotate cu panouri electronice în timp real și puncte de încărcare rapidă la capetele de linie.</p>
<p>Potrivit direcției tehnice, lucrările vor fi etapizate pe tronsoane de 800 de metri pentru a evita blocajele majore la orele de vârf. Prioritate vor avea intersecțiile din zona Electroputere și girația de la intrarea spre Aeroport.</p>
<h2>Calendarul estimat al lucrărilor</h2>
<p>Primele 10 autobuze electrice urmează să intre în circulație în prima parte a anului viitor, în timp ce modernizarea integrală a sistemului de semaforizare inteligentă este programată să se încheie în 14 luni. Locuitorii din comunele limitrofe, precum Pielești, Cârcea și Teasc, vor beneficia de rute metropolitane corelate cu programul curselor aeriene.</p>`,
    category: 'Local',
    categorySlug: 'local',
    tags: ['Craiova', 'transport public', 'fonduri europene', 'Aeroport Craiova'],
    coverImageUrl: '/media/dolj-craiova-center.jpg',
    coverImageAlt: 'Piața centrală din Craiova la apus, clădiri istorice și fântâna arteziană',
    coverImageWidth: 1408,
    coverImageHeight: 768,
    authorName: 'Enache Silviu',
    status: 'published',
    publishedAt: hoursAgo(3),
    updatedAt: hoursAgo(2),
    commentsEnabled: true,
    metaTitle: 'Coridor verde spre Aeroportul Craiova: autobuze electrice',
    metaDescription:
      'Craiova demarează coridorul verde spre Aeroport cu 22 de autobuze electrice, benzi dedicate și stații inteligente. Vezi calendarul lucrărilor și rutele noi.',
    views24h: 0,
    viewsTotal: 0,
  },
  {
    id: 'art-ucraiova-derby',
    slug: 'universitatea-craiova-pregateste-derby-ul-de-pe-ion-oblemenco',
    title: 'Universitatea Craiova, sold-out aproape complet pe Ion Oblemenco înaintea etapei decisive din Liga 1',
    excerpt:
      'Peste 22.000 de suporteri alb-albaștri și-au asigurat locul în tribune pentru confruntarea de sâmbătă seara. Antrenorul anunță un lot complet și o abordare ofensivă.',
    body: `<p>Atmosfera din Bănie atinge cote maxime înaintea duelului de sâmbătă seara din SuperLiga României. Universitatea Craiova are șansa să urce pe prima poziție a clasamentului în fața unui stadion Ion Oblemenco aproape plin, după ce biletele din Peluza Nord și Tribuna a II-a au fost epuizate încă de joi seară.</p>
<h2>Vești bune din vestiarul alb-albaștrilor</h2>
<p>Staff-ul medical al clubului a confirmat revenirea completă a jucătorilor care acuzaseră ușoare oboseli musculare după etapa anterioară. La conferința de presă oficială, tehnicianul oltenilor a subliniat importanța disciplinei tactice în primele 30 de minute și a cerut sprijinul necondiționat al tribunelor.</p>
<h2>Măsuri speciale de acces și transport</h2>
<p>RAT Craiova va suplimenta liniile de tramvai și autobuz spre zona stadionului cu două ore înainte de fluierul de start, iar porțile arenei se vor deschide la ora 18:30. Organizatorii recomandă suporterilor să ajungă din timp pentru a evita aglomerația la turnicheți.</p>`,
    category: 'Sport',
    categorySlug: 'sport',
    tags: ['Universitatea Craiova', 'Liga 1', 'Ion Oblemenco', 'fotbal'],
    coverImageUrl: '/media/dolj-stadium-match.jpg',
    coverImageAlt: 'Stadion de fotbal plin cu suporteri în culorile alb-albastru pe nocturnă în Craiova',
    coverImageWidth: 1408,
    coverImageHeight: 768,
    authorName: 'Enache Silviu',
    status: 'published',
    publishedAt: hoursAgo(6),
    updatedAt: hoursAgo(5),
    commentsEnabled: true,
    metaTitle: 'Universitatea Craiova: peste 22.000 de fani pe Oblemenco',
    metaDescription:
      'Stadionul Ion Oblemenco se apropie de sold-out pentru meciul Universității Craiova din Liga 1. Află noutățile din lot, ora accesului și transportul suplimentat.',
    views24h: 0,
    viewsTotal: 0,
  },
  {
    id: 'art-calafat-bechet-dunare',
    slug: 'portul-calafat-si-bechet-investitii-noi-pentru-transport-dunare',
    title: 'Porturile Calafat și Bechet primesc finanțare pentru modernizarea danelor de cereale și containere',
    excerpt:
      'Exportatorii din județul Dolj vor beneficia de terminale automatizate de încărcare pe Dunăre, reducând costurile logistice cu până la 20% pentru producătorii agricoli.',
    body: `<p>Infrastructura portuară din sudul județului Dolj intră într-o nouă etapă de modernizare. Autoritățile portuare și operatorii logistici din Calafat și Bechet au confirmat demararea lucrărilor de dragare, consolidare a cheiurilor și instalare a unor benzi de încărcare de mare capacitate pentru cereale și mărfuri containerizate.</p>
<h2>Impact direct pentru fermierii din Băilești, Calafat și Segarcea</h2>
<p>Transportul fluvial pe Dunăre rămâne cea mai eficientă alternativă la transportul rutier greu pentru recoltele din Câmpia Olteniei. Odată cu dublarea capacității de depozitare temporară din portul Calafat, timpii de așteptare ai camioanelor în sezonul de recoltare se vor reduce semnificativ.</p>
<p>În paralel, la Bechet se analizează extinderea conexiunii de feribot cu malul bulgăresc și digitalizarea formalităților vamale pentru transportatorii de marfă.</p>`,
    category: 'Economie',
    categorySlug: 'economie',
    tags: ['Calafat', 'Bechet', 'Dunăre', 'economie Dolj', 'exporturi'],
    coverImageUrl: '/media/dolj-danube-port.jpg',
    coverImageAlt: 'Podul peste Dunăre și portul comercial Calafat în zorii dimineții',
    coverImageWidth: 1408,
    coverImageHeight: 768,
    authorName: 'Enache Silviu',
    status: 'published',
    publishedAt: hoursAgo(9),
    updatedAt: hoursAgo(8),
    commentsEnabled: true,
    metaTitle: 'Investiții în porturile Calafat și Bechet de la Dunăre',
    metaDescription:
      'Porturile Calafat și Bechet din Dolj se modernizează cu dane noi pentru cereale și containere. Află cum scad costurile logistice pentru fermierii olteni.',
    views24h: 0,
    viewsTotal: 0,
  },
  {
    id: 'art-irigatii-bailesti-segarcea',
    slug: 'sisteme-irigatii-modernizate-bailesti-segarcea-filiasi',
    title: 'Peste 18.000 de hectare din zona Băilești – Segarcea intră în noul program de irigații modernizate',
    excerpt:
      'Fermierii din sudul Doljului au depus proiecte pentru reabilitarea canalelor principale și stațiilor de pompare cu panouri fotovoltaice pentru reducerea costurilor la energie.',
    body: `<p>Organizațiile utilizatorilor de apă pentru irigații din Băilești, Segarcea și comunele învecinate au semnat contractele de reabilitare pentru trei sisteme majore de aducțiune. Măsura vine după veri consecutive cu deficit sever de umiditate în sol în Câmpia Olteniei.</p>
<h2>Energie solară pentru stațiile de pompare</h2>
<p>Noutatea absolută a investiției o reprezintă integrarea parcurilor fotovoltaice locale lângă stațiile de punere sub presiune, ceea ce permite scăderea facturii la electricitate pentru fermieri cu aproximativ 35% pe durata campaniei agricole de vară.</p>
<p>Specialiștii Direcției Agricole Dolj estimează că producția medie la hectar pentru porumb și floarea-soarelui ar putea crește cu peste 40% în fermele racordate la noua rețea.</p>`,
    category: 'Economie',
    categorySlug: 'economie',
    tags: ['Băilești', 'Segarcea', 'agricultură', 'irigații Dolj'],
    coverImageUrl: '/media/dolj-agriculture-oltenia.jpg',
    coverImageAlt: 'Câmpuri agricole cu instalație modernă de irigații la răsărit în județul Dolj',
    coverImageWidth: 1408,
    coverImageHeight: 768,
    authorName: 'Enache Silviu',
    status: 'published',
    publishedAt: hoursAgo(14),
    updatedAt: hoursAgo(14),
    commentsEnabled: true,
    metaTitle: 'Irigații modernizate pe 18.000 ha în Băilești și Segarcea',
    metaDescription:
      'Fermierii din Băilești și Segarcea modernizează sistemele de irigații cu stații alimentate solar pe 18.000 de hectare. Vezi impactul asupra recoltelor din Dolj.',
    views24h: 0,
    viewsTotal: 0,
  },
  {
    id: 'art-cultura-craiova-stagiune',
    slug: 'stagiune-noua-teatrul-national-si-muzeul-de-arta-craiova',
    title: 'Stagiunea de iarnă la Craiova: premiere la Teatrul Național și expoziție dedicată lui Brâncuși',
    excerpt:
      'Instituțiile culturale din Bănie anunță un program bogat pentru următoarele săptămâni, cu tururi ghidate nocturne la Palatul Jean Mihail și reduceri pentru elevi și studenți.',
    body: `<p>Viața culturală din Craiova pregătește un final de an plin de evenimente. Muzeul de Artă Craiova deschide o expoziție temporară care pune în dialog lucrările de tinerețe ale lui Constantin Brâncuși cu sculptura contemporană românească, în timp ce Teatrul Național „Marin Sorescu” prezintă două premiere pe scena mare.</p>
<h2>Program extins în weekend și tururi educaționale</h2>
<p>Organizatorii au anunțat program extins până la ora 20:00 în zilele de vineri și sâmbătă, precum și ateliere gratuite dedicate elevilor din liceele craiovene și din orașele județului Dolj — Filiași, Băilești și Calafat.</p>`,
    category: 'Cultură',
    categorySlug: 'cultura',
    tags: ['Craiova', 'Brâncuși', 'Teatrul Național', 'cultură'],
    coverImageUrl: '/media/dolj-culture-theater.jpg',
    coverImageAlt: 'Sală istorică de muzeu de artă și teatru din Craiova cu coloane clasice',
    coverImageWidth: 1408,
    coverImageHeight: 768,
    authorName: 'Enache Silviu',
    status: 'published',
    publishedAt: hoursAgo(20),
    updatedAt: hoursAgo(19),
    commentsEnabled: true,
    metaTitle: 'Premiere la Teatrul Național și expoziție Brâncuși Craiova',
    metaDescription:
      'Descoperă programul de iarnă al Teatrului Național Marin Sorescu și expoziția dedicată lui Brâncuși la Muzeul de Artă Craiova, cu tururi ghidate în weekend.',
    views24h: 0,
    viewsTotal: 0,
  },
  {
    id: 'art-spital-craiova-imagistica',
    slug: 'sectie-noua-imagistica-spitalul-judetean-craiova',
    title: 'Spitalul Județean de Urgență Craiova inaugurează un nou centru de imagistică RMN și CT',
    excerpt:
      'Pacienții din întreg județul Dolj și Oltenia vor beneficia de investigații de înaltă rezoluție cu timpi de așteptare reduși la jumătate în regim de ambulatoriu.',
    body: `<p>Spitalul Clinic Județean de Urgență Craiova a pus în funcțiune două echipamente de ultimă generație — un aparat RMN de 3 Tesla și un computer tomograf multi-slice — achiziționate prin programul de dotare a unităților sanitare regionale.</p>
<h2>Programări online și reducerea listelor de așteptare</h2>
<p>Conducerea unității medicale a precizat că pacienții asigurați cu bilet de trimitere de la medicul specialist se pot programa atât telefonic, cât și prin portalul online al spitalului. Echipamentele vor deservi atât urgențele majore, cât și cazurile cronice din Craiova, Filiași, Bechet și restul județului.</p>`,
    category: 'Sănătate',
    categorySlug: 'sanatate',
    tags: ['Spitalul Județean Craiova', 'sănătate', 'RMN', 'Oltenia'],
    coverImageUrl: '/media/dolj-hospital-health.jpg',
    coverImageAlt: 'Aripa modernă a unui spital clinic județean în lumina dimineții',
    coverImageWidth: 1408,
    coverImageHeight: 768,
    authorName: 'Enache Silviu',
    status: 'published',
    publishedAt: hoursAgo(26),
    updatedAt: hoursAgo(25),
    commentsEnabled: true,
    metaTitle: 'Centru nou de imagistică RMN și CT la Spitalul Craiova',
    metaDescription:
      'Spitalul Clinic Județean Craiova inaugurează un centru modern de imagistică RMN 3T și CT. Află cum se fac programările pentru pacienții din județul Dolj.',
    views24h: 0,
    viewsTotal: 0,
  },
  {
    id: 'art-filiasi-centura-politica',
    slug: 'consiliul-judetean-dolj-buget-drumuri-filiasi-teasc',
    title: 'Consiliul Județean Dolj alocă fonduri suplimentare pentru reabilitarea drumurilor spre Filiași și Teasc',
    excerpt:
      'Aleșii județeni au votat rectificarea bugetară destinată modernizării tronsoanelor județene cu trafic intens și amenajării de piste de biciclete în comunele periurbane.',
    body: `<p>În ședința ordinară a Consiliului Județean Dolj au fost aprobate alocările financiare pentru continuarea lucrărilor de asfaltare și consolidare pe drumurile județene care leagă Craiova de Filiași, Teasc, Bratovoești și Segarcea.</p>
<h2>Transparență privind termenele de execuție</h2>
<p>Reprezentanții administrației județene au anunțat publicarea lunară a stadiului fizic al fiecărui șantier, astfel încât locuitorii să poată urmări evoluția lucrărilor și eventualele devieri temporare de circulație.</p>`,
    category: 'Politică',
    categorySlug: 'politica',
    tags: ['Consiliul Județean Dolj', 'Filiași', 'Teasc', 'drumuri județene'],
    coverImageUrl: '/media/dolj-craiova-center.jpg',
    coverImageAlt: 'Centrul administrativ din Craiova, județul Dolj',
    coverImageWidth: 1408,
    coverImageHeight: 768,
    authorName: 'Enache Silviu',
    status: 'published',
    publishedAt: hoursAgo(32),
    updatedAt: hoursAgo(30),
    commentsEnabled: true,
    metaTitle: 'Fonduri CJ Dolj pentru drumurile spre Filiași și Teasc',
    metaDescription:
      'Consiliul Județean Dolj a aprobat fonduri suplimentare pentru reabilitarea drumurilor spre Filiași, Teasc și Segarcea. Vezi proiectele și termenele.',
    views24h: 0,
    viewsTotal: 0,
  },
  {
    id: 'art-opinie-dezvoltare-dolj',
    slug: 'editorial-de-ce-infrastructura-metropolitana-decide-viitorul-craiovei',
    title: 'Editorial: De ce legătura rapidă cu comunele din jur decide viitorul economic al Craiovei',
    excerpt:
      'Creșterea demografică din zona metropolitană cere transport integrat, școli noi și planificare comună între municipiu și localitățile limitrofe din Dolj.',
    body: `<p>În ultimul deceniu, harta demografică a județului Dolj s-a schimbat vizibil. Mii de familii tinere s-au mutat în comunele din imediata vecinătate a Craiovei, dar lucrează, studiază și accesează servicii zilnic în municipiu.</p>
<h2>Dincolo de limitele administrative</h2>
<p>Fără un bilet unic metropolitan, fără benzi dedicate și fără sincronizarea investițiilor în apă, canalizare și educație, traficul de la intrările în oraș va rămâne principala frână a calității vieții. Soluția stă în proiecte comune, finanțate integrat la nivelul întregii zone metropolitane Craiova.</p>`,
    category: 'Opinii',
    categorySlug: 'opinii',
    tags: ['editorial', 'Craiova', 'zonă metropolitană', 'opinii Dolj'],
    coverImageUrl: '/media/dolj-danube-port.jpg',
    coverImageAlt: 'Infrastructură regională în județul Dolj',
    coverImageWidth: 1408,
    coverImageHeight: 768,
    authorName: 'Enache Silviu',
    status: 'published',
    publishedAt: hoursAgo(40),
    updatedAt: hoursAgo(39),
    commentsEnabled: true,
    metaTitle: 'Editorial: Infrastructura metropolitană a Craiovei',
    metaDescription:
      'Analiză editorială Dolj24 despre nevoia de transport metropolitan integrat și investiții comune între Craiova și comunele limitrofe din județul Dolj.',
    views24h: 0,
    viewsTotal: 0,
  },
];

export const DEMO_PAGES: PageRecord[] = [
  {
    id: 'despre-noi',
    slug: 'despre-noi',
    title: 'Despre noi — Redacția Dolj24',
    metaTitle: 'Despre noi — Redacția și politica editorială',
    metaDescription:
      'Cunoaște echipa redacțională Dolj24, politica noastră editorială, principiile de verificare a surselor și datele de contact din Craiova.',
    status: 'published',
    updatedAt: '2026-12-08T10:00:00.000Z',
    body: `<p><strong>Dolj24</strong> este o publicație locală independentă dedicată informării corecte, rapide și echilibrate a cetățenilor din Craiova, Calafat, Băilești, Filiași, Segarcea, Bechet și toate comunele județului Dolj.</p>
<h2>Echipa redacțională</h2>
<ul>
<li><strong><a href="/autor/enache-silviu">Enache Silviu</a></strong> — Fondator & Redactor-șef, Știri locale Craiova, Dolj & Sport</li>
<li><strong>Redacția Dolj24</strong> — Economie, Cultură, Sănătate & Comunitate Dolj</li>
</ul>
<h2>Politica editorială, corecturi și verificarea surselor</h2>
<p>Fiecare articol publicat pe Dolj24 se bazează pe surse oficiale, documente publice sau verificări directe din teren. Nu publicăm conținut generat automat în masă și corectăm transparent orice eroare factuală semnalată de cititori la adresa <a href="mailto:redactia@dolj24.com">redactia@dolj24.com</a> — detalii în <a href="/pagina/politica-de-corecturi">Politica de corecturi</a>.</p>
<h2>Surse de date oficiale utilizate</h2>
<p>Datele afișate în secțiunile utilitare provin direct din surse deschise verificate: Banca Națională a României (curs valutar oficial BNR), Open-Meteo (date meteorologice pentru Craiova) și cotații spot internaționale pentru prețul orientativ al aurului.</p>`,
  },
  {
    id: 'politica-de-confidentialitate',
    slug: 'politica-de-confidentialitate',
    title: 'Politica de confidențialitate și Cookie-uri',
    metaTitle: 'Politica de confidențialitate și GDPR',
    metaDescription:
      'Află cum protejează Dolj24 datele tale personale, cum funcționează statisticile anonimizate, newsletter-ul cu dublu opt-in și consimțământul cookie.',
    status: 'published',
    updatedAt: '2026-12-08T10:00:00.000Z',
    body: `<p>Respectăm confidențialitatea cititorilor noștri și prelucrăm datele cu caracter personal în conformitate cu Regulamentul General privind Protecția Datelor (GDPR — UE 2016/679).</p>
<h2>1. Statistici de trafic fără stocarea adresei IP</h2>
<p>Pentru a măsura audiența articolelor, folosim un sistem propriu de contorizare agregată care calculează un identificator criptografic (SHA-256) cu o cheie schimbată zilnic. Adresa IP brută nu este stocată niciodată în baza de date, iar vizitatorii nu pot fi urmăriți de la o zi la alta.</p>
<h2>2. Cookie-uri și Google Analytics (GA4)</h2>
<p>Modulele de analiză terță (GA4, atunci când sunt activate) se încarcă exclusiv după ce îți exprimi acordul explicit în bannerul de consimțământ. Poți modifica sau retrage consimțământul oricând.</p>
<h2>3. Newsletter și ștergerea datelor</h2>
<p>Abonarea la newsletter funcționează prin confirmare dublă (double opt-in). Adresa ta de email este folosită doar pentru trimiterea buletinului de știri. Fiecare mesaj conține un link de dezabonare instantanee, iar pentru ștergerea completă a datelor ne poți scrie la <strong>redactia@dolj24.com</strong> sau poți folosi formularul de dezabonare.</p>
<h2>4. Comentarii</h2>
<p>Pentru a preveni spam-ul, comentariile necesită autentificare cu contul Google. Numele afișat și textul comentariului sunt moderate de redacție înainte de publicare.</p>`,
  },
  {
    id: 'contact',
    slug: 'contact',
    title: 'Contact și Redacție',
    metaTitle: 'Contact Redacția Dolj24 Craiova',
    metaDescription:
      'Contactează redacția Dolj24 pentru ponturi, comunicate de presă, drept la replică sau solicitări GDPR din Craiova și județul Dolj.',
    status: 'published',
    updatedAt: '2026-12-08T10:00:00.000Z',
    body: `<p>Ai un pont, o fotografie sau o informație de interes public din Craiova sau din județul Dolj? Scrie-ne direct și garantăm confidențialitatea surselor.</p>
<h2>Date de contact</h2>
<ul>
<li><strong>Email redacție:</strong> redactia@dolj24.com</li>
<li><strong>Sediu redacție:</strong> Str. A.I. Cuza nr. 14, Craiova, jud. Dolj</li>
<li><strong>Program redacție:</strong> Luni – Duminică, 07:00 – 22:00</li>
</ul>`,
  },
  {
    id: 'termeni-si-conditii',
    slug: 'termeni-si-conditii',
    title: 'Termeni și condiții de utilizare',
    metaTitle: 'Termeni și condiții de utilizare',
    metaDescription:
      'Citește termenii și condițiile de utilizare a portalului Dolj24, regulile pentru comentarii și drepturile de autor ale materialelor publicate.',
    status: 'published',
    updatedAt: '2026-12-08T10:00:00.000Z',
    body: `<p>Accesarea și utilizarea portalului Dolj24 implică acceptarea termenilor prezentați pe această pagină.</p>
<h2>Drepturi de autor</h2>
<p>Preluarea materialelor publicate pe Dolj24 este permisă în limita a maximum 500 de caractere, cu precizarea obligatorie a sursei și a unui link activ către articolul original.</p>
<h2>Reguli pentru comentarii</h2>
<p>Comentariile cu limbaj licențios, atacuri la persoană sau linkuri promoționale nesolicitate sunt respinse de sistemul de moderare.</p>`,
  },
  {
    id: 'curs-valutar',
    slug: 'curs-valutar',
    title: 'Curs valutar BNR azi — EUR, USD, GBP, CHF și evoluție pe 30 de zile',
    metaTitle: 'Curs valutar BNR azi: EUR, USD, GBP și istoric 30 zile',
    metaDescription:
      'Verifică cursul valutar oficial BNR de azi pentru Euro, Dolar, Liră sterlină și Franc elvețian, convertor rapid în RON și tabel cu evoluția pe 30 de zile.',
    status: 'published',
    updatedAt: '2026-12-10T11:00:00.000Z',
    body: `<p>Cursul valutar de referință al Băncii Naționale a României (BNR) este publicat în fiecare zi lucrătoare în jurul orei 13:00 și servește drept reper pentru contracte comerciale, facturi, taxe și evaluări financiare în întreaga țară.</p>
<p>Pentru locuitorii și antreprenorii din Craiova și județul Dolj, monitorizarea evoluției euro și dolarului este esențială în special în sectorul imobiliar, agricultură, import-export și remitențe din diaspora. Tabelul de mai jos păstrează istoricul zilnic pe ultimele 30 de zile pentru a observa tendințele pieței valutare.</p>`,
  },
  {
    id: 'pret-aur',
    slug: 'pret-aur',
    title: 'Preț aur azi România pe gram — 24K, 22K, 18K în RON',
    metaTitle: 'Preț aur azi România pe gram: 24K, 22K și 18K în RON',
    metaDescription:
      'Află prețul orientativ al aurului azi în România pe gram pentru 24K, 22K și 18K în RON, cotația unciei în USD și istoricul pe 30 de zile.',
    status: 'published',
    updatedAt: '2026-12-10T11:00:00.000Z',
    body: `<p>Prețul aurului pe gram în România depinde direct de cotația internațională spot (XAU/USD per uncie troy — 31,1034768 grame) și de cursul de schimb dolar/leu comunicat de BNR.</p>
<p>Valorile afișate pe această pagină au caracter strict orientativ (preț spot brut al metalului fin, fără TVA, taxe de prelucrare sau marjele practicate de bijuterii, bănci ori case de amanet). Pentru aurul de 22K calculăm 91,67% din finețea de 24K, iar pentru 18K exact 75%.</p>`,
  },
  {
    id: 'vreme-craiova',
    slug: 'vreme-craiova',
    title: 'Vremea în Craiova: prognoză meteo pe 5 zile și condiții actuale',
    metaTitle: 'Vremea în Craiova: prognoză pe 5 zile',
    metaDescription:
      'Prognoza meteo actualizată pentru Craiova și județul Dolj pe 5 zile: temperaturi minime și maxime, vânt, umiditate și rezumatul vremii pentru această săptămână.',
    status: 'published',
    updatedAt: '2026-12-10T11:00:00.000Z',
    body: `<p>Clima municipiului Craiova și a județului Dolj este temperat-continentală cu influențe submediteraneene, caracterizată prin veri calde și ierni moderate, cu episoade scurte de ceață dimineața pe valea Jiului.</p>
<p>Datele meteorologice de mai jos sunt actualizate automat din rețeaua Open-Meteo pentru coordonatele Craiovei (44.33°N, 23.79°E) și te ajută să îți planifici drumurile prin oraș, lucrările agricole sau deplasările spre Calafat, Băilești și Filiași.</p>`,
  },
  {
    id: 'page-corecturi',
    slug: 'politica-de-corecturi',
    title: 'Politica de corecturi și rectificări editoriale',
    metaTitle: 'Politica de corecturi și rectificări editoriale',
    metaDescription:
      'Cum verifică, corectează și actualizează transparent redacția Dolj24 informațiile din articolele publicate despre Craiova și județul Dolj.',
    status: 'published',
    updatedAt: '2026-12-15T06:00:00.000Z',
    body: `<p>Redacția <strong>Dolj24</strong> își asumă acuratețea fiecărei știri publicate pentru cititorii din Craiova și județul Dolj. Atunci când apare o eroare factuală, de nume, cifră, dată sau atribuire a sursei, intervenim prompt și transparent.</p>
<h2>Cum semnalezi o eroare sau o solicitare de drept la replică</h2>
<p>Orice cititor, instituție publică sau persoană vizată într-un articol ne poate transmite o sesizare argumentată la adresa <a href="mailto:redactia@dolj24.com">redactia@dolj24.com</a> sau prin pagina de <a href="/contact">Contact</a>, indicând linkul articolului și informația care necesită verificare.</p>
<h2>Cum marcăm corecturile în articole</h2>
<ul>
<li><strong>Erori minore (ortografie, punctuație, redactare):</strong> sunt remediate fără a schimba sensul articolului.</li>
<li><strong>Erori factuale (cifre, date, nume, funcții, surse):</strong> sunt corectate în text, actualizăm data modificării (<code>dateModified</code>) și adăugăm o notă explicită de rectificare la finalul articolului.</li>
<li><strong>Actualizări de conținut în desfășurare:</strong> știrile în curs de actualizare sunt marcate cu ora celei mai recente verificări și sursele oficiale suplimentare.</li>
</ul>
<h2>Independență și atribuirea surselor</h2>
<p>Dolj24 citează transparent instituțiile publice, comunicatele oficiale și publicațiile de referință. Nu ștergem articole de interes public fără temei legal sau editorial justificat; preferăm corectarea transparentă și publicarea punctelor de vedere oficiale.</p>`,
  },
];

export const DEMO_SPORT_MATCHES: SportMatch[] = [
  {
    id: 'm1',
    competition: 'Liga 1',
    homeTeam: 'Universitatea Craiova',
    awayTeam: 'FCSB',
    score: '2 - 1',
    status: 'Final',
    dateLabel: 'Sâmbătă, 20:30',
    isCraiova: true,
  },
  {
    id: 'm2',
    competition: 'Liga 1',
    homeTeam: 'CFR Cluj',
    awayTeam: 'Rapid București',
    score: '1 - 1',
    status: 'Final',
    dateLabel: 'Duminică, 21:00',
  },
  {
    id: 'm3',
    competition: 'Liga 1',
    homeTeam: 'U Cluj',
    awayTeam: 'Universitatea Craiova',
    score: 'vs',
    status: 'Urmează',
    dateLabel: 'Sâmbătă viitoare, 20:00',
    isCraiova: true,
  },
  {
    id: 'm4',
    competition: 'Tenis ATP/WTA',
    homeTeam: 'Sorana Cîrstea',
    awayTeam: 'B. Haddad Maia',
    score: '6-4, 7-5',
    status: 'Final',
    dateLabel: 'Azi, Turul 2',
  },
];

export const DEMO_LIGA1_STANDINGS: LeagueStandingRow[] = [
  { pos: 1, team: 'Universitatea Craiova', played: 19, points: 39, goalDiff: '+16', isCraiova: true },
  { pos: 2, team: 'U Cluj', played: 19, points: 37, goalDiff: '+13' },
  { pos: 3, team: 'CFR Cluj', played: 19, points: 35, goalDiff: '+11' },
  { pos: 4, team: 'FCSB', played: 19, points: 34, goalDiff: '+9' },
  { pos: 5, team: 'Dinamo București', played: 19, points: 32, goalDiff: '+8' },
  { pos: 6, team: 'Rapid București', played: 19, points: 29, goalDiff: '+4' },
];

export const mockSportsService: SportsDataProvider = {
  async getMatches() {
    return DEMO_SPORT_MATCHES;
  },
  async getLiga1Standings() {
    return DEMO_LIGA1_STANDINGS;
  },
};

export interface BnrHistoryRow {
  date: string;
  EUR: number;
  USD: number;
  GBP: number;
  CHF: number;
}

export interface GoldHistoryRow {
  date: string;
  ounceUsd: number;
  gram24k: number;
  gram22k: number;
  gram18k: number;
}

export function buildDemoBnrHistory(
  baseEur = 4.9765,
  baseUsd = 4.682,
  baseGbp = 5.941,
  baseChf = 5.312
): BnrHistoryRow[] {
  const rows: BnrHistoryRow[] = [];
  for (let i = 0; i < 30; i++) {
    const d = new Date(Date.now() - i * 86400 * 1000);
    const wave = Math.sin(i * 0.45) * 0.012 + Math.cos(i * 0.2) * 0.005;
    rows.push({
      date: d.toISOString().slice(0, 10),
      EUR: Number((baseEur + wave).toFixed(4)),
      USD: Number((baseUsd + wave * 1.8).toFixed(4)),
      GBP: Number((baseGbp + wave * 2.1).toFixed(4)),
      CHF: Number((baseChf + wave * 1.4).toFixed(4)),
    });
  }
  return rows;
}

export function buildDemoGoldHistory(baseOunceUsd = 2645, usdRon = 4.682): GoldHistoryRow[] {
  const rows: GoldHistoryRow[] = [];
  const GRAMS_PER_TROY_OZ = 31.1034768;
  for (let i = 0; i < 30; i++) {
    const d = new Date(Date.now() - i * 86400 * 1000);
    const ounceUsd = Number((baseOunceUsd + Math.sin(i * 0.35) * 24 - i * 0.6).toFixed(2));
    const gram24k = Number(((ounceUsd * usdRon) / GRAMS_PER_TROY_OZ).toFixed(2));
    rows.push({
      date: d.toISOString().slice(0, 10),
      ounceUsd,
      gram24k,
      gram22k: Number((gram24k * (22 / 24)).toFixed(2)),
      gram18k: Number((gram24k * (18 / 24)).toFixed(2)),
    });
  }
  return rows;
}
