# Obelisk

A personal dashboard for managing data across life domains. It can be self-hosted with
Docker and any PostgreSQL server.

Fitness is the first module: record activities by hand or import them as JSON
written by an AI assistant, follow the history and records of each exercise, and manage the
sports, exercises, locations, devices and labels they refer to. Obelisk is private, built for one user and signs in with
passkeys only.

## Stack

Next.js (App Router), React, JavaScript, Tailwind CSS, shadcn/ui, Prisma,
PostgreSQL, Better Auth, Zod and Recharts.

Production runs on Vercel at <https://obelisk.milos.fyi>, with its database on Neon.
Both are in Frankfurt, because every page queries the database several times. Neither is
required: the code uses nothing specific to them, and any PostgreSQL server and
[Docker](#running-with-docker) work as well.

| Path | Contents |
| --- | --- |
| `src/app` | Routes |
| `src/features` | Fitness, profile, preferences and security: queries, server actions and components |
| `src/lib` | Authentication, database, units, dates |
| `src/components` | Shared components; `ui` holds the shadcn/ui ones |
| `src/app/fonts` | Geist and JetBrains Mono from their official releases, with their licences |
| `src/app/globals.css` | Theme tokens for both themes. Components use these, not colours of their own |
| `public/logo.svg` | The logo, used by the app, as the favicon and in the README |
| `public/sw.js`, `public/offline.html` | Service worker and the page it shows without a connection |
| `prisma` | Schema and migrations |
| `scripts/admin.js` | Account setup and recovery |

Prisma stays on version 7 because Better Auth 1.7 does not support version 8
yet. The `overrides` in `package.json` replace vulnerable versions of `effect` and
`mysql2`, which only the Prisma CLI uses. Remove them once `npm audit` is clean
without them.

The project is plain JavaScript. The `typescript` package is still installed because
ESLint's Next.js rules and Prisma depend on it, but nothing here is written in it.

## Local development

Requires Node.js 26 or newer. It is the first version with the built-in `Temporal`
API, on which all timezone and daylight saving rules are based. Node.js 24 would
need a polyfill as an additional dependency.

```bash
npm ci
```

Create `.env.local` with the variables described in the next section, then:

```bash
npm run dev
```

Checks:

```bash
npm run lint && npm run build && npm run test:unit
```

`test:unit` leaves out the tests that need PostgreSQL. The complete run, `npm test`,
fails without them. It is required before every release and after every upgrade of
Prisma or Better Auth. `TEST_DATABASE_URL` must point at a disposable server on this
machine, such as the one below, with an explicit port, the database `postgres` and no
options. The tests create and drop databases of their own there. Nothing runs these
checks automatically, neither GitHub nor Vercel:

```bash
TEST_DATABASE_URL=postgresql://postgres:dev@127.0.0.1:5432/postgres npm test
```

There is only one Neon database, and it holds real data. Development never uses it:
start a disposable PostgreSQL and point both database variables at it:

```bash
docker run --rm -p 127.0.0.1:5432:5432 -e POSTGRES_PASSWORD=dev postgres:18-alpine
```

## Environment variables

| Variable | Used by | Value |
| --- | --- | --- |
| `DATABASE_URL` | App, admin command | Neon's pooled connection |
| `DATABASE_URL_UNPOOLED` | Migrations, backups | Neon's direct connection |
| `BETTER_AUTH_SECRET` | App | At least 32 random characters, unique to this installation: `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | App, admin command | The exact origin opened in the browser, without a trailing slash. HTTPS, except for `http://localhost:3000` |

See [.env.example](../.env.example). Use `.env.local` for development rather than
`.env`: Next.js copies `.env` into the build output. The server refuses to start
when a variable is missing or invalid, for example when the secret is empty or a
database URL names no host or database.

The production values are in Vercel and, for work from a checkout, in 1Password, which
provides them as `.env.production.local`. Next.js prefers that file to `.env.local` in
production mode, so **`npm start` on this machine works with real data**. `npm run dev`,
the npm scripts for the database and the admin command do not read it. They use
`.env.local`, unless the variables are already set.

## Database migrations

Migrations use the direct connection and are always applied by hand, never by a
deployment or when the app starts. Review the SQL in `prisma/migrations`, check what is
pending, then apply it:

```bash
npm run db:status
```

```bash
npm run db:migrate
```

`db:migrate` first checks that both database variables lead to the `public` schema of
the same database and prints its name and contents. It stops if they do not. Afterwards
it reads every table through the application's connection. This finds missing tables
and columns, but not other differences, such as a missing index or constraint.

### Without access to port 5432

These commands, like the admin command and `pg_dump`, need an outgoing connection to
port 5432. Some networks block it. Production migrations have therefore been applied over
HTTPS, through Neon's SQL editor or API. To do that without confusing Prisma, run the
following as **one transaction**:

1. Insert the row that Prisma would have written. The checksum is the SHA-256 of the
   unchanged file, from `shasum -a 256 prisma/migrations/<name>/migration.sql`:

   ```sql
   INSERT INTO "_prisma_migrations" (id, checksum, migration_name, started_at)
   VALUES (gen_random_uuid()::text, '<checksum>', '<name>', clock_timestamp());
   ```

2. Run the complete contents of `migration.sql`.

3. Mark the migration as finished:

   ```sql
   UPDATE "_prisma_migrations"
   SET finished_at = clock_timestamp(), applied_steps_count = 1
   WHERE migration_name = '<name>';
   ```

Check first that the migration is not in `_prisma_migrations` yet, and that all earlier
ones are. Rehearse it on a disposable database, where `npm run db:status` must then report
that the schema is up to date.

### Before the first migration

The initial migration expects an empty database.

1. Run `npm run admin -- check-database`. The answer must be the database you expect,
   with no tables. If it has any, find out what they are; do not delete them to make
   the migration pass. Prisma refuses to migrate a `public` schema that is not empty.
2. Rehearse on a disposable database, as described under
   [Local development](#local-development).
3. Run `npm run db:migrate`.

The migration runs in a transaction, so a failure leaves no tables behind. Prisma then
reports only that the transaction was aborted; the actual error is in the database
log. Prisma also remembers the failed attempt. After fixing the cause, clear it with
`npx prisma migrate resolve --rolled-back <name of the migration>` and try again.

Once there is data, make a [backup](backup-and-restore.md) before every
migration. Never resolve a difference between the schema and the database by
resetting the database.

The initial migration was rewritten before its first use. A disposable database that has
an earlier version of it must be created anew. Do not rely on `db:migrate` to notice it.

### New migrations

Create new migrations against a disposable database with
`npx prisma migrate dev --name <name>`. Never run `migrate dev`, `migrate reset`
or `db push` against Neon.

## Account and passkeys

### First sign-in

There is no registration page. With the migrations applied, create the account
from a checkout whose environment points at the right database and origin:

```bash
npm run admin -- create-user --name "Your Name" --email you@example.com
```

This creates the user with the initial sports and labels and prints a setup link. Open it in
the browser that will hold the passkey and choose **Create passkey**. The link
works once and expires after 30 minutes; only a hash of it is stored. If it
expires, print a new one:

```bash
npm run admin -- setup-link
```

More passkeys can be added under **Settings → Security**. Production deliberately has
only one, and relies on [recovery](#recovery) if it is lost. The last passkey cannot be
removed. Removing one signs out every other device. Adding and removing passkeys requires
confirming a passkey within the last five minutes.

The same page lists every session and can sign out one or all of the others. Opening
`/login` also signs out the browser it is opened in.

### Recovery

If every passkey is lost, the same command gives access again. Anyone who can run
it already has the database credentials. Add `--revoke-passkeys` if a device was
stolen. It deletes all passkeys and sessions and issues the new link in one
transaction, and sign-ins that are still in progress fail. The app can keep running:

```bash
npm run admin -- setup-link --revoke-passkeys
```

The command needs `DATABASE_URL` and `BETTER_AUTH_URL` of production and a network that
allows port 5432. Without one, create the token locally with `issueSetupCredential` from
`src/lib/setup-credential.js` and store only its `tokenHash` and `expiresAt` in
`SetupCredential` over HTTPS. The token itself never leaves the machine.

### Hostname changes

A passkey belongs to the hostname in `BETTER_AUTH_URL` (the WebAuthn relying party
ID) and works only there:

- `localhost` and `obelisk.milos.fyi` need separate passkeys. The addresses that Vercel
  generates for deployments cannot be used to sign in.
- Moving to another domain makes all existing passkeys unusable. Update
  `BETTER_AUTH_URL`, redeploy, and run `setup-link --revoke-passkeys`. The flag
  matters: Obelisk cannot tell that old passkeys no longer work, and would count them
  when protecting the last one.
- The scheme and port must match as well, but changing only those keeps passkeys
  valid.

## Installed app

Obelisk can be installed: in Safari on iOS with **Share → Add to Home Screen**, in
Chrome with **Install**. It needs a connection. The service worker caches nothing but
`offline.html`, so no personal data stays on the device.

- On iOS the installed app has its own cookies, so sign in there once more. The passkey
  is the same.
- A setup link opens in the browser, not in the installed app.
- After an update, navigating loads the new version. An app that returns from the
  background compares the version in `/api/health` with its own and offers to reload.
- The PNG icons in `public` are rendered from `logo.svg`. Render them again when it
  changes. The Apple and maskable ones have no rounded corners, because the system cuts
  them. iOS keeps the old icon until the app is added again.

## Consistency

The app opens on the Overview page. Everything on it is calculated from the activities each
time, so an edit or a deletion also changes the streaks.

- **An active day** has at least one activity of any sport, including stretching. Several
  activities on one date are still one active day.
- **Current streak** counts consecutive active days up to today, or up to yesterday while
  today has no activity yet.
- **Longest streak** is of all time. Of equally long ones the first is shown.
- **Days since last activity** counts calendar days and is 0 on a day with an activity.
- **Active days** are those of the current month, out of its days so far including today.
- **Dates** follow the same rules as in [Activity totals](#activity-totals), including what
  today is. Activities with a later date do not count until that day.
- **The heatmap** shows one calendar year, from the year of the first activity to the
  current one. Its colors stand for 1, 2, 3 and at least 4 activities, in every year. The
  arrow keys, Home and End move between its days.

## Activity totals

The Activities page adds up all activities that match the filters, not only those on the
current page. The Daily view does the same for each day.

- **Duration and distance** are the activity's own values. Those of its recordings are
  not used, because neither side is ever filled in from the other.
- **Calories** come from the recordings. Several devices measure the same effort, so only
  the device with the highest value counts. Several recordings of one device add up,
  because a device records an activity in parts and not twice at the same time.
- A value that was not recorded is left out. The cards show a dash if there is none at
  all, and otherwise how many activities have one. Distance has no such note, because
  many sports have none to record. A recorded `0` counts as a value.
- **Days** are the dates stored with the activities, at the place where they happened.
  A page of the Daily view holds whole days with about 25 activities.
- **Calendar** shows one month, and the cards then add up that month. The search and
  the filters by sport and label apply to it. The period does not, but the other views get it back.
- **Today** is the date in the browser's timezone, which the browser sends in the
  `timezone` cookie. This week, month and year are the whole calendar periods around it.
  Weeks start on Monday.

## Exercise history

The Exercises page lists every exercise that an activity contains, the latest first. The
catalog is where exercises are added, renamed and deleted. Everything is calculated from the
activities each time, so an edit or a deletion also changes the records.

An activity shows the same totals for all its exercises, and the volume of each. Without
any exercises, or if its sport does not accept them, it has no such statistics.

- **A session** is one activity with the exercise, even if it contains it more than once.
- **Volume** is weight × repetitions, added up. Weights are used as recorded, without
  adding a barbell or doubling dumbbells.
- **Estimated 1RM** follows the Epley formula, weight × (1 + repetitions / 30), and is the
  weight itself for a single repetition. Only sets with a weight above zero and 1 to 10
  repetitions have one.
- **Sets without a weight** count as sets and repetitions, but have no volume and no
  estimate. A dash means that there is no value. A recorded weight of `0` is a value.
- **Personal records** are of all time and ignore the selected period. A repeated record
  stays with the activity that reached it first. Of equal weights the one with more
  repetitions counts, and of equal repetitions the one with more weight.
- **Charts** have one place for each activity, at equal distances. An activity without a
  value leaves its place empty, and with fewer than two values there is only a text.

## JSON import

[json-import.md](json-import.md) describes the format and is written to
be handed to an AI assistant.

## Deployment

Vercel deploys every push to `main` to production. A push with several commits is one
deployment. Nothing holds back a version whose tests fail or whose migration is missing,
so the order matters:

1. Run the [checks](#local-development), including `npm test`.
2. If there is a new migration, make a [backup](backup-and-restore.md) and
   [apply it](#database-migrations). The version that is still online must be able to
   work with the new schema until the next step is done. If it cannot, for example
   because a column was removed, split the change into two releases.
3. Push to `main`.
4. Open <https://obelisk.milos.fyi/api/health>. `version` changes with every build. Then
   sign in and open the Overview page, because the health check does not query the
   database.

If a version is broken, use **Instant Rollback** in Vercel. This brings back only the code.
The database stays as it is, which is one more reason for migrations that the previous
version can work with. After a rollback, pushes to `main` no longer go online by
themselves until the rollback is undone in Vercel.

### Settings in Vercel

- **Environment variables:** `DATABASE_URL`, `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL`,
  for the Production environment only. Otherwise previews of other branches would work
  with real data. `DATABASE_URL_UNPOOLED` is not needed there. A changed value takes
  effect with the next deployment, so redeploy.
- **Function region:** Frankfurt (`fra1`), next to the database.

### Public access

The sign-in page and the API behind it can be reached by anyone. Everything else requires
a session, and only the five authentication routes listed in
`src/app/api/auth/[...all]/route.js` exist. Better Auth limits how often they can be
called, but counts in the memory of each server instance, so on Vercel this is only a weak
limit.

The health check deliberately does not query the database, which would keep Neon's
compute awake around the clock.

## Running with Docker

The image is the alternative to Vercel, and a way to run a production build locally. It
contains no secrets, runs as a non-root user and works with a read-only filesystem.

1. Create `.env` next to `compose.yaml` with `DATABASE_URL`, `BETTER_AUTH_SECRET` and
   `BETTER_AUTH_URL`. Put the values in single quotes, so that Compose does not interpret
   a `$` in them, and restrict the file with `chmod 600 .env`. Only these three variables
   are passed to the container. From inside it, `localhost` is the container itself: a
   database on the same machine is at `host.docker.internal` with Docker Desktop.

2. Build and start it:

   ```bash
   docker compose up -d --build
   ```

It listens only on `127.0.0.1:3000`. Any other address than `http://localhost:3000` needs a
reverse proxy that provides HTTPS. Logs are limited to three files of 10 MB.

Only the files listed in [.dockerignore](../.dockerignore) reach the build, and the base
image is pinned by digest. To update it, look up the current version and its digest,
change both in the [Dockerfile](../Dockerfile), rebuild and repeat the checks:

```bash
docker buildx imagetools inspect node:26-alpine
```

## Backup and restore

All data is in PostgreSQL; the application itself stores nothing.
[backup-and-restore.md](backup-and-restore.md) describes encrypted backups
and how to restore one without bringing back revoked passkeys and sessions.
