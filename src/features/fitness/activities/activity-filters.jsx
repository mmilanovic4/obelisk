"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { DateInput } from "@/components/date-input";
import { PendingButton } from "@/components/pending-button";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";

import {
  MAX_SEARCH_LENGTH,
  PERIODS,
  TIMEZONE_COOKIE,
} from "@/features/fitness/activities/config";
import { activitiesHref } from "@/features/fitness/activities/href";
import { formatDate, parseDate } from "@/lib/datetime";
import { cn } from "@/lib/utils";

const CUSTOM = "custom";

/** Tells the server which day it is here. Returns the timezone. */
function sendTimezone() {
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  document.cookie = `${TIMEZONE_COOKIE}=${encodeURIComponent(timeZone)}; path=/; max-age=31536000; samesite=lax`;
  return timeZone;
}

/** `timezone` is the one the server used for this page. */
export function ActivityFiltersForm({
  filters,
  isFiltered,
  timezone,
  sports,
  dateFormat,
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [values, setValues] = useState({
    q: filters.q ?? "",
    sport: filters.sport ?? "",
    period: filters.period ?? (filters.from || filters.to ? CUSTOM : ""),
    from: filters.from ? formatDate(filters.from, dateFormat) : "",
    to: filters.to ? formatDate(filters.to, dateFormat) : "",
  });
  const [invalid, setInvalid] = useState([]);
  const { view, month, day } = filters;
  // The calendar hides the period, but keeps it for the other views.
  const isCalendar = view === "calendar";
  const kept = isCalendar
    ? { ...filters, q: undefined, sport: undefined, page: undefined }
    : { view, month, day };
  const isCustom = !isCalendar && values.period === CUSTOM;
  const dependsOnToday = isCalendar || !!filters.period;

  // The cookie is missing when a link is opened first, and outdated after a journey.
  useEffect(() => {
    if (dependsOnToday && sendTimezone() !== timezone) router.refresh();
  }, [dependsOnToday, timezone, router]);

  function submit(event) {
    event.preventDefault();
    const { q, sport, period } = values;
    const next = { ...kept, q: q.trim(), sport };
    if (!isCalendar && !isCustom) {
      next.period = period;
      if (period) sendTimezone();
    }
    const bad = ["from", "to"].filter((key) => {
      if (!isCustom || !values[key].trim()) return false;
      next[key] = parseDate(values[key], dateFormat);
      return !next[key];
    });
    setInvalid(bad);
    if (bad.length) return;
    startTransition(() => {
      router.push(activitiesHref(next));
    });
  }

  return (
    <form
      role="search"
      onSubmit={submit}
      className={cn(
        "grid grid-cols-2 items-start gap-3",
        isCalendar
          ? "lg:grid-cols-[2fr_1.5fr_auto]"
          : // Both dates start a second row, so that they stay next to each other.
            ["sm:grid-cols-3", !isCustom && "lg:grid-cols-[2fr_1.5fr_1.5fr_auto]"],
      )}
    >
      <Field className="max-sm:col-span-2">
        <FieldLabel htmlFor="filter-q">Search</FieldLabel>
        <Input
          id="filter-q"
          type="search"
          maxLength={MAX_SEARCH_LENGTH}
          placeholder="Name, exercise, location, notes"
          value={values.q}
          onChange={(event) => setValues({ ...values, q: event.target.value })}
        />
      </Field>
      <Field className={cn(isCalendar && "max-sm:col-span-2")}>
        <FieldLabel htmlFor="filter-sport">Sport</FieldLabel>
        <NativeSelect
          id="filter-sport"
          className="w-full"
          value={values.sport}
          onChange={(event) => setValues({ ...values, sport: event.target.value })}
        >
          <NativeSelectOption value="">All sports</NativeSelectOption>
          {sports.map((sport) => (
            <NativeSelectOption key={sport.id} value={sport.slug}>
              {sport.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      {!isCalendar && (
        <Field>
          <FieldLabel htmlFor="filter-period">Period</FieldLabel>
          <NativeSelect
            id="filter-period"
            className="w-full"
            value={values.period}
            onChange={(event) => setValues({ ...values, period: event.target.value })}
          >
            <NativeSelectOption value="">All time</NativeSelectOption>
            {Object.entries(PERIODS).map(([period, label]) => (
              <NativeSelectOption key={period} value={period}>
                {label}
              </NativeSelectOption>
            ))}
            <NativeSelectOption value={CUSTOM}>Custom range</NativeSelectOption>
          </NativeSelect>
        </Field>
      )}
      {isCustom &&
        ["from", "to"].map((key) => (
          <Field key={key} data-invalid={invalid.includes(key)}>
            <FieldLabel htmlFor={`filter-${key}`}>
              {key === "from" ? "From" : "To"}
            </FieldLabel>
            <DateInput
              id={`filter-${key}`}
              format={dateFormat}
              aria-invalid={invalid.includes(key)}
              value={values[key]}
              onChange={(value) => setValues({ ...values, [key]: value })}
            />
            {invalid.includes(key) && <FieldError>Not a valid date.</FieldError>}
          </Field>
        ))}
      <div className="col-span-full flex gap-2 lg:col-span-1 lg:pt-6.5">
        <PendingButton type="submit" variant="secondary" isPending={isPending}>
          Apply
        </PendingButton>
        {isFiltered && (
          <Button asChild variant="ghost">
            <Link href={activitiesHref(kept)}>Clear filters</Link>
          </Button>
        )}
      </div>
    </form>
  );
}
