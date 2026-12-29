"use client";

import { ArrowDownIcon, ArrowUpIcon, Trash2Icon } from "lucide-react";

import { FormField, UnitInput } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { moveItem, removeItem } from "@/features/fitness/activities/form-state";

import { completeTime, fitsTime, formatTime, parseTime } from "@/lib/datetime";
import { completeTyping, refuseLetters } from "@/lib/typing";

const DURATION_PARTS = [
  { key: "hours", unit: "h", label: "hours" },
  { key: "minutes", unit: "min", label: "minutes" },
  { key: "seconds", unit: "s", label: "seconds" },
];

export function DurationField({ value, onChange, ...field }) {
  function change(key, input) {
    const text = refuseLetters(input, value[key]);
    // A refused letter must not turn a calculated duration into a typed one.
    if (text !== value[key]) onChange({ ...value, [key]: text });
  }
  return (
    <FormField {...field}>
      {({ id, ...control }) => (
        <div className="flex gap-2">
          {DURATION_PARTS.map((part, index) => (
            <UnitInput
              key={part.key}
              {...control}
              id={index === 0 ? id : undefined}
              unit={part.unit}
              aria-label={`${field.label}, ${part.label}`}
              inputMode="numeric"
              autoComplete="off"
              value={value[part.key]}
              onChange={(event) => change(part.key, event.target)}
            />
          ))}
        </div>
      )}
    </FormField>
  );
}

/**
 * A time as text in the user's format. A 24-hour time needs only digits, unlike a
 * 12-hour one, which ends with AM or PM.
 */
export function TimeField({ format, value, onChange, ...field }) {
  const digitsOnly = format === "H24" && {
    inputMode: "numeric",
    onChange: (event) =>
      onChange(completeTyping(event.target, value, completeTime, fitsTime)),
    onBlur: () => onChange(parseTime(value) ?? value),
  };
  return (
    <FormField span="narrow" {...field}>
      {(control) => (
        <Input
          {...control}
          autoComplete="off"
          placeholder={formatTime("18:30", format)}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          {...digitsOnly}
        />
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
