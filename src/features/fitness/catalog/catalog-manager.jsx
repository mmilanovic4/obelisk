"use client";

import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { TextLink } from "@/components/text-link";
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
import { deleteCatalogEntry } from "@/features/fitness/catalog/actions";
import { CATALOG } from "@/features/fitness/catalog/config";
import { EntryDialog } from "@/features/fitness/catalog/entry-dialog";
import { exerciseHref } from "@/features/fitness/exercises/href";
import { LabelBadge } from "@/features/fitness/label-badge";
import { SportIcon } from "@/features/fitness/sport-icon";

export function CatalogManager({ type, entries }) {
  const { label, singular } = CATALOG[type];
  const [query, setQuery] = useState("");
  const [edited, setEdited] = useState(null);

  const needle = query.trim().toLowerCase();
  const visible = entries.filter((entry) =>
    [entry.name, entry.slug, entry.manufacturer, entry.model].some((value) =>
      value?.toLowerCase().includes(needle),
    ),
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        <Input
          type="search"
          className="max-w-xs"
          placeholder={`Search ${label.toLowerCase()}`}
          aria-label={`Search ${label.toLowerCase()}`}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <Button className="ml-auto" onClick={() => setEdited("new")}>
          <PlusIcon />
          Add {singular}
        </Button>
      </div>

      {visible.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>
              {entries.length ? "No matches" : `No ${label.toLowerCase()} yet`}
            </EmptyTitle>
            <EmptyDescription>
              {entries.length
                ? "Try a different search."
                : `Add one here, or let a JSON import create it.`}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead className="hidden sm:table-cell">Slug</TableHead>
              <TableHead className="text-right">Uses</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map((entry) => (
              <TableRow key={entry.id}>
                <TableCell className="font-medium whitespace-normal">
                  {type === "sports" ? (
                    <div className="flex items-center gap-2.5">
                      <SportIcon sport={entry} />
                      {entry.name}
                    </div>
                  ) : type === "labels" ? (
                    <LabelBadge label={entry} />
                  ) : type === "exercises" ? (
                    // One request for each exercise would be too many.
                    <TextLink href={exerciseHref(entry.id)} prefetch={false}>
                      {entry.name}
                    </TextLink>
                  ) : (
                    entry.name
                  )}
                </TableCell>
                <TableCell className="hidden font-mono text-xs text-muted-foreground sm:table-cell">
                  {entry.slug}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {entry.usageCount}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Edit ${entry.name}`}
                    onClick={() => setEdited(entry)}
                  >
                    <PencilIcon />
                  </Button>
                  <ConfirmDialog
                    title={`Delete ${entry.name}?`}
                    description={`This ${singular} is not used by any activity. Deleting it cannot be undone.`}
                    confirmLabel="Delete"
                    action={() => deleteCatalogEntry(type, entry.id)}
                    successMessage={`${entry.name} deleted.`}
                  >
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={
                        entry.usageCount
                          ? `${entry.name} is in use and cannot be deleted`
                          : `Delete ${entry.name}`
                      }
                      disabled={entry.usageCount > 0}
                    >
                      <Trash2Icon />
                    </Button>
                  </ConfirmDialog>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {edited && (
        <EntryDialog
          type={type}
          entry={edited === "new" ? null : edited}
          onClose={() => setEdited(null)}
        />
      )}
    </div>
  );
}
