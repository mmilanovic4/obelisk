"use client";

import { CalendarIcon } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import {
  completeDate,
  DATE_FORMATS,
  fitsDate,
  formatDate,
  parseDate,
} from "@/lib/datetime";
import { completeTyping } from "@/lib/typing";

/**
 * Opens and closes the browser's calendar with a button. The browser itself closes it on
 * every press outside, before the page is told, and the click would open it again. It is
 * therefore watched while it is open, to know that this press has just closed it.
 */
function useCalendar() {
  const inputRef = useRef(null);
  const lastOpenRef = useRef(-Infinity);
  const isClosingRef = useRef(false);

  function watch() {
    // Without support for :open, the calendar opens again as described above.
    if (!CSS.supports("selector(:open)") || !inputRef.current?.matches(":open")) return;
    lastOpenRef.current = performance.now();
    requestAnimationFrame(watch);
  }

  function handlePointerDown() {
    isClosingRef.current = performance.now() - lastOpenRef.current < 100;
  }

  function handleClick(event) {
    // A click from the keyboard has no detail, and no press before it.
    if (event.detail > 0 && isClosingRef.current) return;
    inputRef.current?.showPicker();
    watch();
  }

  return { inputRef, onPointerDown: handlePointerDown, onClick: handleClick };
}

/**
 * A text field in the user's date format, with the browser's calendar as an
 * alternative. A plain date input would always use the browser's own format.
 *
 * Only the text inside is in that format. `defaultValue` is an ISO date or empty, and
 * `onChange` gets an ISO date, "" for an empty field or null for text that is not a date.
 */
export function DateInput({ defaultValue, onChange, format: currentFormat, ...props }) {
  const { inputRef, ...calendarButton } = useCalendar();
  // After a change of preferences elsewhere, the same text would mean another date.
  const [format] = useState(currentFormat);
  const [text, setText] = useState(defaultValue ? formatDate(defaultValue, format) : "");
  const date = parseDate(text, format);

  const complete = (typed) => completeDate(typed, format);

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
          change(completeTyping(event.target, text, complete, fitsDate))
        }
        onBlur={() => date && setText(formatDate(date, format))}
      />
      <input
        ref={inputRef}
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
        {...calendarButton}
      >
        <CalendarIcon />
      </Button>
    </div>
  );
}
