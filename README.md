# RoutineTrack

Next.js 16, React 19 and Supabase. The current build supports authenticated profiles and a private task board per account. The Team view and project controls are still single-account features. See [the roadmap](ROADMAP.md) for shared workspaces and assignment plans.

## Local setup

Use Node 24, npm and Docker. From the repository root run

```sh
npm ci
npx supabase start
npx supabase status
cp .env.example .env.local
```

Set SUPABASE_PUBLISHABLE_KEY to the **publishable** key from the local status output. Keep the local API URL and SITE_URL from the example. Never use a service role or secret key. Run `npm run dev -- --hostname 127.0.0.1` and open http://127.0.0.1:3000. Use the same hostname throughout registration and recovery. The local mailbox is at http://127.0.0.1:54324. Run `npx supabase stop` when finished.

The CLI applies migrations to a new local database. For an existing local stack use `npx supabase migration up --local`. Missing app configuration shows a setup message. Authentication is required for all board pages.

## Hosted setup

1. Create a Supabase project. Apply [the accounts migration](supabase/migrations/20261228000100_accounts.sql) once using the SQL editor or the Supabase CLI. Keep row level security enabled.
2. Configure SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SITE_URL in the app host before building. Use the canonical HTTPS site origin without a path. Restart or rebuild after changes.
3. Enable email and password login. In Supabase Auth set the Site URL and allow the exact app URLs ending in `/auth/callback` and `/auth/callback?recovery=1`. Use the default confirmation and recovery links and open them in the browser that initiated the request. Configure an email provider before inviting real users.
4. For Google, create a Google web OAuth client with the callback URL shown in the Supabase provider settings. Store its ID and secret in Supabase, enable Google there and set GOOGLE_AUTH_ENABLED=true on the app host.
5. Verify sign-up, confirmation, sign-out, Google sign-in and email recovery with test accounts on the intended domain.

## Persistence and privacy

Server actions use a cookie-based Supabase session. Each protected data access verifies the user. The database limits profiles and private boards to their owner. A versioned JSON snapshot preserves the existing board model until normalized workspace tables arrive. Writes compare revisions. Wait for the saving indicator to disappear before leaving. If a second tab has saved a newer revision, download the unsaved edits and reload. There is no automatic merge or offline queue.

The original browser key `routineTrackBoard` stays untouched. No legacy records are associated with an account automatically. Keep that browser storage until a future explicit import. New accounts start with a blank Personal project.

## Verification

- `npm run typecheck`, `npm run lint` and `npm run build` check the app.
- `npm test` uses Vitest and an isolated PostgreSQL database via PGlite. It applies the migration with simulated Supabase roles and user identities.
- For browser tests use a disposable local stack with email confirmation disabled and the app running at the local URL above. Run `npx playwright install chromium` and `npm run test:e2e`. Alternatively set CHROMIUM_PATH to an installed Chromium executable. The tests create local users and sample records.
