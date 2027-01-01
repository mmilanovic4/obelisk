"use client";

import { Trash2Icon } from "lucide-react";
import { useRouter } from "next/navigation";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { transactionsHref } from "@/features/finances/href";
import { deleteTransaction } from "@/features/finances/transactions/actions";

export function DeleteTransactionButton({ id, revision }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      title="Delete this transaction?"
      description="The transaction will be permanently deleted."
      confirmLabel="Delete"
      action={() => deleteTransaction(id, revision)}
      successMessage="Transaction deleted."
      onSuccess={() => {
        router.replace(transactionsHref());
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
