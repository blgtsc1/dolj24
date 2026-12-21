# AGENTS.md — AI Agent & Developer Guide for Dolj24

This document provides concise architectural context, commands, and invariants for AI coding agents and automated indexers working with the **Dolj24** repository (`https://dolj24.com`).

## Project Identity
- **Name:** Dolj24 (Local news portal for Craiova & Dolj County, Romania)
- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript 5 + Tailwind CSS 4
- **Backend / Data:** Firebase Auth (Google Sign-In) + Cloud Firestore + local JSON mirror (`src/lib/firestoreMirror.ts`)
- **AI Integration:** `@google/genai` (Google Gemini API) for article summaries and editorial import
- **Language:** Romanian UI & editorial content (`ro-RO`, timezone `Europe/Bucharest`)

## Common Commands
- Install dependencies: `npm install`
- Development server: `npm run dev`
- Production build: `npm run build` (`next build --webpack`)
- Lint Firestore rules + TypeScript typecheck: `npm run lint`

## Key Architectural Conventions
1. **Content Resolution (`src/lib/content.ts`):** Reads published articles, pages, categories, and settings using the local Firestore mirror (`src/lib/firestoreMirror.ts`) with fallback to `src/data/mock.ts`.
2. **Server-Side Admin Auth (`src/lib/adminAuth.ts` & `src/lib/adminFetch.ts`):**
   - Every sensitive/mutating admin API route MUST call `requireAdmin(req)` before processing:
     - `/api/contact` (`GET`, `PATCH`, `DELETE`; `POST` is public for reader messages)
     - `/api/facebook/post` (`POST`)
     - `/api/facebook/config` (`GET`, `PUT`, `DELETE`)
     - `/api/facebook/test` (`POST`)
     - `/api/poll` (`PUT`; `GET` and `POST` are public for reading/voting)
     - `/api/listings` (`GET` public, `POST` verified user, `admin=1` admin) & `/api/listings/[id]` (admin moderation; author renew/delete) & `/api/listings/upload` (verified user)
     - `/api/community/chat` (`GET` public, `POST`/`PATCH`/`DELETE` verified user or admin; pin/ban/admin list require admin)
     - `/api/community/forum` & `/api/community/forum/[id]` (`GET` public, `POST` verified user, `PATCH` admin pin/lock/delete reply, `DELETE` admin or author)
     - `/api/stats` (`GET`, `DELETE`; `/api/stats/public` is public)
     - `/api/videos` (`POST`; `GET` is public)
     - `/api/ai/import-url` (`POST`)
     - `/api/cache/clear` (`POST`)
     - `/api/mirror/sync` (`GET`, `POST`)
     - `/api/indexnow` (`POST`)
     - `/api/push/send` (`POST`)
   - Client admin components MUST call protected routes through `adminFetch()` (`src/lib/adminFetch.ts`), which attaches the current Firebase user's ID token as `Authorization: Bearer <token>`.
3. **Public AI Endpoint Protection:** `/api/ai/summary` is public for readers and enforces per-IP rate limiting + payload size limits.
4. **Firestore Security (`firestore.rules` & `security_spec.md`):**
   - Default-deny catch-all rule (`allow read, write: if false;`).
   - Admins are verified users (`email_verified == true`) present in `/admins/{email}` or `/admins/{uid}`. Never hardcode personal admin emails in tracked source files.
   - Always run `npx eslint firestore.rules` after modifying `firestore.rules`.
5. **SEO & AI Indexing Endpoints:**
   - `/robots.txt`, `/sitemap.xml`, `/news-sitemap.xml`, `/rss.xml`, `/llms.txt`, `/autor/[slug]`
   - JSON-LD schemas are rendered on homepage (`NewsMediaOrganization`, `WebSite`), articles (`NewsArticle`, `BreadcrumbList`), author pages (`ProfilePage`, `Person`), categories, and utility pages.
6. **HTML Sanitization:** Any editorial HTML rendered with `dangerouslySetInnerHTML` MUST pass through `sanitizeEditorialHtml()` (`src/lib/slugify.ts`).
7. **GDPR & Git Hygiene:** Never commit `.env*`, visitor IP caches (`data/ip-geo-cache.json`), visit logs (`data/analytics-real.json`), contact messages (`data/contact-messages.json`), or uploaded runtime images (`data/news-images/`).
