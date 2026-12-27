# Obelisk

A self-hosted dashboard for managing personal data across life domains.

Fitness is the first module: record activities by hand or import them as JSON
written by an AI assistant, and manage the sports, exercises, locations and
devices they refer to. Obelisk is private, built for one user and signs in with
passkeys only.

## Stack

Next.js (App Router), React, JavaScript, Tailwind CSS, shadcn/ui, Prisma,
PostgreSQL on Neon, Better Auth, Zod and Docker.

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
options. The tests create and drop databases of their own there:

```bash
TEST_DATABASE_URL=postgresql://postgres:dev@127.0.0.1:5432/postgres npm test
```

There is only one Neon database, and it holds real data. For experiments, start a
disposable PostgreSQL and point both database variables at it:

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

## Database migrations

Migrations use the direct connection and are always applied by hand, never when
the app starts. Review the SQL in `prisma/migrations`, check what is pending, then
apply it:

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

This creates the user with the initial sports and prints a setup link. Open it in
the browser that will hold the passkey and choose **Create passkey**. The link
works once and expires after 30 minutes; only a hash of it is stored. If it
expires, print a new one:

```bash
npm run admin -- setup-link
```

Then add a second passkey under **Settings → Security**, one that does not depend on
the same device or account, and sign in with it once to test it. The last passkey
cannot be removed. Removing one signs out every other device. Adding and removing
passkeys requires confirming a passkey within the last five minutes.

### Recovery

If every passkey is lost, the same command gives access again. Anyone who can run
it already has the database credentials. Add `--revoke-passkeys` if a device was
stolen. It deletes all passkeys and sessions and issues the new link in one
transaction, and sign-ins that are still in progress fail. The app can keep running:

```bash
npm run admin -- setup-link --revoke-passkeys
```

### Hostname changes

A passkey belongs to the hostname in `BETTER_AUTH_URL` (the WebAuthn relying party
ID) and works only there:

- `localhost` and the Tailscale hostname need separate passkeys.
- Renaming the Raspberry Pi or the tailnet makes all existing passkeys unusable.
  Update `BETTER_AUTH_URL`, restart, and run `setup-link --revoke-passkeys`. The
  flag matters: Obelisk cannot tell that old passkeys no longer work, and would
  count them when protecting the last one.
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
- **Calendar** shows one month, and the cards then add up that month. The search and the
  sport filter apply to it. The period does not, but the other views get it back.
- **Today** is the date in the browser's timezone, which the browser sends in the
  `timezone` cookie. This week, month and year are the whole calendar periods around it.
  Weeks start on Monday.

## JSON import

[json-import.md](json-import.md) describes the format and is written to
be handed to an AI assistant.

## Docker image

Build for ARM64 on another machine, not on the Raspberry Pi:

```bash
docker buildx build --platform linux/arm64 -t obelisk:latest --load .
```

Only the files listed in [.dockerignore](../.dockerignore) reach the build, and the base
image is pinned by digest. To update it, about once a month and after Node.js security
releases, look up the current version and its digest, change both in the
[Dockerfile](../Dockerfile), rebuild and repeat the checks:

```bash
docker buildx imagetools inspect node:26-alpine
```

The image contains no secrets, runs as a non-root user and works with a read-only
filesystem. Its health check deliberately does not query the database, which
would keep Neon's compute awake around the clock.

## Deployment to the Raspberry Pi

> These steps have **not been executed yet**. Everything above has been verified
> against a disposable local database.

1. Copy the image and the Compose file:

   ```bash
   docker save obelisk:latest | gzip | ssh pi@raspberrypi 'gunzip | docker load'
   ```

   ```bash
   scp compose.yaml pi@raspberrypi:~/obelisk/
   ```

2. In `~/obelisk` on the Raspberry Pi, create `.env` with `DATABASE_URL`,
   `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL`, for example
   `https://raspberrypi.your-tailnet.ts.net`. Put the values in single quotes, so
   that Compose does not interpret a `$` in them, and restrict the file with
   `chmod 600 .env`. Only these three variables are passed to the container.

3. Start the container. It listens only on `127.0.0.1:3000`:

   ```bash
   docker compose up -d --no-build
   ```

4. Enable MagicDNS and HTTPS certificates in the Tailscale admin console, then
   publish the app inside the tailnet:

   ```bash
   sudo tailscale serve --bg 3000
   ```

   ```bash
   tailscale serve status
   ```

   This works alongside the exit node. Do not use `tailscale funnel`, which would
   expose Obelisk to the internet.

5. From a development checkout, run `npm run admin -- create-user …` with
   `DATABASE_URL` and `BETTER_AUTH_URL` set to the production values, and open the
   printed link. If the account already exists, use `setup-link`.

To update, apply pending migrations, then repeat steps 1 and 3. Logs are limited
to three files of 10 MB.

## Backup and restore

All data is in PostgreSQL; the container is stateless.
[backup-and-restore.md](backup-and-restore.md) describes encrypted backups
and how to restore one without bringing back revoked passkeys and sessions.
