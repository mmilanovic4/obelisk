import { getPreferences } from "@/features/preferences/queries";
import { PasskeyManager } from "@/features/security/passkey-manager";
import { formatDate } from "@/lib/datetime";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Security" };

export default async function SecurityPage() {
  const user = await requireUser();
  const [preferences, passkeys] = await Promise.all([
    getPreferences(user.id),
    db.passkey.findMany({
      where: { idUser: user.id },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, createdAt: true, deviceType: true, backedUp: true },
    }),
  ]);

  return (
    <section className="flex max-w-xl flex-col gap-4">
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
          createdOn:
            passkey.createdAt &&
            formatDate(
              passkey.createdAt.toISOString().slice(0, 10),
              preferences.dateFormat,
            ),
        }))}
      />
    </section>
  );
}
