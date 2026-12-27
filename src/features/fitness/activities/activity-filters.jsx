"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { DateInput } from "@/components/date-input";
import { PendingButton } from "@/components/pending-button";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";

import { MAX_SEARCH_LENGTH } from "@/features/fitness/activities/config";
import { formatDate, parseDate } from "@/lib/datetime";

export function ActivityFiltersForm({ filters, sports, dateFormat }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [values, setValues] = useState({
    q: filters.q ?? "",
    sport: filters.sport ?? "",
    from: filters.from ? formatDate(filters.from, dateFormat) : "",
    to: filters.to ? formatDate(filters.to, dateFormat) : "",
  });
  const [invalid, setInvalid] = useState([]);
  const isFiltered = !!(filters.q || filters.sport || filters.from || filters.to);

  function submit(event) {
    event.preventDefault();
    const params = new URLSearchParams();
    const { q, sport } = values;
    if (q.trim()) params.set("q", q.trim());
    if (sport) params.set("sport", sport);
    const bad = ["from", "to"].filter((key) => {
      if (!values[key].trim()) return false;
      const date = parseDate(values[key], dateFormat);
      if (date) params.set(key, date);
      return !date;
    });
    setInvalid(bad);
    if (bad.length) return;
    startTransition(() => {
      router.push(`/fitness/activities?${params}`);
    });
  }

  return (
    <form
      role="search"
      onSubmit={submit}
      className="grid grid-cols-2 items-start gap-3 lg:grid-cols-[2fr_1.5fr_1fr_1fr_auto]"
    >
      <Field className="col-span-2 sm:col-span-1">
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
      <Field className="col-span-2 sm:col-span-1">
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
      {["from", "to"].map((key) => (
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
      <div className="col-span-2 flex gap-2 lg:col-span-1 lg:pt-6.5">
        <PendingButton type="submit" variant="secondary" isPending={isPending}>
          Apply
        </PendingButton>
        {isFiltered && (
          <Button asChild variant="ghost">
            <Link href="/fitness/activities">Clear filters</Link>
          </Button>
        )}
      </div>
    </form>
  );
}
