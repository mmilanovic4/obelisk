"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { PendingButton } from "@/components/pending-button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { callAction } from "@/lib/call-action";

/** Asks for confirmation before running a destructive server action. */
export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  action,
  successMessage,
  onSuccess,
  children,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      const result = await callAction(
        action(),
        "The connection was lost, so it is not known whether this was done. Reload the page to check.",
      );
      setIsOpen(false);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(successMessage);
      onSuccess?.();
    });

  return (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogTrigger asChild>{children}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
          <PendingButton variant="destructive" onClick={confirm} isPending={isPending}>
            {confirmLabel}
          </PendingButton>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
