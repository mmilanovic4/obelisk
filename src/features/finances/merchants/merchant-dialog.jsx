"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FieldGrid, TextField } from "@/components/form";
import { FormDialog } from "@/components/form-dialog";
import { createMerchant, renameMerchant } from "@/features/finances/merchants/actions";
import { callAction } from "@/lib/call-action";

/** Adds a merchant, or renames `merchant` if there is one. */
export function MerchantDialog({ merchant, onClose }) {
  const [name, setName] = useState(merchant?.name ?? "");
  const [issues, setIssues] = useState([]);
  const [isPending, startTransition] = useTransition();

  function submit(event) {
    event.preventDefault();
    startTransition(async () => {
      const result = await callAction(
        merchant ? renameMerchant(merchant.id, { name }) : createMerchant({ name }),
      );
      if (!result.ok) {
        setIssues(result.issues);
        if (!result.issues.length) toast.error(result.message);
        return;
      }
      toast.success(`${name.trim()} saved.`);
      onClose();
    });
  }

  return (
    <FormDialog
      title={`${merchant ? "Rename" : "Add"} merchant`}
      size="sm"
      issues={issues}
      isPending={isPending}
      onSubmit={submit}
      onClose={onClose}
    >
      <FieldGrid>
        <TextField
          path="name"
          label="Name"
          hint="The business, not one of its stores."
          span="full"
          maxLength={100}
          value={name}
          onChange={setName}
        />
      </FieldGrid>
    </FormDialog>
  );
}
