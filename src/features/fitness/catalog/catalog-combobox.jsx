"use client";

import { ChevronsUpDownIcon, PlusIcon } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CATALOG } from "@/features/fitness/catalog/config";
import { slugify } from "@/lib/slug";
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
  const { singular } = CATALOG[type];
  const options = catalog.options[type];
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const choices = useRef(0);

  const name = query.trim();
  const words = name.toLowerCase().split(/\s+/);
  const matches = options.filter((option) =>
    words.every((word) => option.name.toLowerCase().includes(word)),
  );
  const slug = slugify(name);
  const canCreate = slug && !options.some((option) => option.slug === slug);
  const selected = options.find((option) => option.id === value);

  function select(id) {
    choices.current += 1;
    onChange(id);
    setIsOpen(false);
    setQuery("");
  }

  function create() {
    // The user can go on meanwhile, and a later choice must not be replaced.
    const before = choices.current;
    catalog.create(type, { name, slug }, (id) => {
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
          <span className="truncate">{selected?.name ?? `Choose ${singular}`}</span>
          <ChevronsUpDownIcon className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-(--radix-popover-trigger-width) min-w-56 p-0"
      >
        <Command shouldFilter={false}>
          <CommandInput
            placeholder={`Search or add ${singular}`}
            value={query}
            onValueChange={setQuery}
          />
          <CommandList>
            <CommandGroup>
              {clearable && !name && (
                <CommandItem value="none" onSelect={() => select(null)}>
                  <span className="text-muted-foreground">None</span>
                </CommandItem>
              )}
              {matches.map((option) => (
                <CommandItem
                  key={option.id}
                  value={option.id}
                  data-checked={option.id === value}
                  onSelect={() => select(option.id)}
                >
                  {option.name}
                </CommandItem>
              ))}
              {canCreate && (
                <CommandItem
                  value="create"
                  disabled={catalog.isCreating}
                  onSelect={create}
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
      </PopoverContent>
    </Popover>
  );
}
