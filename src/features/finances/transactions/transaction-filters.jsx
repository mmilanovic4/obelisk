"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { DateInput } from "@/components/date-input";
import { PendingButton } from "@/components/pending-button";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { KINDS, TYPES } from "@/features/finances/config";
import { transactionsHref } from "@/features/finances/href";
import { sendTimezone, useTimezone } from "@/hooks/use-timezone";
import { PERIODS } from "@/lib/period-config";
import { MAX_SEARCH_LENGTH } from "@/lib/search";

const CUSTOM = "custom";

function FilterSelect({ id, label, all, value, onChange, children }) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <NativeSelect
        id={id}
        className="w-full"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <NativeSelectOption value="">{all}</NativeSelectOption>
        {children}
      </NativeSelect>
    </Field>
  );
}

/** `timezone` is the one the server used for this page. */
export function TransactionFilters({
  filters,
  isFiltered,
  timezone,
  categories,
  merchants,
  currencies,
  dateFormat,
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [values, setValues] = useState({
    q: filters.q ?? "",
    kind: filters.kind ?? "",
    category: filters.category ?? "",
    merchant: filters.merchant ?? "",
    currency: filters.currency ?? "",
    period: filters.period ?? (filters.from || filters.to ? CUSTOM : ""),
    from: filters.from ?? "",
    to: filters.to ?? "",
  });
  const [invalid, setInvalid] = useState([]);
  const isCustom = values.period === CUSTOM;
  const change = (key) => (value) => setValues({ ...values, [key]: value });

  useTimezone(timezone, !!filters.period);

  function submit(event) {
    event.preventDefault();
    const { q, period, from, to, ...choices } = values;
    const bad = ["from", "to"].filter((key) => isCustom && values[key] === null);
    setInvalid(bad);
    if (bad.length) return;
    if (!isCustom && period) sendTimezone();
    const dates = isCustom ? { from, to } : { period };
    startTransition(() => {
      router.push(transactionsHref({ q: q.trim(), ...choices, ...dates }));
    });
  }

  return (
    <form
      role="search"
      onSubmit={submit}
      className="grid grid-cols-2 items-start gap-3 sm:grid-cols-3"
    >
      <Field className="max-sm:col-span-2">
        <FieldLabel htmlFor="filter-q">Search</FieldLabel>
        <Input
          id="filter-q"
          type="search"
          placeholder="Merchant or description"
          maxLength={MAX_SEARCH_LENGTH}
          value={values.q}
          onChange={(event) => change("q")(event.target.value)}
        />
      </Field>
      <FilterSelect
        id="filter-kind"
        label="Type"
        all="All types"
        value={values.kind}
        onChange={change("kind")}
      >
        {Object.entries(KINDS).map(([kind, { plural }]) => (
          <NativeSelectOption key={kind} value={kind}>
            {plural}
          </NativeSelectOption>
        ))}
      </FilterSelect>
      <FilterSelect
        id="filter-category"
        label="Category"
        all="All categories"
        value={values.category}
        onChange={change("category")}
      >
        {Object.entries(TYPES).map(([type, { plural }]) => (
          <NativeSelectOptGroup key={type} label={plural}>
            {categories
              .filter((category) => category.type === type)
              .map((category) => (
                <NativeSelectOption key={category.id} value={category.slug}>
                  {category.name}
                  {category.isArchived && " (archived)"}
                </NativeSelectOption>
              ))}
          </NativeSelectOptGroup>
        ))}
      </FilterSelect>
      <FilterSelect
        id="filter-merchant"
        label="Merchant"
        all="All merchants"
        value={values.merchant}
        onChange={change("merchant")}
      >
        {merchants.map(({ id, name, isArchived }) => (
          <NativeSelectOption key={id} value={id}>
            {name}
            {isArchived && " (archived)"}
          </NativeSelectOption>
        ))}
      </FilterSelect>
      <FilterSelect
        id="filter-currency"
        label="Currency"
        all="All currencies"
        value={values.currency}
        onChange={change("currency")}
      >
        {currencies.map((currency) => (
          <NativeSelectOption key={currency} value={currency}>
            {currency}
          </NativeSelectOption>
        ))}
      </FilterSelect>
      <FilterSelect
        id="filter-period"
        label="Period"
        all="All time"
        value={values.period}
        onChange={(period) => {
          // The date fields may go away, and with them text that is not a date.
          setInvalid([]);
          setValues({
            ...values,
            period,
            from: values.from ?? "",
            to: values.to ?? "",
          });
        }}
      >
        {Object.entries(PERIODS).map(([period, label]) => (
          <NativeSelectOption key={period} value={period}>
            {label}
          </NativeSelectOption>
        ))}
        <NativeSelectOption value={CUSTOM}>Custom range</NativeSelectOption>
      </FilterSelect>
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
              defaultValue={values[key]}
              onChange={change(key)}
            />
            {invalid.includes(key) && <FieldError>Not a valid date.</FieldError>}
          </Field>
        ))}
      <div className="col-span-full flex gap-2">
        <PendingButton type="submit" variant="secondary" isPending={isPending}>
          Apply
        </PendingButton>
        {isFiltered && (
          <Button asChild variant="ghost">
            <Link href={transactionsHref()}>Clear filters</Link>
          </Button>
        )}
      </div>
    </form>
  );
}
