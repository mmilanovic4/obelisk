import { getPreferences } from "@/features/preferences/queries";
import { describeDevice, formatIpAddress } from "@/features/security/describe-session";
import { PasskeyManager } from "@/features/security/passkey-manager";
import { SessionList } from "@/features/security/session-list";
import { formatDate } from "@/lib/datetime";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Security" };

export default async function SecurityPage() {
  const user = await requireUser();
  const [preferences, passkeys, sessions] = await Promise.all([
    getPreferences(user.id),
    db.passkey.findMany({
      where: { idUser: user.id },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, createdAt: true, deviceType: true, backedUp: true },
    }),
    db.session.findMany({
      where: { idUser: user.id, expiresAt: { gt: new Date() } },
      orderBy: { updatedAt: "desc" },
      // Never the token, which is what signs in.
      select: {
        id: true,
        createdAt: true,
        updatedAt: true,
        ipAddress: true,
        userAgent: true,
      },
    }),
  ]);
  const formatDay = (date) =>
    formatDate(date.toISOString().slice(0, 10), preferences.dateFormat);
  const isCurrent = (session) => session.id === user.idSession;

  return (
    <div className="flex max-w-xl flex-col gap-10">
      <section className="flex flex-col gap-4">
        <div>
          <h2 className="font-medium">Passkeys</h2>
          <p className="text-sm text-muted-foreground">
            Passkeys are the only way to sign in. Keep at least two that do not depend on
            the same device or account, and sign in with each one to test it.
          </p>
        </div>
        <PasskeyManager
          canManageFor={user.canManagePasskeysFor}
          passkeys={passkeys.map((passkey) => ({
            id: passkey.id,
            name: passkey.name ?? "Passkey",
            canSync: passkey.deviceType === "multiDevice",
            isBackedUp: passkey.backedUp,
            createdOn: passkey.createdAt && formatDay(passkey.createdAt),
          }))}
        />
      </section>
      <section className="flex flex-col gap-4">
        <div>
          <h2 className="font-medium">Sessions</h2>
          <p className="text-sm text-muted-foreground">
            Everywhere you are signed in. The names are estimates, and activity is
            recorded at most once a day.
          </p>
        </div>
        <SessionList
          sessions={sessions
            .toSorted((a, b) => isCurrent(b) - isCurrent(a))
            .map((session) => ({
              id: session.id,
              isCurrent: isCurrent(session),
              device: describeDevice(session.userAgent),
              signedInOn: formatDay(session.createdAt),
              lastActiveOn: formatDay(session.updatedAt),
              ipAddress: formatIpAddress(session.ipAddress),
            }))}
        />
      </section>
    </div>
  );
}
