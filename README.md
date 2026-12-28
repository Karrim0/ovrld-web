# OVRLD Web

OVRLD Web is a mobile-first, offline-capable personal training web app and installable PWA built with Next.js, Supabase, and IndexedDB. It shares the same Supabase backend and workout data model as OVRLD Mobile.

## Features

- Email authentication, confirmation, password recovery, and protected-route restoration.
- Guided onboarding with progressive profile completeness.
- Personal weekly split management, plan import (CSV/XLSX/text/optional image or PDF), and exercise library.
- Gym Mode and Quick Log with weight, reps, timers, offline persistence, and background sync.
- Workout history, volume tracking, personal records, streaks, muscle body map, and exercise progress.
- Gain Mode with daily calorie/protein food logging, saved meals, adaptive reviews, and body measurements.
- Arabic/English with RTL/LTR layouts and light/dark themes.
- Installable PWA with service worker caching and IndexedDB sync queue.

## Stack

- Next.js 16 and React 19
- TypeScript and Tailwind CSS 4
- Supabase Auth, PostgreSQL, Storage, and RLS
- Dexie and IndexedDB
- React Hook Form and Zod
- GitHub Actions and Vercel

## Requirements

- Node.js 22
- npm
- Supabase project (shared with OVRLD Mobile)

## Configure

Copy the environment template:

```bash
cp .env.example .env.local
```

Set the public client values:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
NEXT_PUBLIC_APP_URL=https://YOUR_OVRLD_DOMAIN.example
```

Optional server-only variable for image/PDF split import:

```env
OPENAI_API_KEY=YOUR_SERVER_ONLY_KEY
OPENAI_PLAN_IMPORT_MODEL=gpt-4.1-mini
```

Never expose service-role keys, private API keys, or signing credentials through `NEXT_PUBLIC_` variables.

## Install and develop

```bash
npm ci
npm run dev
```

Open `http://localhost:3000`.

## Quality gates

```bash
npm run check
```

This runs TypeScript type checking, ESLint, and the Next.js production build.

Validate production environment values before deployment:

```bash
npm run verify:production-env
```

## Security audit

```bash
npm run security:audit:production
npm run security:audit:all
```

Do not use `npm audit fix --force` on the release branch. See [`docs/SECURITY_AUDIT.md`](docs/SECURITY_AUDIT.md).

## Database safety

The committed migrations match the active OVRLD Mobile chain. Do not run `npx supabase db push` against production unless `npx supabase migration list` confirms the linked project follows the same chain.

## Main directories

```text
src/app                 Next.js App Router pages and API routes
src/components          Shared UI, layout, and provider components
src/features            Auth, plans, workouts, progress, body, and Gain Mode features
src/lib/offline         IndexedDB storage and synchronization
src/lib/supabase        Supabase clients and generated database types
supabase/migrations     Shared active backend migration chain
supabase/tests          Database regression tests
scripts                 Production environment verification script
docs                    Core architecture, DB, offline, deployment, and security docs
```
