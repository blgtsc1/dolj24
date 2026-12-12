# Security Policy — Dolj24

## Supported Version
Security fixes are applied directly to the `main` branch of the **Dolj24** repository.

## Security Architecture Highlights
- **Firestore Rules (`firestore.rules`):** Strict default-deny model with schema validation, document ID validation, double opt-in subscriber PII protection, and verified admin checks (`/admins/{email|uid}`). See [`security_spec.md`](./security_spec.md).
- **Admin API Authentication (`src/lib/adminAuth.ts`):** All privileged server API endpoints verify Firebase ID tokens against Google Identity Toolkit and confirm admin membership (or validate `ADMIN_API_SECRET` via constant-time comparison).
- **Secrets & GDPR Hygiene:** Environment secrets (`.env.local`), IP geolocation caches, visit logs, and contact messages are excluded from version control via `.gitignore`.

## Reporting a Vulnerability
If you discover a security issue in Dolj24:
1. **Do not** open a public GitHub issue containing exploit details or sensitive data.
2. Report it privately via GitHub Security Advisories (if enabled on the repository) or by contacting the editorial/technical team at **redactia@dolj24.com** with reproduction steps and impact details.
3. We aim to acknowledge reports promptly and release fixes without exposing user data.
