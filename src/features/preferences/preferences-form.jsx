"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FieldGrid, Form, FormActions, FormField, FormFooter } from "@/components/form";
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
    <Form isPending={isPending} onSubmit={submit} className="max-w-xl">
      <FieldGrid>
        {FIELDS.map(({ key, label, options }) => (
          <FormField key={key} path={key} label={label}>
            {(control) => (
              <NativeSelect
                {...control}
                className="w-full"
                value={values[key]}
                onChange={(event) => setValues({ ...values, [key]: event.target.value })}
              >
                {Object.entries(options).map(([value, text]) => (
                  <NativeSelectOption key={value} value={value}>
                    {text}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </FormField>
        ))}
      </FieldGrid>
      <FormFooter>
        <FormActions isPending={isPending} />
      </FormFooter>
    </Form>
  );
}
