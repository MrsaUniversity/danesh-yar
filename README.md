# دانش‌یار (DaneshYar) — Dual-Panel Study Dashboard

DaneshYar is a dual-panel, RTL-first Persian study dashboard built with **Next.js 15 (App Router)**, **React 19**, **TypeScript (strict)**, **Tailwind CSS v4**, and **shadcn/ui (RTL)** for deployment on **Vercel**.

- **`/girl`** — Personal workspace with pink glassmorphism theme, including two verbatim integrated legal study modules (International Petroleum Disputes + International Trade Law).
- **`/boy`** — Personal workspace with dark cyan coder theme, programming project tracker, algorithms/OS study tools, and markdown/code notes.
- **`/`** — Split glassmorphism authentication portal.

---

## Tech Stack

- **Framework:** Next.js 15.5 (App Router, Node API routes, Edge middleware with nonce CSP)
- **UI & Typography:** shadcn/ui (Radix + RTL), Lucide icons, Framer Motion, self-hosted `Vazirmatn` & `@fontsource/inter`
- **State & Persistence:** Zustand + IndexedDB (`idb-keyval` + `localStorage` fallback) + Upstash Redis / Vercel KV (400-day TTL, chunked >900 KB sections, optimistic `rev` locking)
- **Auth & Privacy:** `jose` HS256 JWT in `httpOnly` cookie (`dy_session`), `bcryptjs`, 5-attempt exponential lockout, AES-GCM 256 / PBKDF2 SHA-256 (210k iterations) client-side journal encryption
- **Exports:** RTL ExcelJS (`.xlsx`) & Vazirmatn-embedded `@react-pdf/renderer` (`.pdf`)
- **Calendar:** Live Jalali (`date-fns-jalali`)

---

## Local Development Setup

```bash
npm ci
cp .env.example .env.local
```

Generate secrets and password hashes without storing plaintext passwords in any tracked file:

```bash
# 1. Session signing secret (minimum 32 chars, 48+ random bytes recommended)
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

# 2. Generate bcrypt password hashes interactively or via CLI argument
node scripts/hash-password.mjs "<your-password>"
```

> **Important for `.env.local`:** Next.js runs `dotenv-expand` on `.env*` files, which treats `$2`, `$12`, etc. as variable references unless escaped. Inside `.env.local`, escape every `$` as `\$` (for example `\$2b\$12\$...`). In the **Vercel Dashboard**, paste the raw unescaped `$2b$12$...` string directly.

Fill `.env.local` (already ignored by `.gitignore`) and run:

```bash
npm run dev
```

Open `http://localhost:3000`.

---

## Environment Variables

Configure these in `.env.local` for local production testing and in **Vercel → Project Settings → Environment Variables**:

| Variable | Required | Description |
| --- | --- | --- |
| `AUTH_SECRET` | Yes | Random secret (`>= 32` characters) used to sign HS256 JWT sessions. App refuses auth if missing/too short. |
| `GIRL_USERNAME` | Yes | Canonical username for the girl panel (`mrsa`, matched case-insensitively). |
| `GIRL_PASSWORD_HASH` | Yes | `bcryptjs` hash (`$2b$...`) of the girl account password. |
| `BOY_USERNAME` | Yes | Canonical username for the boy panel (`hatef`, matched case-insensitively). |
| `BOY_PASSWORD_HASH` | Yes | `bcryptjs` hash (`$2b$...`) of the boy account password. |
| `PASSWORD_IS_DEFAULT` | Optional | Set `"true"` to show a persistent security reminder banner inside panels until initial passwords are changed; set `"false"` after rotation. |
| `KV_REST_API_URL` | Optional* | Vercel KV / Upstash Redis REST URL for cross-device 1-year persistence & rate-limit storage. |
| `KV_REST_API_TOKEN` | Optional* | Vercel KV / Upstash Redis REST token. |
| `UPSTASH_REDIS_REST_URL` | Optional* | Alternative Upstash Redis REST URL (`UPSTASH_*` checked if `KV_*` omitted). |
| `UPSTASH_REDIS_REST_TOKEN` | Optional* | Alternative Upstash Redis REST token. |

*\*If no Redis URL/token is set, the app runs safely in `local-only` IndexedDB mode (with a visible settings notice and in-memory login rate limiting).*

---

## Rotating Passwords & `AUTH_SECRET`

1. Generate new hashes locally:
   ```bash
   node scripts/hash-password.mjs
   ```
2. Update `GIRL_PASSWORD_HASH` and/or `BOY_PASSWORD_HASH` in **Vercel Environment Variables** and set `PASSWORD_IS_DEFAULT=false`.
3. To invalidate **all active sessions immediately** across every device, generate a new `AUTH_SECRET` (`>= 64` characters), update it in Vercel, and trigger a **Redeploy**.

---

## Health Check & Verification Commands

- **Health Endpoint:** `GET /api/health` returns `{ ok, envOk, missingEnvVars, storageMode, version }` (never exposes secret values).
- **Content Fidelity Guard (SHA-256):**
  ```bash
  npm run verify:content
  ```
- **Quality & Security Gates:**
  ```bash
  npm run lint        # ESLint + shadcn UI gate (scripts/check-ui-gate.mjs)
  npm run typecheck   # TypeScript strict check
  npm run scan:secrets
  npm run format:check
  npm test            # Vitest unit tests
  npm run build       # Prebuild content check + production Next.js build
  npm run test:e2e    # Playwright E2E, axe accessibility, & responsive checks
  ```

---

## Vercel Deployment Checklist

1. Import repository `MrsaUniversity/danesh-yar` in Vercel (`main` branch).
2. Add an **Upstash Redis** integration from the Vercel Marketplace (sets `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` or `KV_REST_API_*`).
3. Add `AUTH_SECRET`, `GIRL_USERNAME`, `GIRL_PASSWORD_HASH`, `BOY_USERNAME`, `BOY_PASSWORD_HASH`, and `PASSWORD_IS_DEFAULT=false` for Production (+ Preview if desired).
4. Deploy and verify `https://<your-domain>/api/health` returns `{"ok":true,"envOk":true,"storageMode":"redis",...}`.
