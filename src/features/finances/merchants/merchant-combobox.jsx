"use client";

import { ChevronsUpDownIcon, PlusIcon } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { merchantKey } from "@/features/finances/merchant";
import { createMerchant } from "@/features/finances/merchants/actions";
import { callAction } from "@/lib/call-action";
import { cn } from "@/lib/utils";

/** Searchable merchant picker that can also create a missing one in place. */
export function MerchantCombobox({ merchants, value, onChange, ...props }) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  // The page may not have them yet.
  const [created, setCreated] = useState([]);
  const [isCreating, startCreating] = useTransition();
  const choices = useRef(0);

  const known = new Set(merchants.map(({ id }) => id));
  const options = [...merchants, ...created.filter(({ id }) => !known.has(id))];
  const selected = options.find(({ id }) => id === value);

  const key = merchantKey(query);
  // An archived one is found by its name, as it cannot be created a second time.
  const matches = options.filter((merchant) =>
    key
      ? key.split(" ").every((word) => merchantKey(merchant.name).includes(word))
      : !merchant.isArchived || merchant.id === value,
  );
  const canCreate = key && !options.some(({ name }) => merchantKey(name) === key);

  function select(id) {
    choices.current += 1;
    onChange(id);
    setIsOpen(false);
    setQuery("");
  }

  function create() {
    const name = query.trim();
    // The user can go on meanwhile, and a later choice must not be replaced.
    const before = choices.current;
    startCreating(async () => {
      const result = await callAction(createMerchant({ name }));
      if (!result.ok) {
        toast.error(result.issues[0]?.message ?? result.message);
        return;
      }
      setCreated((current) => [...current, { id: result.data, name, isArchived: false }]);
      if (choices.current === before) select(result.data);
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
          <span className="truncate">{selected?.name ?? "None"}</span>
          <ChevronsUpDownIcon className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-(--radix-popover-trigger-width) min-w-56 p-0"
      >
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Search or add merchant"
            maxLength={100}
            value={query}
            onValueChange={setQuery}
          />
          <CommandList>
            <CommandGroup>
              {!key && (
                <CommandItem value="none" onSelect={() => select(null)}>
                  <span className="text-muted-foreground">None</span>
                </CommandItem>
              )}
              {matches.map(({ id, name, isArchived }) => (
                <CommandItem
                  key={id}
                  value={id}
                  data-checked={id === value}
                  onSelect={() => select(id)}
                >
                  <span className="min-w-0 wrap-anywhere">
                    {name}
                    {isArchived && " (archived)"}
                  </span>
                </CommandItem>
              ))}
              {canCreate && (
                <CommandItem value="create" disabled={isCreating} onSelect={create}>
                  <PlusIcon />
                  <span className="min-w-0 wrap-anywhere">Create “{query.trim()}”</span>
                </CommandItem>
              )}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
