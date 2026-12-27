"use client";

import { ChevronsUpDownIcon } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { CommandItem } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CatalogSearch } from "@/features/fitness/catalog/catalog-search";
import { CATALOG } from "@/features/fitness/catalog/config";
import { cn } from "@/lib/utils";

/**
 * Searchable catalog picker that can also create a missing entry in place.
 * `catalog` holds the options of every type, and what creates another one.
 */
export function CatalogCombobox({
  type,
  catalog,
  value,
  onChange,
  clearable = false,
  ...props
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const choices = useRef(0);
  const selected = catalog.options[type].find((option) => option.id === value);

  function select(id) {
    choices.current += 1;
    onChange(id);
    setIsOpen(false);
    setQuery("");
  }

  function create(entry) {
    // The user can go on meanwhile, and a later choice must not be replaced.
    const before = choices.current;
    catalog.create(type, entry, (id) => {
      if (choices.current === before) select(id);
    });
  }

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          {...props}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={isOpen}
          className={cn(
            "w-full justify-between border-input text-base font-normal md:text-sm",
            !selected && "text-muted-foreground",
          )}
        >
          <span className="truncate">
            {selected?.name ?? `Choose ${CATALOG[type].singular}`}
          </span>
          <ChevronsUpDownIcon className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-(--radix-popover-trigger-width) min-w-56 p-0"
      >
        <CatalogSearch
          type={type}
          catalog={catalog}
          query={query}
          onQueryChange={setQuery}
          onCreate={create}
          renderOption={(option) => (
            <CommandItem
              key={option.id}
              value={option.id}
              data-checked={option.id === value}
              onSelect={() => select(option.id)}
            >
              {option.name}
            </CommandItem>
          )}
        >
          {clearable && !query.trim() && (
            <CommandItem value="none" onSelect={() => select(null)}>
              <span className="text-muted-foreground">None</span>
            </CommandItem>
          )}
        </CatalogSearch>
      </PopoverContent>
    </Popover>
  );
}
