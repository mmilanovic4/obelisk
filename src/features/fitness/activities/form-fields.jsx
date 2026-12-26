"use client";

import { ArrowDownIcon, ArrowUpIcon, Trash2Icon } from "lucide-react";
import { createContext, useContext, useId } from "react";

import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { moveItem, removeItem } from "@/features/fitness/activities/form-state";

export const IssuesContext = createContext([]);

export const useIssue = (path) =>
  useContext(IssuesContext).find((issue) => issue.path === path)?.message;

/** Connects a label, a control and the error reported for `path`. */
export function FormField({ path, label, hint, children }) {
  const id = useId();
  const error = useIssue(path);
  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {children({
        id,
        "aria-invalid": !!error,
        "aria-describedby":
          [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ") ||
          undefined,
      })}
      {hint && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </Field>
  );
}

export function TextField({ path, label, value, onChange, ...props }) {
  return (
    <FormField path={path} label={label}>
      {(control) => (
        <Input
          {...control}
          {...props}
          autoComplete="off"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </FormField>
  );
}

const DURATION_PARTS = [
  { key: "hours", unit: "h", label: "hours" },
  { key: "minutes", unit: "min", label: "minutes" },
  { key: "seconds", unit: "s", label: "seconds" },
];

export function DurationField({ path, label, hint, value, onChange }) {
  return (
    <FormField path={path} label={label} hint={hint}>
      {({ id, ...control }) => (
        <div className="flex gap-2">
          {DURATION_PARTS.map((part, index) => (
            <div key={part.key} className="relative flex-1">
              <Input
                {...control}
                id={index === 0 ? id : undefined}
                aria-label={`${label}, ${part.label}`}
                inputMode="numeric"
                autoComplete="off"
                className="pr-9"
                value={value[part.key]}
                onChange={(event) =>
                  onChange({ ...value, [part.key]: event.target.value })
                }
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-muted-foreground"
              >
                {part.unit}
              </span>
            </div>
          ))}
        </div>
      )}
    </FormField>
  );
}

/**
 * Move up, move down and remove, for one item of an ordered list. `onChange` gets
 * a function that calculates the new list from the current one.
 */
export function ItemControls({ label, items, index, onChange }) {
  const { key } = items[index];
  return (
    <div className="flex shrink-0">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Move ${label} up`}
        disabled={index === 0}
        onClick={() => onChange((current) => moveItem(current, key, -1))}
      >
        <ArrowUpIcon />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Move ${label} down`}
        disabled={index === items.length - 1}
        onClick={() => onChange((current) => moveItem(current, key, 1))}
      >
        <ArrowDownIcon />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Remove ${label}`}
        onClick={() => onChange((current) => removeItem(current, key))}
      >
        <Trash2Icon />
      </Button>
    </div>
  );
}
