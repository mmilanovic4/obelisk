import { redirect } from "next/navigation";

import { PageHeader } from "@/components/page-header";
import { Pagination } from "@/components/pagination";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { ExerciseSearch } from "@/features/fitness/exercises/exercise-search";
import { ExerciseTable } from "@/features/fitness/exercises/exercise-table";
import { exercisesHref } from "@/features/fitness/exercises/href";
import { exerciseListSchema, listExercises } from "@/features/fitness/exercises/queries";
import { getPreferences } from "@/features/preferences/queries";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Exercises" };

export default async function ExercisesPage({ searchParams }) {
  const user = await requireUser();
  const { q, page } = exerciseListSchema.parse(await searchParams);
  const [preferences, { exercises, pageCount }] = await Promise.all([
    getPreferences(user.id),
    listExercises(user.id, { q, page }),
  ]);
  // An old link, or the last page after its activities were deleted.
  if (page > pageCount) redirect(exercisesHref({ q, page: pageCount }));
  const isEmpty = exercises.length === 0;

  return (
    <>
      <PageHeader title="Exercises" />

      <div className="flex flex-col gap-4">
        {(q || !isEmpty) && <ExerciseSearch key={q} q={q} />}
        {isEmpty ? (
          <Empty className="border py-16">
            <EmptyHeader>
              <EmptyTitle>{q ? "No matches" : "No training history yet"}</EmptyTitle>
              <EmptyDescription>
                {q
                  ? "Try a different search. Only exercises with activities are listed."
                  : "Exercises appear here once an activity contains them."}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ExerciseTable exercises={exercises} preferences={preferences} />
        )}
      </div>

      <Pagination
        page={page}
        pageCount={pageCount}
        hrefTo={(target) => exercisesHref({ q, page: target })}
      />
    </>
  );
}
