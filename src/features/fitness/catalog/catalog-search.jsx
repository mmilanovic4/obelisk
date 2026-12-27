"use client";

import { PlusIcon } from "lucide-react";

import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { CATALOG } from "@/features/fitness/catalog/config";
import { slugify } from "@/lib/slug";

/**
 * What a catalog picker opens: the matching options, and one that creates the entry
 * that was searched for if there is none. `children` come before the options.
 */
export function CatalogSearch({
  type,
  catalog,
  query,
  onQueryChange,
  onCreate,
  renderOption,
  children,
}) {
  const { singular } = CATALOG[type];
  const options = catalog.options[type];
  const name = query.trim();
  const words = name.toLowerCase().split(/\s+/);
  const matches = options.filter((option) =>
    words.every((word) => option.name.toLowerCase().includes(word)),
  );
  const slug = slugify(name);
  const canCreate = slug && !options.some((option) => option.slug === slug);

  return (
    <Command shouldFilter={false}>
      <CommandInput
        placeholder={`Search or add ${singular}`}
        value={query}
        onValueChange={onQueryChange}
      />
      <CommandList>
        <CommandGroup>
          {children}
          {matches.map(renderOption)}
          {canCreate && (
            <CommandItem
              value="create"
              disabled={catalog.isCreating}
              onSelect={() => onCreate({ name, slug })}
            >
              <PlusIcon />
              Create “{name}”
            </CommandItem>
          )}
          {!matches.length && !canCreate && (
            <p className="p-2 text-sm text-muted-foreground">Nothing found.</p>
          )}
        </CommandGroup>
      </CommandList>
    </Command>
  );
}
