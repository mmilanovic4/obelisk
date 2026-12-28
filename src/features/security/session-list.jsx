"use client";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { signOutOtherSessions, signOutSession } from "@/features/security/actions";

/** The current session is signed out in the sidebar, so it has no button here. */
export function SessionList({ sessions }) {
  const others = sessions.filter((session) => !session.isCurrent);

  return (
    <div className="flex flex-col gap-4">
      <ul className="divide-y rounded-lg border bg-card">
        {sessions.map((session) => (
          <li key={session.id} className="flex items-center gap-2 p-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="truncate font-medium">{session.device}</span>
                {session.isCurrent && <Badge variant="secondary">This device</Badge>}
              </div>
              <p className="text-sm wrap-anywhere text-muted-foreground">
                Signed in {session.signedInOn} · Last active {session.lastActiveOn}
                {session.ipAddress && ` · ${session.ipAddress}`}
              </p>
            </div>
            {!session.isCurrent && (
              <ConfirmDialog
                title={`Sign out ${session.device}?`}
                description="It needs a passkey to sign in again."
                confirmLabel="Sign out"
                action={() => signOutSession(session.id)}
                successMessage="Session signed out."
              >
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={`Sign out ${session.device}, signed in ${session.signedInOn}`}
                >
                  Sign out
                </Button>
              </ConfirmDialog>
            )}
          </li>
        ))}
      </ul>

      {others.length > 1 && (
        <ConfirmDialog
          title="Sign out all other sessions?"
          description="Only this device stays signed in. The others need a passkey to sign in again."
          confirmLabel="Sign out all others"
          action={() => signOutOtherSessions()}
          successMessage="All other sessions signed out."
        >
          <Button variant="outline" className="self-start">
            Sign out all others
          </Button>
        </ConfirmDialog>
      )}
    </div>
  );
}
