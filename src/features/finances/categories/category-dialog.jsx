"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { ColorPicker } from "@/components/color-picker";
import { FieldGrid, FormField, TextField } from "@/components/form";
import { FormDialog } from "@/components/form-dialog";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { createCategory, updateCategory } from "@/features/finances/categories/actions";
import { CategoryDot } from "@/features/finances/category-mark";
import { TYPES } from "@/features/finances/config";
import { callAction } from "@/lib/call-action";
import { DEFAULT_COLOR, PRESET_COLORS } from "@/lib/color-presets";
import { slugify } from "@/lib/slug";

/** Adds a category, or edits `category` if there is one. */
export function CategoryDialog({ category, onClose }) {
  const [type, setType] = useState("EXPENSE");
  const [name, setName] = useState(category?.name ?? "");
  // Null while the slug still follows the name of a new category.
  const [chosenSlug, setChosenSlug] = useState(category?.slug ?? null);
  const slug = chosenSlug ?? slugify(name);
  const [color, setColor] = useState(category?.color ?? DEFAULT_COLOR);
  const [issues, setIssues] = useState([]);
  const [isPending, startTransition] = useTransition();

  function submit(event) {
    event.preventDefault();
    startTransition(async () => {
      const input = { name, slug, color };
      const result = await callAction(
        category
          ? updateCategory(category.id, input)
          : createCategory({ ...input, type }),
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
      title={`${category ? "Edit" : "Add"} category`}
      size="sm"
      issues={issues}
      isPending={isPending}
      onSubmit={submit}
      onClose={onClose}
    >
      <FieldGrid>
        {!category && (
          <FormField
            path="type"
            label="Type"
            hint="Cannot be changed later."
            span="full"
          >
            {(control) => (
              <NativeSelect
                {...control}
                className="w-full"
                value={type}
                onChange={(event) => setType(event.target.value)}
              >
                {Object.entries(TYPES).map(([value, { label }]) => (
                  <NativeSelectOption key={value} value={value}>
                    {label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </FormField>
        )}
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
          hint={`Used in JSON imports.${category ? " Does not change with the name." : ""}`}
          span="full"
          className="font-mono"
          maxLength={100}
          spellCheck={false}
          autoCapitalize="none"
          value={slug}
          onChange={setChosenSlug}
        />
        <FormField
          path="color"
          label="Color"
          hint="The shade adapts for contrast."
          span="full"
        >
          {(control) => (
            <ColorPicker
              {...control}
              label="Color"
              presets={PRESET_COLORS}
              value={color}
              onChange={setColor}
              preview={<CategoryDot color={color} className="mx-1.5 size-3.5" />}
            />
          )}
        </FormField>
      </FieldGrid>
    </FormDialog>
  );
}
