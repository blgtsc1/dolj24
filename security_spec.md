# Dolj Știri — Security Specification & Invariants

## Data Invariants
1. Default-deny catch-all rule blocks all unmatched paths.
2. Only verified Firebase Auth users listed in `/admins/{email}` or `/admins/{uid}` with `email_verified == true` can write articles, pages, categories, navigation, tickerMessages, settings, redirects, stats, snapshots, or manage admins. Server-side admin API routes (`/api/contact` GET/PATCH/DELETE, `/api/facebook/post`, `/api/stats`, `/api/videos` POST, `/api/ai/import-url`, `/api/cache/clear`, `/api/mirror/sync`) additionally verify Firebase ID tokens (or `ADMIN_API_SECRET`) via `src/lib/adminAuth.ts`.
3. Public readers can only read `status == 'published'` articles and pages, `visible == true` categories and navigation items, `active == true` ticker messages, `status == 'approved'` comments, `settings/site`, `redirects`, and `snapshots`.
4. Subscribers contain PII (`email`) and can only be read, listed, updated, or deleted by admins. Public creation is strictly restricted to `status == 'pending'` with bounded fields and no shadow keys.
5. Comments require verified Google Sign-In, `authorUid == request.auth.uid`, `status == 'pending'`, text length `<= 1000`, `createdAt == request.time`, and strict key validation.
6. Every document ID on single-doc operations is validated by `isValidId(id)` (or `isValidEmailId` for email-keyed `/admins/{adminId}`).

## Dirty Dozen Adversarial Payloads (All Must Fail with PERMISSION_DENIED)
1. Unauthenticated write to `/articles/hack`.
2. Signed-in non-admin user trying to publish an article.
3. Spoofed admin email with `email_verified == false`.
4. Shadow field injection (`isFeaturedAdmin: true`) on comment creation.
5. Comment with `status: 'approved'` set directly by non-admin reader.
6. Comment with `authorUid` set to another user's UID (identity spoofing).
7. Comment with `text` longer than 1000 characters (DoW / boundary violation).
8. Non-admin reading `/subscribers/sub1` or listing `/subscribers` (PII leak).
9. Non-admin reading draft article (`status: 'draft'`).
10. Subscriber created with `status: 'confirmed'` bypassing double opt-in.
11. Non-admin attempting to add themselves to `/admins/{uid}` (privilege escalation).
12. Malicious 500-character document ID on `/comments/{longId}` (ID poisoning).
