"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { ColorPicker } from "@/components/color-picker";
import { CheckboxField, FieldGrid, FormField, TextField } from "@/components/form";
import { FormDialog } from "@/components/form-dialog";
import { FieldLegend } from "@/components/ui/field";
import { saveCatalogEntry } from "@/features/fitness/catalog/actions";
import { CATALOG } from "@/features/fitness/catalog/config";
import { SportIcon } from "@/features/fitness/sport-icon";
import { DEFAULT_SPORT_COLOR, SPORT_COLORS } from "@/features/fitness/sports";
import { callAction } from "@/lib/call-action";
import { slugify } from "@/lib/slug";

export function EntryDialog({ type, entry, onClose }) {
  const { singular, extraFields } = CATALOG[type];
  const [name, setName] = useState(entry?.name ?? "");
  // Null while the slug still follows the name of a new entry.
  const [chosenSlug, setChosenSlug] = useState(entry?.slug ?? null);
  const slug = chosenSlug ?? slugify(name);
  const [extra, setExtra] = useState(() =>
    Object.fromEntries(extraFields.map(({ key }) => [key, entry?.[key] ?? ""])),
  );
  const [sport, setSport] = useState({
    usesDistance: entry?.usesDistance ?? true,
    usesExercises: entry?.usesExercises ?? true,
    color: entry?.color ?? DEFAULT_SPORT_COLOR,
  });
  const [issues, setIssues] = useState([]);
  const [isPending, startTransition] = useTransition();

  function submit(event) {
    event.preventDefault();
    startTransition(async () => {
      const result = await callAction(
        saveCatalogEntry(type, entry?.id ?? null, {
          name,
          slug,
          ...extra,
          ...(type === "sports" && sport),
        }),
      );
      if (!result.ok) {
        setIssues(result.issues);
        if (!result.issues.length) toast.error(result.message);
        return;
      }
      toast.success(`${name.trim()} saved.`);
      onClose();
    });
  }

  return (
    <FormDialog
      title={`${entry ? "Edit" : "Add"} ${singular}`}
      size={type === "sports" ? "md" : "sm"}
      issues={issues}
      isPending={isPending}
      onSubmit={submit}
      onClose={onClose}
    >
      <FieldGrid>
        <TextField
          path="name"
          label="Name"
          span="full"
          maxLength={100}
          value={name}
          onChange={setName}
        />
        <TextField
          path="slug"
          label="Slug"
          hint={`Used in JSON imports.${entry ? " Does not change with the name." : ""}`}
          span="full"
          className="font-mono"
          maxLength={100}
          spellCheck={false}
          autoCapitalize="none"
          value={slug}
          onChange={setChosenSlug}
        />
        {type === "sports" && (
          <SportFields slug={slug} values={sport} onChange={setSport} />
        )}
        {extraFields.map(({ key, label }) => (
          <TextField
            key={key}
            path={key}
            label={label}
            optional
            maxLength={100}
            value={extra[key]}
            onChange={(value) => setExtra({ ...extra, [key]: value })}
          />
        ))}
      </FieldGrid>
    </FormDialog>
  );
}

const USES = [
  { key: "usesDistance", label: "Distance" },
  { key: "usesExercises", label: "Exercises" },
];

function SportFields({ slug, values, onChange }) {
  const { color } = values;
  return (
    <>
      <FormField path="color" label="Color" hint="Icon shade adapts for contrast.">
        {(control) => (
          <ColorPicker
            {...control}
            label="Color"
            value={color}
            onChange={(next) => onChange({ ...values, color: next })}
            presets={SPORT_COLORS}
            preview={<SportIcon sport={{ slug, color }} />}
          />
        )}
      </FormField>
      <fieldset>
        <FieldLegend variant="label">Activities record</FieldLegend>
        <div className="flex gap-4">
          {USES.map(({ key, label }) => (
            <CheckboxField
              key={key}
              label={label}
              checked={values[key]}
              onChange={(checked) => onChange({ ...values, [key]: checked })}
            />
          ))}
        </div>
      </fieldset>
    </>
  );
}
