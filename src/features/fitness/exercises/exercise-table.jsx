import Link from "next/link";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { exerciseHref } from "@/features/fitness/exercises/href";
import { formatSet } from "@/features/fitness/set-list";
import { formatDate } from "@/lib/datetime";
import { formatCount } from "@/lib/format-total";

const count = (value, singular) =>
  `${formatCount(value)} ${value === 1 ? singular : `${singular}s`}`;

/** A dash means that no set has a weight, not zero. */
export function ExerciseTable({ exercises, preferences }) {
  const { dateFormat, measurementSystem } = preferences;
  return (
    <Table className="max-sm:[&_:is(th,td):not(:first-child)]:pl-1">
      <TableHeader>
        <TableRow>
          <TableHead>Exercise</TableHead>
          <TableHead className="hidden text-right sm:table-cell">Sessions</TableHead>
          <TableHead className="hidden text-right sm:table-cell">Sets</TableHead>
          <TableHead className="text-right">Heaviest set</TableHead>
          <TableHead className="text-right">
            Last<span className="max-sm:hidden"> performed</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {exercises.map((exercise) => (
          <TableRow
            key={exercise.id}
            className="group relative cursor-pointer hover:bg-muted"
          >
            <TableCell className="whitespace-normal">
              <Link
                href={exerciseHref(exercise.id)}
                className="font-medium after:absolute after:inset-0"
              >
                {exercise.name}
              </Link>
              <p className="text-xs text-muted-foreground tabular-nums group-hover:text-foreground/80 sm:hidden">
                {count(exercise.sessionCount, "session")} ·{" "}
                {count(exercise.setCount, "set")}
              </p>
            </TableCell>
            <TableCell className="hidden text-right tabular-nums sm:table-cell">
              {formatCount(exercise.sessionCount)}
            </TableCell>
            <TableCell className="hidden text-right tabular-nums sm:table-cell">
              {formatCount(exercise.setCount)}
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {exercise.heaviest ? formatSet(exercise.heaviest, measurementSystem) : "–"}
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {formatDate(exercise.lastDate, dateFormat)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
