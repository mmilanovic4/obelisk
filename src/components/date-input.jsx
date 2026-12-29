"use client";

import { CalendarIcon } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { completeDate, DATE_FORMATS, formatDate, parseDate } from "@/lib/datetime";
import { completeTyping } from "@/lib/typing";

/**
 * A text field in the user's date format, with the browser's calendar as an
 * alternative. A plain date input would always use the browser's own format.
 *
 * Only the text inside is in that format. `defaultValue` is an ISO date or empty, and
 * `onChange` gets an ISO date, "" for an empty field or null for text that is not a date.
 */
export function DateInput({ defaultValue, onChange, format: currentFormat, ...props }) {
  const pickerRef = useRef(null);
  // After a change of preferences elsewhere, the same text would mean another date.
  const [format] = useState(currentFormat);
  const [text, setText] = useState(defaultValue ? formatDate(defaultValue, format) : "");
  const date = parseDate(text, format);

  function change(next) {
    setText(next);
    onChange(next.trim() ? parseDate(next, format) : "");
  }

  return (
    <div className="relative">
      <Input
        {...props}
        autoComplete="off"
        inputMode="numeric"
        className="pr-9"
        placeholder={DATE_FORMATS[format]}
        value={text}
        onChange={(event) =>
          change(completeTyping(event.target, text, (typed) => completeDate(typed, format)))
        }
        onBlur={() => date && setText(formatDate(date, format))}
      />
      <input
        ref={pickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        className="pointer-events-none absolute right-0 bottom-0 size-8 opacity-0"
        value={date ?? ""}
        onChange={(event) =>
          change(event.target.value ? formatDate(event.target.value, format) : "")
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
