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
import { deleteCategory, setCategoryArchived } from "@/features/finances/categories/actions";
import { CategoryDialog } from "@/features/finances/categories/category-dialog";
import { CategoryName } from "@/features/finances/category-mark";
import { TYPES } from "@/features/finances/config";
import { transactionsHref } from "@/features/finances/href";
import { callAction } from "@/lib/call-action";

export function CategoryManager({ categories }) {
  const [query, setQuery] = useState("");
  const [edited, setEdited] = useState(null);

  const needle = query.trim().toLowerCase();
  const visible = categories.filter(({ name, slug }) =>
    [name, slug].some((value) => value.toLowerCase().includes(needle)),
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex gap-2">
        <Input
          type="search"
          className="max-w-xs"
          placeholder="Search categories"
          aria-label="Search categories"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <Button className="ml-auto" onClick={() => setEdited("new")}>
          <PlusIcon />
          Add category
        </Button>
      </div>

      {visible.length === 0 && (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>{categories.length ? "No matches" : "No categories yet"}</EmptyTitle>
            <EmptyDescription>
              {categories.length
                ? "Try a different search."
                : "Add one here, or let a JSON import create it."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}

      {Object.entries(TYPES).map(([type, { plural }]) => {
        const ofType = visible.filter((category) => category.type === type);
        if (!ofType.length) return null;
        return (
          <section key={type} aria-labelledby={`type-${type}`} className="flex flex-col gap-3">
            <h2 id={`type-${type}`} className="font-medium">
              {plural}
            </h2>
            <CategoryTable
              // The archived ones come last.
              categories={ofType.toSorted((a, b) => a.isArchived - b.isArchived)}
              onEdit={setEdited}
            />
          </section>
        );
      })}

      {edited && (
        <CategoryDialog
          category={edited === "new" ? null : edited}
          onClose={() => setEdited(null)}
        />
      )}
    </div>
  );
}

function CategoryTable({ categories, onEdit }) {
  return (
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
        {categories.map((category) => (
          <TableRow key={category.id}>
            <TableCell className="font-medium whitespace-normal">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <CategoryName category={category} />
                {category.isArchived && <Badge variant="secondary">Archived</Badge>}
              </div>
            </TableCell>
            <TableCell className="hidden font-mono text-xs text-muted-foreground sm:table-cell">
              {category.slug}
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {category.usageCount ? (
                <TextLink
                  href={transactionsHref({ category: category.slug })}
                  prefetch={false}
                  aria-label={`${category.usageCount} in ${category.name}`}
                >
                  {category.usageCount}
                </TextLink>
              ) : (
                0
              )}
            </TableCell>
            <TableCell className="text-right">
              <CategoryActions category={category} onEdit={onEdit} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function CategoryActions({ category, onEdit }) {
  const { id, name, isArchived, usageCount } = category;
  const [isPending, startTransition] = useTransition();

  const toggleArchived = () =>
    startTransition(async () => {
      const result = await callAction(setCategoryArchived(id, !isArchived));
      if (result.ok) toast.success(`${name} ${isArchived ? "restored" : "archived"}.`);
      else toast.error(result.message);
    });

  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Edit ${name}`}
        onClick={() => onEdit(category)}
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
        description="This category is not used by any transaction. Deleting it cannot be undone."
        confirmLabel="Delete"
        action={() => deleteCategory(id)}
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
