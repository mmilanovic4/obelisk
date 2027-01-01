"use client";

import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { TextLink } from "@/components/text-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { transactionsHref } from "@/features/finances/href";
import { deleteMerchant, setMerchantArchived } from "@/features/finances/merchants/actions";
import { MerchantDialog } from "@/features/finances/merchants/merchant-dialog";
import { callAction } from "@/lib/call-action";

export function MerchantManager({ merchants }) {
  const [query, setQuery] = useState("");
  const [edited, setEdited] = useState(null);

  const needle = query.trim().toLowerCase();
  const visible = merchants
    .filter(({ name }) => name.toLowerCase().includes(needle))
    // The archived ones come last.
    .toSorted((a, b) => a.isArchived - b.isArchived);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex gap-2">
        <Input
          type="search"
          className="max-w-xs"
          placeholder="Search merchants"
          aria-label="Search merchants"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <Button className="ml-auto" onClick={() => setEdited("new")}>
          <PlusIcon />
          Add merchant
        </Button>
      </div>

      {visible.length ? (
        <MerchantTable merchants={visible} onEdit={setEdited} />
      ) : (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>{merchants.length ? "No matches" : "No merchants yet"}</EmptyTitle>
            <EmptyDescription>
              {merchants.length
                ? "Try a different search."
                : "Add one here, with a transaction, or let a JSON import create it."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}

      {edited && (
        <MerchantDialog
          merchant={edited === "new" ? null : edited}
          onClose={() => setEdited(null)}
        />
      )}
    </div>
  );
}

function MerchantTable({ merchants, onEdit }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead className="text-right">Uses</TableHead>
          <TableHead>
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {merchants.map((merchant) => (
          <TableRow key={merchant.id}>
            <TableCell className="font-medium whitespace-normal">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="wrap-anywhere">{merchant.name}</span>
                {merchant.isArchived && <Badge variant="secondary">Archived</Badge>}
              </div>
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {merchant.usageCount ? (
                <TextLink
                  href={transactionsHref({ merchant: merchant.id })}
                  prefetch={false}
                  aria-label={`${merchant.usageCount} with ${merchant.name}`}
                >
                  {merchant.usageCount}
                </TextLink>
              ) : (
                0
              )}
            </TableCell>
            <TableCell className="text-right">
              <MerchantActions merchant={merchant} onEdit={onEdit} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function MerchantActions({ merchant, onEdit }) {
  const { id, name, isArchived, usageCount } = merchant;
  const [isPending, startTransition] = useTransition();

  const toggleArchived = () =>
    startTransition(async () => {
      const result = await callAction(setMerchantArchived(id, !isArchived));
      if (result.ok) toast.success(`${name} ${isArchived ? "restored" : "archived"}.`);
      else toast.error(result.message);
    });

  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Rename ${name}`}
        onClick={() => onEdit(merchant)}
      >
        <PencilIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`${isArchived ? "Restore" : "Archive"} ${name}`}
        title={
          isArchived
            ? "Offer it for new transactions again"
            : "No longer offer it for new transactions"
        }
        disabled={isPending}
        onClick={toggleArchived}
      >
        {isArchived ? <ArchiveRestoreIcon /> : <ArchiveIcon />}
      </Button>
      <ConfirmDialog
        title={`Delete ${name}?`}
        description="This merchant is not used by any transaction. Deleting it cannot be undone."
        confirmLabel="Delete"
        action={() => deleteMerchant(id)}
        successMessage={`${name} deleted.`}
      >
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={
            usageCount ? `${name} is in use and cannot be deleted` : `Delete ${name}`
          }
          disabled={usageCount > 0}
        >
          <Trash2Icon />
        </Button>
      </ConfirmDialog>
    </>
  );
}
