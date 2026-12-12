# Contribuție la Dolj24 (Contributing)

Îți mulțumim că vrei să contribui la **Dolj24**!

## Cum poți contribui
1. Fă un **Fork** al repository-ului și creează un branch nou (`git checkout -b feat/nume-functionalitate`).
2. Instalează dependențele (`npm install`) și configurează `.env.local` pornind de la `.env.example`.
3. Respectă convențiile din [`AGENTS.md`](./AGENTS.md) și invarianții din [`security_spec.md`](./security_spec.md).
4. Rulează verificările înainte de commit:
   ```bash
   npm run lint
   npm run build
   ```
5. Nu include niciodată chei API, fișiere `.env*` sau date din `data/` în commit-uri.
6. Deschide un **Pull Request** cu o descriere clară a modificărilor.
