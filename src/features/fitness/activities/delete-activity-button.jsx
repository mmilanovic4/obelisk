"use client";

import { Trash2Icon } from "lucide-react";
import { useRouter } from "next/navigation";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { deleteActivity } from "@/features/fitness/activities/actions";

export function DeleteActivityButton({ id, revision, title }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      title={`Delete ${title}?`}
      description="The activity, its exercises and its recordings will be permanently deleted."
      confirmLabel="Delete"
      action={() => deleteActivity(id, revision)}
      successMessage="Activity deleted."
      onSuccess={() => {
        router.replace("/fitness/activities");
        router.refresh();
      }}
    >
      <Button variant="destructive">
        <Trash2Icon />
        Delete
      </Button>
    </ConfirmDialog>
  );
}
