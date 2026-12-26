"use client";

import { CalendarIcon } from "lucide-react";
import { useRef } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { DATE_FORMATS, formatDate, parseDate } from "@/lib/datetime";

/**
 * A text field in the user's date format, with the browser's calendar as an
 * alternative. A plain date input would always use the browser's own format.
 */
export function DateInput({ value, onChange, format, ...props }) {
  const pickerRef = useRef(null);
  return (
    <div className="relative">
      <Input
        {...props}
        autoComplete="off"
        className="pr-9"
        placeholder={DATE_FORMATS[format]}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <input
        ref={pickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        className="pointer-events-none absolute right-0 bottom-0 size-8 opacity-0"
        value={parseDate(value, format) ?? ""}
        onChange={(event) =>
          onChange(event.target.value ? formatDate(event.target.value, format) : "")
        }
      />
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label="Open calendar"
        className="absolute top-1/2 right-0.5 -translate-y-1/2"
        onClick={() => pickerRef.current?.showPicker()}
      >
        <CalendarIcon />
      </Button>
    </div>
  );
}
