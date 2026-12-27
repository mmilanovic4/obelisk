"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FieldGrid, Form, FormActions, FormFooter, TextField } from "@/components/form";
import { updateProfile } from "@/features/profile/actions";
import { callAction } from "@/lib/call-action";

export function ProfileForm({ profile, email }) {
  const [values, setValues] = useState(profile);
  const [issues, setIssues] = useState([]);
  const [isPending, startTransition] = useTransition();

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
    <Form issues={issues} isPending={isPending} onSubmit={submit} className="max-w-xl">
      <FieldGrid>
        <TextField
          path="firstName"
          label="First name"
          autoComplete="given-name"
          maxLength={100}
          value={values.firstName}
          onChange={(firstName) => setValues({ ...values, firstName })}
        />
        <TextField
          path="lastName"
          label="Last name"
          optional
          autoComplete="family-name"
          maxLength={100}
          value={values.lastName}
          onChange={(lastName) => setValues({ ...values, lastName })}
        />
        <TextField
          path="email"
          label="Email"
          hint="The email cannot be changed."
          span="full"
          type="email"
          disabled
          value={email}
        />
      </FieldGrid>
      <FormFooter>
        <FormActions isPending={isPending} />
      </FormFooter>
    </Form>
  );
}
