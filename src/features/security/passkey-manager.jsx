"use client";

import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { removePasskey, renamePasskey } from "@/features/security/actions";
import { callPasskey } from "@/features/security/call-passkey";
import {
  describePasskeyError,
  isConnectionError,
} from "@/features/security/passkey-error";
import { authClient } from "@/lib/auth-client";
import { callAction } from "@/lib/call-action";

export function PasskeyManager({ passkeys, canManageFor }) {
  const router = useRouter();
  const canManage = canManageFor > 0;
  const [isPending, setIsPending] = useState(false);
  const [renamed, setRenamed] = useState(null);

  useEffect(() => {
    if (!canManageFor) return;
    const timer = setTimeout(() => router.refresh(), canManageFor);
    return () => clearTimeout(timer);
  }, [canManageFor, router]);

  async function run(ceremony, success) {
    setIsPending(true);
    const { error } = await callPasskey(ceremony);
    setIsPending(false);
    if (error) {
      const message = describePasskeyError(error);
      if (message) toast.error(message);
      // Without a connection, refreshing would replace the page by an error.
      if (!isConnectionError(error)) router.refresh();
      return;
    }
    toast.success(success);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="divide-y rounded-lg border bg-card">
        {passkeys.map((passkey) => (
          <li key={passkey.id} className="flex items-center gap-2 p-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="truncate font-medium">{passkey.name}</span>
                <Badge variant="secondary">
                  {passkey.canSync ? "Can sync between devices" : "One device only"}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                {passkey.createdOn && `Added ${passkey.createdOn} · `}
                {passkey.isBackedUp ? "Backed up" : "Not backed up"} when last used
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Rename ${passkey.name}`}
              onClick={() => setRenamed(passkey)}
            >
              <PencilIcon />
            </Button>
            <ConfirmDialog
              title={`Remove ${passkey.name}?`}
              description="It can no longer be used to sign in, and every other device is signed out. Also delete it from your device or password manager."
              confirmLabel="Remove"
              action={() => removePasskey(passkey.id)}
              successMessage="Passkey removed."
            >
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Remove ${passkey.name}`}
                disabled={passkeys.length === 1 || !canManage}
              >
                <Trash2Icon />
              </Button>
            </ConfirmDialog>
          </li>
        ))}
      </ul>

      {canManage ? (
        <Button
          className="self-start"
          disabled={isPending}
          onClick={() =>
            run((options) => authClient.passkey.addPasskey({}, options), "Passkey added.")
          }
        >
          <PlusIcon />
          Add passkey
        </Button>
      ) : (
        <div className="flex flex-col items-start gap-2">
          <p className="text-sm text-muted-foreground">
            Confirm your passkey to add or remove passkeys during the next five minutes.
          </p>
          <Button
            variant="outline"
            disabled={isPending}
            onClick={() =>
              run(
                (options) => authClient.signIn.passkey({}, options),
                "Passkey confirmed.",
              )
            }
          >
            Confirm passkey
          </Button>
        </div>
      )}

      {renamed && <RenameDialog passkey={renamed} onClose={() => setRenamed(null)} />}
    </div>
  );
}

function RenameDialog({ passkey, onClose }) {
  const [name, setName] = useState(passkey.name);
  const [error, setError] = useState(null);
  const [isPending, startTransition] = useTransition();

  function submit(event) {
    event.preventDefault();
    startTransition(async () => {
      const result = await callAction(renamePasskey({ id: passkey.id, name }));
      if (!result.ok) {
        setError(result.issues[0]?.message ?? result.message);
        return;
      }
      toast.success("Passkey renamed.");
      onClose();
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent aria-describedby={undefined}>
        <form onSubmit={submit}>
          <fieldset disabled={isPending} className="grid min-w-0 gap-4">
            <DialogHeader>
              <DialogTitle>Rename passkey</DialogTitle>
            </DialogHeader>
            <Field data-invalid={!!error}>
              <FieldLabel htmlFor="passkey-name">Name</FieldLabel>
              <Input
                id="passkey-name"
                value={name}
                maxLength={60}
                aria-invalid={!!error}
                onChange={(event) => setName(event.target.value)}
              />
              {error && <FieldError>{error}</FieldError>}
            </Field>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                Save
              </Button>
            </DialogFooter>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}
