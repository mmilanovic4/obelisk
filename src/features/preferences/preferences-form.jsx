"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { savePreferences } from "@/features/preferences/actions";

import { callAction } from "@/lib/call-action";
import { DATE_FORMATS, TIME_FORMATS } from "@/lib/datetime";

const FIELDS = [
  {
    key: "theme",
    label: "Theme",
    options: { SYSTEM: "System", LIGHT: "Light", DARK: "Dark" },
  },
  {
    key: "measurementSystem",
    label: "Measurement system",
    description: "Used to display and enter weights and distances.",
    options: { METRIC: "Metric (kg, km)", IMPERIAL: "Imperial (lb, mi)" },
  },
  { key: "dateFormat", label: "Date format", options: DATE_FORMATS },
  {
    key: "timeFormat",
    label: "Time format",
    options: {
      H24: `24-hour (${TIME_FORMATS.H24})`,
      H12: `12-hour (${TIME_FORMATS.H12})`,
    },
  },
];

export function PreferencesForm({ preferences }) {
  const [values, setValues] = useState(preferences);
  const [isPending, startTransition] = useTransition();

  function submit(event) {
    event.preventDefault();
    startTransition(async () => {
      const result = await callAction(savePreferences(values));
      if (result.ok) toast.success("Preferences saved.");
      else toast.error(result.message);
    });
  }

  return (
    <form onSubmit={submit} className="max-w-md">
      <fieldset disabled={isPending} className="flex min-w-0 flex-col gap-6">
        <FieldGroup>
          {FIELDS.map((field) => (
            <Field key={field.key}>
              <FieldLabel htmlFor={field.key}>{field.label}</FieldLabel>
              <NativeSelect
                id={field.key}
                className="w-full"
                value={values[field.key]}
                onChange={(event) =>
                  setValues({ ...values, [field.key]: event.target.value })
                }
              >
                {Object.entries(field.options).map(([value, label]) => (
                  <NativeSelectOption key={value} value={value}>
                    {label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              {"description" in field && (
                <FieldDescription>{field.description}</FieldDescription>
              )}
            </Field>
          ))}
        </FieldGroup>
        <Button type="submit" className="self-start" disabled={isPending}>
          Save
        </Button>
      </fieldset>
    </form>
  );
}
