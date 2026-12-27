"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { updateProfile } from "@/features/profile/actions";
import { callAction } from "@/lib/call-action";

const FIELDS = [
  { key: "firstName", label: "First name", autoComplete: "given-name" },
  { key: "lastName", label: "Last name (optional)", autoComplete: "family-name" },
];

export function ProfileForm({ profile, email }) {
  const [values, setValues] = useState(profile);
  const [issues, setIssues] = useState([]);
  const [isPending, startTransition] = useTransition();

  const errorFor = (path) => issues.find((issue) => issue.path === path)?.message;

  function submit(event) {
    event.preventDefault();
    startTransition(async () => {
      const result = await callAction(updateProfile(values));
      setIssues(result.ok ? [] : result.issues);
      if (result.ok) toast.success("Profile saved.");
      else if (!result.issues.length) toast.error(result.message);
    });
  }

  return (
    <form onSubmit={submit} className="max-w-md">
      <fieldset disabled={isPending} className="flex min-w-0 flex-col gap-6">
        <FieldGroup>
          {FIELDS.map(({ key, label, autoComplete }) => (
            <Field key={key} data-invalid={!!errorFor(key)}>
              <FieldLabel htmlFor={key}>{label}</FieldLabel>
              <Input
                id={key}
                value={values[key]}
                maxLength={100}
                autoComplete={autoComplete}
                aria-invalid={!!errorFor(key)}
                onChange={(event) => setValues({ ...values, [key]: event.target.value })}
              />
              <FieldError>{errorFor(key)}</FieldError>
            </Field>
          ))}
          <Field>
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <Input
              id="email"
              type="email"
              value={email}
              disabled
              aria-describedby="email-description"
            />
            <FieldDescription id="email-description">
              The email cannot be changed.
            </FieldDescription>
          </Field>
        </FieldGroup>
        <Button type="submit" className="self-start" disabled={isPending}>
          Save
        </Button>
      </fieldset>
    </form>
  );
}
