"use client";

import { ChevronsUpDownIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { CommandItem } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CatalogSearch } from "@/features/fitness/catalog/catalog-search";
import { LabelBadge } from "@/features/fitness/label-badge";

/**
 * Like CatalogCombobox, but for any number of labels, so it stays open after a choice.
 * `onChange` gets a function that calculates the new ids from the current ones.
 */
export function LabelsCombobox({ catalog, value, onChange, ...props }) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = catalog.options.labels.filter((label) => value.includes(label.id));

  function toggle(id) {
    onChange((current) =>
      current.includes(id) ? current.filter((other) => other !== id) : [...current, id],
    );
    setQuery("");
  }

  function create(entry) {
    catalog.create("labels", entry, (id) => {
      onChange((current) => [...current, id]);
      // The user can go on meanwhile and search for the next one.
      setQuery((current) => (current.trim() === entry.name ? "" : current));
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
          className="h-auto min-h-8 w-full justify-between border-input py-1 text-base font-normal md:text-sm"
        >
          {selected.length ? (
            <span className="flex min-w-0 flex-wrap gap-1">
              {selected.map((label) => (
                <LabelBadge key={label.id} label={label} />
              ))}
            </span>
          ) : (
            <span className="text-muted-foreground">Choose labels</span>
          )}
          <ChevronsUpDownIcon className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-(--radix-popover-trigger-width) max-w-80 min-w-56 p-0"
      >
        <CatalogSearch
          type="labels"
          catalog={catalog}
          query={query}
          onQueryChange={setQuery}
          onCreate={create}
          renderOption={(label) => {
            const isChosen = value.includes(label.id);
            return (
              <CommandItem
                key={label.id}
                value={label.id}
                data-checked={isChosen}
                onSelect={() => toggle(label.id)}
              >
                <LabelBadge label={label} />
                {isChosen && <span className="sr-only">(chosen)</span>}
              </CommandItem>
            );
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
