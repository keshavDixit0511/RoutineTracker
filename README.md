# RoutineTrack

Next.js 16, React 19 and Supabase. The current build supports authenticated profiles and a private task board per account. The Workspaces page at `/team` adds shared projects and assignments. My Day at `/` combines assigned work with private activities. The personal board is at `/board`. See [the roadmap](ROADMAP.md) for the overall plan.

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

1. Create a Supabase project. Apply the [accounts](supabase/migrations/20261228000100_accounts.sql), [workspaces](supabase/migrations/20261228000200_work.sql) and [My Day](supabase/migrations/20261228000300_my_day.sql) migrations in order, each once, using the SQL editor or the Supabase CLI. Keep row level security enabled.
2. Configure SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SITE_URL in the app host before building. Use the canonical HTTPS site origin without a path. Restart or rebuild after changes.
3. Enable email and password login. In Supabase Auth set the Site URL and allow the exact app URLs ending in `/auth/callback` and `/auth/callback?recovery=1`. Use the default confirmation and recovery links and open them in the browser that initiated the request. Configure an email provider before inviting real users.
4. For Google, create a Google web OAuth client with the callback URL shown in the Supabase provider settings. Store its ID and secret in Supabase, enable Google there and set GOOGLE_AUTH_ENABLED=true on the app host.
5. Verify sign-up, confirmation, sign-out, Google sign-in and email recovery with test accounts on the intended domain.

## Persistence and privacy

Server actions use a cookie-based Supabase session. Each protected data access verifies the user. The database limits profiles and private boards to their owner. A versioned JSON snapshot preserves the existing board model for personal tasks. Writes compare revisions. Wait for the saving indicator to disappear before leaving. If a second tab has saved a newer revision, download the unsaved edits and reload. There is no automatic merge or offline queue.

The original browser key `routineTrackBoard` stays untouched. No legacy records are associated with an account automatically. Keep that browser storage until a future explicit import. New accounts start with a blank Personal project.

## Verification

- `npm run typecheck`, `npm run lint` and `npm run build` check the app.
- `npm test` uses Vitest and an isolated PostgreSQL database via PGlite. It applies the migration with simulated Supabase roles and user identities.
- For browser tests use a disposable local stack with email confirmation disabled and the app running at the local URL above. Run `npx playwright install chromium` and `npm run test:e2e`. Alternatively set CHROMIUM_PATH to an installed Chromium executable. The tests create local users and sample records.


## Shared workspaces

Create a workspace and invite teammates from **Members**. Invitations expire after seven days. Recipients sign in with the matching verified email and accept or decline from Workspaces. Members see all shared projects in their workspace. Personal records are never copied into workspaces.

| Role | Access |
| --- | --- |
| Owner | Rename the workspace, change roles, remove people and perform manager actions |
| Manager | Invite people, manage projects and assignments, request changes, approve work and reopen tasks |
| Member | Read shared boards, comment and update assigned tasks and subtasks through review |

Use **Projects** to create, edit or archive projects. Archive makes tasks read-only until restoration. Move cards between stages by dragging or opening a card. Use **My work** for open assignments across projects in the selected workspace. The bell opens recent notifications across workspaces. Removing a teammate revokes workspace access and returns their unfinished assignments to Backlog.

### Email delivery

Use a server-only SMTP_URL and INVITE_FROM in .env.local or the hosting environment. For a local Supabase mailbox use `smtp://127.0.0.1:54325` with the included CLI configuration. Use a verified sender and your provider's secure SMTP URL in production. The invitation remains available in the app if delivery fails. Email confirmation should be enabled outside local development.

### Data and live updates

Keep the work schema private. Authenticated database functions check membership and roles for every operation and use task versions to reject stale edits. The browser receives change signals over server-sent events and re-fetches authorized data. Signals are local to one application instance. Active boards also refresh every 12 seconds for cross-instance updates and reconnects. The API loads the selected workspace and its history together, so large teams will need pagination.

Run `npm run test:e2e -- tests/work.spec.ts` with the disposable local stack. Set CHECK_INVITE_MAIL=1 to verify delivery to the local test mailbox as well. This test creates an owner, a manager and a member.


## My Day

Open `/` or `/daily` and select a day. Use **Plan tasks** to schedule existing personal tasks or your assignments across active workspaces. The schedule is private. The workspace link on a card opens its shared task for status changes and discussion. The Work and Personal filters change what you see. Use the project board when sharing your screen with teammates.

- Add a personal activity with Enter. Open the sliders for an appointment, duration and daily, weekday or weekly repetition. A recurring activity has an independent checkoff for each occurrence. Moving one occurrence preserves the rest of the series.
- Star up to three priorities. In **Time blocks**, drag the grip to an hour. Select the title to set an exact time or move the item to another day. An overdue task can still appear on the day of its deadline.
- Check off morning steps, evening steps and habits by local calendar date. Manage archives or restores items. The habit chart covers 84 days. An unfinished today preserves yesterday’s streak until midnight. Older routine checkmarks have no date and are excluded from dated history.
- Start a 25-minute focus session from a task or choose focus and break lengths at `/pomodoro`. A timer survives navigation and reloads after saving. Finish early logs elapsed time, while Discard removes the active timer. Breaks are excluded from focused minutes.
- Use **Review day** to reschedule unfinished items and save a private reflection. Personal time blocks, notes and focus history are stored with the owner’s private board.

The assignment feed refreshes every 15 seconds while visible and on window focus. It includes only the signed-in user’s assignments. The private board stores an assignment identifier instead of copying shared task content. Reassignment rotates that identifier so earlier schedules never carry over to another assignee. Old references can remain in the original owner's private snapshot but no longer resolve. Existing deployments need the My Day migration before using this feed.
