# Dolj24 — Știri locale din Craiova și județul Dolj

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-149ECA?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Firebase](https://img.shields.io/badge/Firebase-Firestore%20%26%20Auth-FFCA28?logo=firebase)](https://firebase.google.com/)
[![Google Gemini](https://img.shields.io/badge/Google-Gemini%20AI-4285F4?logo=google)](https://ai.google.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)

**Dolj24** ([https://dolj24.com](https://dolj24.com)) este un portal modern de știri locale și utilitare pentru **Craiova** și **județul Dolj**, construit cu **Next.js App Router**, **Firebase Firestore / Auth** și **Google Gemini AI**.

> **English Overview:** Dolj24 is an open-source local news portal and civic utility platform for Craiova and Dolj County, Romania. Built with Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Firebase Firestore, and Google Gemini AI, it combines a real-time editorial CMS, AI-generated 3-bullet article summaries, local utilities (BNR exchange rates, gold prices, Craiova weather, emergency alerts, Universitatea Craiova live match center), strict Firestore security rules, and full search/AI indexing support (`sitemap.xml`, `news-sitemap.xml`, `rss.xml`, JSON-LD, IndexNow, and `llms.txt`).

---

## Resurse Publice & Indexare

| Resursă | URL / Fișier | Descriere |
| :--- | :--- | :--- |
| Portal Live | [https://dolj24.com](https://dolj24.com) | Ediția publică Dolj24 |
| Hugging Face Org | [https://huggingface.co/dolj24](https://huggingface.co/dolj24) | Organizația oficială Dolj24 pe Hugging Face |
| Ghid LLM (site) | [`https://dolj24.com/llms.txt`](https://dolj24.com/llms.txt) | Index dinamic în format `llms.txt` pentru motoare AI |
| Ghid LLM (repo) | [`./llms.txt`](./llms.txt) | Hartă structurată a codului și capabilităților pentru AI |
| Ghid Agenți AI | [`./AGENTS.md`](./AGENTS.md) | Convenții, comenzi și reguli pentru agenți de codare AI |
| Flux RSS | [`https://dolj24.com/rss.xml`](https://dolj24.com/rss.xml) | Ultimele 50 de articole publicate (RSS 2.0 + Media RSS) |
| Sitemap principal | [`https://dolj24.com/sitemap.xml`](https://dolj24.com/sitemap.xml) | Toate articolele, categoriile și paginile utilitare |
| Google News Sitemap | [`https://dolj24.com/news-sitemap.xml`](https://dolj24.com/news-sitemap.xml) | Articolele din ultimele 48 de ore (schema Google News) |

---

## Funcționalități Principale

- **Portal Editorial & CMS (`/admin`):** gestionare articole (draft / programat / publicat), editor bogat (`react-quill-new`), categorii, pagini statice, ticker de ultimă oră, redirecționări automate 301 la schimbarea slug-ului, moderare comentarii și notificări push.
- **Inteligență Artificială (Google Gemini):**
  - **Rezumat AI în 3 puncte** direct pe pagina fiecărui articol (`/api/ai/summary`, cu rate limiting).
  - **Import editorial asistat de AI** din link sau comunicat de presă (`/api/ai/import-url`, protejat pentru administratori).
  - **Rezumatul dimineții** („60 de secunde”) generat automat (`scripts/morning-briefing.mjs`).
- **Secțiuni Utilitare pentru Craiova și Dolj:**
  - **Curs valutar BNR** (`/curs-valutar`) și **Prețul aurului azi** (`/pret-aur`).
  - **Vremea în Craiova** pe 5 zile (`/vreme/craiova`).
  - **Alerte Dolj** (`/alerte-dolj`) și **Util Dolj** (`/util-dolj`: întreruperi, farmacii, numere utile, carburanți).
  - **Centru Meci Universitatea Craiova** (`CraiovaMatchCenter`, `UniversitateaCraiovaLiveWidget`).
  - **Fii Reporter** (`/trimite-stire`) — trimitere știri și fotografii optimizate automat în WebP prin `sharp`.
- **Interacțiune Cititori & UX:**
  - 4 teme vizuale (`Întunecată`, `Oceanică`, `Naturală`, `Aurie`).
  - Reacții pe articole, sondaj activ, citire audio (Text-to-Speech), video player (YouTube / HLS.js / MP4), comentarii moderate cu Google Sign-In, carduri social media generate dinamic (`/api/social-card/[slug]`).
- **SEO & Descoperire AI:**
  - Date structurate **JSON-LD** (`NewsMediaOrganization`, `WebSite`, `NewsArticle`, `BreadcrumbList`, `WebPage`).
  - `robots.txt`, `sitemap.xml`, `news-sitemap.xml`, `rss.xml`, `llms.txt` și script **IndexNow** (`scripts/indexnow-ping.mjs`).

---

## Arhitectură & Structură Proiect

```text
dolj24/
├── app/
│   ├── page.tsx                  # Pagina principală (Hero, Fierbinte, Match Center, Briefing)
│   ├── layout.tsx                # Layout global, fonturi, metadata OpenGraph & RSS
│   ├── articol/[slug]/           # Pagină articol + JSON-LD NewsArticle + Rezumat AI + Comentarii
│   ├── categorie/[slug]/         # Listare articole pe categorie
│   ├── pagina/[slug]/            # Pagini editoriale (Despre, Politică GDPR, etc.)
│   ├── curs-valutar/             # Curs valutar BNR live
│   ├── pret-aur/                 # Preț aur pe gram (BNR / piață)
│   ├── vreme/craiova/            # Prognoză meteo Craiova
│   ├── alerte-dolj/              # Alerte locale Dolj & Craiova
│   ├── util-dolj/                # Informații utile pentru județul Dolj
│   ├── trimite-stire/            # Formular „Fii Reporter” cu upload imagine
│   ├── contact/                  # Formular de contact
│   ├── cautare/                  # Căutare articole
│   ├── admin/                    # Panou administrare CMS & mesaje contact
│   ├── login/                    # Autentificare Google Firebase Auth
│   ├── robots.txt/               # Generare dinamică robots.txt
│   ├── sitemap.xml/              # Sitemap XML principal
│   ├── news-sitemap.xml/         # Sitemap Google News (48h)
│   ├── rss.xml/                  # Flux RSS 2.0
│   ├── llms.txt/                 # Index dinamic llms.txt pentru sisteme AI
│   └── api/                      # Rute API (publice + rute admin protejate prin Firebase ID Token)
├── components/                   # Componente React UI, widget-uri, grafice admin
├── src/
│   ├── lib/                      # Firebase, adminAuth, firestoreMirror, externalData, slugify, stores
│   ├── data/                     # Modele de date și fallback-uri editoriale
│   └── assets/images/            # Imagini editoriale de bază (Craiova, stadion, Dunăre, cultură)
├── scripts/                      # Utilitare CLI (morning-briefing, indexnow-ping, post-to-facebook)
├── firestore.rules               # Reguli stricte Firestore (default-deny, validare câmpuri, protecție PII)
├── security_spec.md              # Specificație de securitate și invarianți
├── llms.txt                      # Rezumat machine-readable pentru LLM-uri
└── AGENTS.md                     # Ghid de lucru pentru agenți AI
```

---

## Instalare și Rulare Locală

### Cerințe
- **Node.js** >= 20
- Un proiect **Firebase** (Authentication cu Google + Firestore)
- Cheie API **Google Gemini** (`GEMINI_API_KEY`) pentru rezumate și unelte AI

### Pași
1. **Clonează repository-ul:**
   ```bash
   git clone https://github.com/blgtsc1/dolj24.git
   cd dolj24
   ```

2. **Instalează dependențele:**
   ```bash
   npm install
   ```

3. **Configurează variabilele de mediu:**
   ```bash
   cp .env.example .env.local
   ```
   Completează cel puțin `GEMINI_API_KEY`, `APP_URL`, `NEXT_PUBLIC_SITE_URL` și, opțional, `NEXT_PUBLIC_BOOTSTRAP_ADMIN_EMAIL` / `ADMIN_EMAIL` (sau adaugă documentul `/admins/{email}` în Firestore).

4. **Pornește serverul de dezvoltare:**
   ```bash
   npm run dev
   ```

5. **Verificare lint, reguli Firestore și tipuri TypeScript:**
   ```bash
   npm run lint
   npm run build
   ```

---

## Securitate

- **Firestore Rules (`firestore.rules`):** reguli `default-deny`, validare strictă a schemelor, protecție completă a colecției `/subscribers` (PII) și verificare `email_verified == true` pentru administratori și comentarii.
- **Rute API protejate (`src/lib/adminAuth.ts`):** endpoint-urile administrative (`/api/contact` GET/PATCH/DELETE, `/api/facebook/post`, `/api/stats`, `/api/videos` POST, `/api/ai/import-url`, `/api/cache/clear`, `/api/mirror/sync`) verifică Firebase ID Token (`Authorization: Bearer <token>`) + statutul de admin în `/admins/{email|uid}` (sau secretul server-to-server `ADMIN_API_SECRET`).
- Vezi [`security_spec.md`](./security_spec.md) și [`SECURITY.md`](./SECURITY.md) pentru detalii.

---

## Licență

Acest proiect este licențiat sub **MIT License** — vezi fișierul [`LICENSE`](./LICENSE).
