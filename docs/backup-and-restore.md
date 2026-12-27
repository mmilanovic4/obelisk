# Backup and restore

Neon can restore to a recent point in time, currently within the last 6 hours. Its
branches and snapshots last longer, but are in the same project as the database and
disappear together with it. Keep independent backups as well.

Backups are made by hand; nothing makes them on a schedule.

A backup must never bring back access that was revoked after it was made: a removed
passkey of a stolen phone, an old session or an unused setup link. These backups
therefore leave out the contents of `Passkey`, `Session`, `Verification` and
`SetupCredential`, and a restore ends with registering passkeys again.

## Preparation

The commands need Docker, [age](https://age-encryption.org) (`brew install age`) and a
network that allows outgoing connections to port 5432.

Create a key once, in a folder of your own **outside every Git checkout**. The key
decrypts all backups, so it must never be committed or copied into an image:

```bash
(umask 077 && mkdir -p ~/.obelisk && age-keygen -o ~/.obelisk/backup.key)
```

It prints the public key, which starts with `age1` and is all that is needed to make
backups. Move the file `~/.obelisk/backup.key` to a password manager and delete it from
the disk. Without it, the backups cannot be read.

As a second line of defence, `.gitignore` and `.dockerignore` exclude `*.key` and every
`*.dump*` file. They cannot recognise a key that has another name.

## Backup

First check that the database is the expected one and that its tables are in the
`public` schema, because the list of excluded tables names that schema:

```bash
npm run admin -- check-database --migrated
```

Then run this in `bash`, with `DATABASE_URL_UNPOOLED` exported and the public key in
`BACKUP_RECIPIENT`. Nothing unencrypted is written to the disk, and the file only gets
its final name when both the dump and the encryption succeeded:

```bash
(
  set -euo pipefail
  umask 077
  file="obelisk-$(date -u +%Y%m%dT%H%M%SZ).dump.age"
  docker run --rm -e DATABASE_URL_UNPOOLED -e PGSSLROOTCERT=system \
    postgres:18-alpine sh -c 'exec pg_dump --format=custom --no-owner --no-privileges \
      --exclude-table-data="public.\"Passkey\"" \
      --exclude-table-data="public.\"Session\"" \
      --exclude-table-data="public.\"Verification\"" \
      --exclude-table-data="public.\"SetupCredential\"" \
      "$DATABASE_URL_UNPOOLED"' \
    | age -r "$BACKUP_RECIPIENT" -o "$file.partial"
  mv "$file.partial" "$file"
  echo "Saved $file"
)
```

`PGSSLROOTCERT=system` makes `pg_dump` verify Neon's certificate against the public
certificate authorities. It requires `sslmode=verify-full` in the URL. With the weaker
`sslmode=require`, which Neon's console suggests, PostgreSQL refuses to connect: change
the mode in the URL, not the certificate setting. The URL must not contain options that
only Prisma knows, such as `schema`. Leave out `PGSSLROOTCERT` only for a local server
without TLS. `pg_dump` must not be older than the server.

Make a backup before every migration and at regular intervals, keep several versions,
and keep at least one copy somewhere other than the machine that made it.

## Restore

Restore into a new, empty database, never over the live one, and keep Obelisk offline
until the end.

1. Stop the app, so that nobody uses either database meanwhile. In Vercel, use
   **Settings → General → Pause Project**; visitors then get an error 503. With Docker,
   run `docker compose down`.

2. Put the key back in `~/.obelisk/backup.key`, with `chmod 600`, for the duration of
   the restore only. Create an empty database, export its direct connection as
   `TARGET_URL`, and restore into it. The same rules apply to this URL, including `sslmode=verify-full`:

   ```bash
   (
     set -euo pipefail
     age -d -i ~/.obelisk/backup.key obelisk-20261226T120000Z.dump.age \
       | docker run --rm -i -e TARGET_URL -e PGSSLROOTCERT=system postgres:18-alpine \
         sh -c 'exec pg_restore --no-owner --no-privileges --exit-on-error \
           --single-transaction -d "$TARGET_URL"'
     echo "Restored"
   )
   ```

   Continue only if it printed `Restored`. After an error the database is still empty.
   Then delete the key from the disk again.

3. Point `DATABASE_URL` and `DATABASE_URL_UNPOOLED` of the checkout at the restored
   database and check that both lead to it, that the application finds its tables, and
   that no migration is pending:

   ```bash
   npm run admin -- check-database --migrated
   ```

   ```bash
   npm run db:status
   ```

4. Compare the contents with what you expect. There must be exactly one user:

   ```sql
   SELECT (SELECT count(*) FROM "User") AS users,
          (SELECT count(*) FROM "Activity") AS activities,
          (SELECT count(*) FROM "ActivityExerciseSet") AS sets,
          (SELECT count(*) FROM "ActivityRecording") AS recordings,
          (SELECT max("date") FROM "Activity") AS latest;
   ```

5. If the database URL or `BETTER_AUTH_SECRET` may have leaked, replace them now. A new
   secret only signs everyone out.

6. Revoke whatever access the database still contains, and print a new setup link:

   ```bash
   npm run admin -- setup-link --revoke-passkeys
   ```

7. Change `DATABASE_URL`, and the secret if it was replaced, in the environment variables
   in Vercel. Resume the project and redeploy at once: the existing deployment keeps the
   old values, so do not open the app until the new one is online. With Docker, change
   `.env` and start the container. Then register a passkey with the link; if it has
   expired, print a new one. Delete old passkeys from your devices, because they no longer
   work.

Steps 5 to 7 are just as necessary after restoring to a point in time in Neon, which
does bring back old passkeys and sessions. Keep the app stopped during such a restore.

Rehearse a restore into a disposable local database once, and again after changing
anything about the backups. A backup that was never restored is not a backup yet.
