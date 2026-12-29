"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useId, useRef } from "react";

import { PendingButton } from "@/components/pending-button";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { refuseLetters } from "@/lib/typing";
import { cn } from "@/lib/utils";

const IssuesContext = createContext([]);

/** The message of the first issue reported for `path`, if there is one. */
export const useIssue = (path) =>
  useContext(IssuesContext).find((issue) => issue.path === path)?.message;

/**
 * The frame of every form. Fields find their own error among the `issues`, the first
 * invalid one gets the focus, and nothing can be changed while the form is pending.
 */
export function Form({ issues = [], isPending, className, children, ...props }) {
  const formRef = useRef(null);

  useEffect(() => {
    // A disabled field cannot get the focus.
    if (isPending || !issues.length) return;
    formRef.current?.querySelector("[aria-invalid=true]")?.focus();
  }, [issues, isPending]);

  return (
    <IssuesContext value={issues}>
      <form ref={formRef} noValidate {...props}>
        <fieldset
          disabled={isPending}
          className={cn("flex min-w-0 flex-col gap-6", className)}
        >
          {children}
        </fieldset>
      </form>
    </IssuesContext>
  );
}

/**
 * Two fields per row, or one on phones. A field with the span "narrow" takes half of
 * that, and one with the span "full" the whole row.
 */
export function FieldGrid({ className, ...props }) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-x-3 gap-y-4 *:col-span-2 *:min-w-0 *:data-[span=full]:col-span-full *:data-[span=narrow]:col-span-1 sm:grid-cols-4",
        className,
      )}
      {...props}
    />
  );
}

/** Connects a label, a control, its hint and the error reported for `path`. */
export function FormField({ path, label, unit, optional, hint, span, children }) {
  const id = useId();
  const error = useIssue(path);
  return (
    <Field data-invalid={!!error} data-span={span}>
      <FieldLabel htmlFor={id} className="gap-1">
        {label}
        {unit && <span className="sr-only">in {unit}</span>}
        {optional && (
          <span className="font-normal text-muted-foreground">(optional)</span>
        )}
      </FieldLabel>
      {children({
        id,
        "aria-invalid": !!error,
        "aria-describedby":
          [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ") ||
          undefined,
      })}
      {hint && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </Field>
  );
}

/** An input with its unit inside, at the right edge. */
export function UnitInput({ unit, className, ...props }) {
  return (
    <div className="relative min-w-0 flex-1">
      <Input {...props} className={cn("pr-9", className)} />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-muted-foreground"
      >
        {unit}
      </span>
    </div>
  );
}

/** With an `inputMode`, which is only used for numbers, letters cannot be typed. */
export function TextField({
  path,
  label,
  unit,
  optional,
  hint,
  span,
  onChange,
  ...props
}) {
  const Control = unit ? UnitInput : Input;
  return (
    <FormField {...{ path, label, unit, optional, hint, span }}>
      {(control) => (
        <Control
          autoComplete="off"
          {...control}
          {...props}
          {...(unit && { unit })}
          onChange={({ target }) =>
            onChange(props.inputMode ? refuseLetters(target, props.value) : target.value)
          }
        />
      )}
    </FormField>
  );
}

/** As high as an input, so that it lines up with the fields next to it. */
export function CheckboxField({ label, checked, onChange }) {
  return (
    <FieldLabel className="h-8 items-center font-normal">
      <input
        type="checkbox"
        className="size-4 shrink-0 accent-highlight outline-offset-2"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </FieldLabel>
  );
}

/** The last row of a form on a page. In a dialog, use FormDialog. */
export function FormFooter({ className, ...props }) {
  return (
    <div
      className={cn("flex items-center justify-end gap-2 border-t pt-4", className)}
      {...props}
    />
  );
}

/** Cancel, as a link or a button, followed by the button that submits the form. */
export function FormActions({
  submitLabel = "Save",
  isPending,
  disabled,
  cancelHref,
  onCancel,
}) {
  return (
    <>
      {cancelHref && (
        <Button asChild variant="outline">
          <Link href={cancelHref}>Cancel</Link>
        </Button>
      )}
      {onCancel && (
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      )}
      <PendingButton type="submit" isPending={isPending} disabled={disabled}>
        {submitLabel}
      </PendingButton>
    </>
  );
}
