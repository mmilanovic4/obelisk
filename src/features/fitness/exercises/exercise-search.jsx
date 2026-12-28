"use client";

import Form from "next/form";
import Link from "next/link";
import { useFormStatus } from "react-dom";

import { PendingButton } from "@/components/pending-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_SEARCH_LENGTH } from "@/features/fitness/activities/config";
import { exercisesHref } from "@/features/fitness/exercises/href";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <PendingButton type="submit" variant="secondary" isPending={pending}>
      Search
    </PendingButton>
  );
}

export function ExerciseSearch({ q }) {
  return (
    <Form action={exercisesHref({})} role="search" className="flex flex-wrap gap-2">
      <Input
        name="q"
        type="search"
        className="w-auto min-w-0 flex-1 sm:max-w-xs"
        maxLength={MAX_SEARCH_LENGTH}
        placeholder="Search exercises"
        aria-label="Search exercises"
        defaultValue={q}
      />
      <SubmitButton />
      {q && (
        <Button asChild variant="ghost">
          <Link href={exercisesHref({})}>Clear</Link>
        </Button>
      )}
    </Form>
  );
}
