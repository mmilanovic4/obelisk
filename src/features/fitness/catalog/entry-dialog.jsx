"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { saveCatalogEntry } from "@/features/fitness/catalog/actions";
import { CATALOG } from "@/features/fitness/catalog/config";
import { DEFAULT_SPORT_COLOR } from "@/features/fitness/sports";
import { callAction } from "@/lib/call-action";
import { slugify } from "@/lib/slug";

export function EntryDialog({ type, entry, onClose }) {
  const { singular, extraFields } = CATALOG[type];
  const [name, setName] = useState(entry?.name ?? "");
  // Null while the slug still follows the name of a new entry.
  const [slug, setSlug] = useState(entry?.slug ?? null);
  const [extra, setExtra] = useState(() =>
    Object.fromEntries(extraFields.map(({ key }) => [key, entry?.[key] ?? ""])),
  );
  const [uses, setUses] = useState({
    usesDistance: entry?.usesDistance ?? true,
    usesExercises: entry?.usesExercises ?? true,
  });
  const [color, setColor] = useState(entry?.color ?? DEFAULT_SPORT_COLOR);
  const [issues, setIssues] = useState([]);
  const [isPending, startTransition] = useTransition();

  const errorFor = (path) => issues.find((issue) => issue.path === path)?.message;

  function submit(event) {
    event.preventDefault();
    startTransition(async () => {
      const result = await callAction(
        saveCatalogEntry(type, entry?.id ?? null, {
          name,
          slug: slug ?? slugify(name),
          ...extra,
          ...(type === "sports" && { ...uses, color }),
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
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent aria-describedby={undefined}>
        <form onSubmit={submit}>
          <fieldset disabled={isPending} className="grid min-w-0 gap-4">
            <DialogHeader>
              <DialogTitle>
                {entry ? "Edit" : "Add"} {singular}
              </DialogTitle>
            </DialogHeader>
            <FieldGroup>
              <Field data-invalid={!!errorFor("name")}>
                <FieldLabel htmlFor="entry-name">Name</FieldLabel>
                <Input
                  id="entry-name"
                  value={name}
                  maxLength={100}
                  aria-invalid={!!errorFor("name")}
                  onChange={(event) => setName(event.target.value)}
                />
                <FieldError>{errorFor("name")}</FieldError>
              </Field>
              <Field data-invalid={!!errorFor("slug")}>
                <FieldLabel htmlFor="entry-slug">Slug</FieldLabel>
                <Input
                  id="entry-slug"
                  className="font-mono"
                  value={slug ?? slugify(name)}
                  maxLength={100}
                  spellCheck={false}
                  autoCapitalize="none"
                  aria-invalid={!!errorFor("slug")}
                  onChange={(event) => setSlug(event.target.value)}
                />
                <FieldDescription>
                  {entry
                    ? "JSON imports refer to this slug. It does not change with the name."
                    : "JSON imports refer to this slug."}
                </FieldDescription>
                <FieldError>{errorFor("slug")}</FieldError>
              </Field>
              {type === "sports" && (
                <Field data-invalid={!!errorFor("color")}>
                  <FieldLabel htmlFor="entry-color">Color</FieldLabel>
                  <Input
                    id="entry-color"
                    type="color"
                    className="cursor-pointer px-1"
                    value={color}
                    aria-invalid={!!errorFor("color")}
                    onChange={(event) => setColor(event.target.value)}
                  />
                  <FieldDescription>
                    Fills the icon in the activity list, in a darker or lighter shade
                    where it needs more contrast.
                  </FieldDescription>
                  <FieldError>{errorFor("color")}</FieldError>
                </Field>
              )}
              {type === "sports" && (
                <FieldSet>
                  <FieldLegend variant="label">Activities can record</FieldLegend>
                  {[
                    ["usesDistance", "Distance"],
                    ["usesExercises", "Exercises with sets"],
                  ].map(([key, label]) => (
                    <Field key={key} data-invalid={!!errorFor(key)}>
                      <FieldLabel className="font-normal">
                        <input
                          type="checkbox"
                          className="size-4 accent-highlight"
                          checked={uses[key]}
                          onChange={(event) =>
                            setUses({ ...uses, [key]: event.target.checked })
                          }
                        />
                        {label}
                      </FieldLabel>
                      <FieldError>{errorFor(key)}</FieldError>
                    </Field>
                  ))}
                </FieldSet>
              )}
              {extraFields.map((field) => (
                <Field key={field.key} data-invalid={!!errorFor(field.key)}>
                  <FieldLabel htmlFor={`entry-${field.key}`}>
                    {field.label} (optional)
                  </FieldLabel>
                  <Input
                    id={`entry-${field.key}`}
                    value={extra[field.key]}
                    aria-invalid={!!errorFor(field.key)}
                    onChange={(event) =>
                      setExtra({ ...extra, [field.key]: event.target.value })
                    }
                  />
                  <FieldError>{errorFor(field.key)}</FieldError>
                </Field>
              ))}
            </FieldGroup>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                Save
              </Button>
            </DialogFooter>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}
