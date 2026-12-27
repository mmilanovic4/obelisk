"use client";

import { TriangleAlertIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FormField, FormFooter } from "@/components/form";
import { PendingButton } from "@/components/pending-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { CATALOG, CATALOG_TYPES } from "@/features/fitness/catalog/config";
import { DEFAULT_COLOR } from "@/features/fitness/colors";
import { confirmImport, previewImport } from "@/features/fitness/import/actions";
import { IMPORT_TOO_LARGE, isImportTooLarge } from "@/features/fitness/import/config";
import { findDuplicates } from "@/features/fitness/import/duplicates";

import { LabelList } from "@/features/fitness/label-badge";
import { callAction } from "@/lib/call-action";
import { formatDate, formatDuration, formatTime } from "@/lib/datetime";
import { titleFromSlug } from "@/lib/slug";
import { formatMeasurement } from "@/lib/units";

const pluralize = (count, noun) => `${count} ${noun}${count === 1 ? "" : "s"}`;

const pluralizeActivities = (count) =>
  `${count} ${count === 1 ? "activity" : "activities"}`;

export function ImportForm({ preferences }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [lastReview, setReview] = useState(null);
  const [isPending, startTransition] = useTransition();

  // Never show or import a review of any other text than the one on screen.
  const review = lastReview?.text === text ? lastReview : null;

  function validate(event) {
    event.preventDefault();
    if (isImportTooLarge(text)) {
      setReview({
        text,
        preview: null,
        failure: { message: IMPORT_TOO_LARGE, issues: [] },
      });
      return;
    }
    startTransition(async () => {
      const result = await callAction(
        previewImport(text),
        "Obelisk could not be reached. Try again.",
      );
      if (!result.ok) {
        setReview({ text, preview: null, failure: result });
        return;
      }
      const resolutions = result.data.references.map(({ type, slug, id }) =>
        id
          ? { type, slug, action: "keep", id }
          : { type, slug, action: "create", name: titleFromSlug(slug) },
      );
      setReview({
        text,
        preview: result.data,
        resolutions,
        failure: null,
        mustRetry: false,
      });
    });
  }

  function confirm(reviewed) {
    startTransition(async () => {
      const result = await callAction(
        confirmImport({
          idImport: reviewed.preview.idImport,
          text: reviewed.text,
          resolutions: reviewed.resolutions,
        }),
        "The connection was lost.",
      );
      if (!result.ok) {
        setReview({ ...reviewed, failure: result, mustRetry: !!result.isUncertain });
        return;
      }
      const { count, alreadyImported } = result.data;
      if (alreadyImported) {
        toast.info("This import was already saved earlier. Nothing was added now.");
      } else {
        toast.success(`${pluralizeActivities(count)} imported.`);
      }
      router.push("/fitness/activities");
    });
  }

  const cancel = (
    <Button asChild variant="outline">
      <Link href="/fitness/activities">Cancel</Link>
    </Button>
  );

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <form onSubmit={validate} className="flex flex-col gap-4">
        <FormField
          path="text"
          label="JSON"
          hint="Always in kilograms, metres and seconds. Nothing is saved until you confirm."
        >
          {(control) => (
            <Textarea
              {...control}
              className="field-sizing-fixed h-64 font-mono md:text-xs"
              spellCheck={false}
              autoComplete="off"
              readOnly={isPending}
              placeholder='{ "activities": [ … ] }'
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          )}
        </FormField>
        <FormFooter>
          {!review?.preview && cancel}
          <PendingButton
            type="submit"
            variant={review?.preview ? "outline" : "default"}
            isPending={isPending && !review?.preview}
            disabled={isPending || !text.trim()}
          >
            Validate
          </PendingButton>
        </FormFooter>
      </form>

      {review?.preview && (
        <>
          {review.resolutions.some((item) => item.action !== "keep") && (
            <ReferencesSection
              resolutions={review.resolutions}
              onChange={(resolutions) => setReview({ ...review, resolutions })}
              options={review.preview.options}
              disabled={isPending || review.mustRetry}
            />
          )}
          <PreviewSection
            preview={review.preview}
            resolutions={review.resolutions}
            preferences={preferences}
          />
        </>
      )}

      {review?.failure && (
        <Alert variant="destructive">
          <TriangleAlertIcon />
          <AlertTitle>{review.failure.message}</AlertTitle>
          {review.preview && review.mustRetry && (
            <AlertDescription>
              It is not known whether the import was saved. Retry this confirmation to
              find out: it cannot be saved twice. Validating again starts a separate
              import, which can add the same activities a second time.
            </AlertDescription>
          )}
          {review.failure.issues.length > 0 && (
            <AlertDescription>
              <ul className="flex flex-col gap-2">
                {review.failure.issues.map((issue, index) => (
                  <li key={index}>
                    {issue.path && (
                      <span className="block font-mono text-xs text-foreground">
                        {issue.path}
                      </span>
                    )}
                    {issue.message}
                  </li>
                ))}
              </ul>
            </AlertDescription>
          )}
        </Alert>
      )}

      {review?.preview && (
        <FormFooter>
          {cancel}
          <PendingButton isPending={isPending} onClick={() => confirm(review)}>
            {review.mustRetry
              ? "Retry this confirmation"
              : `Import ${pluralizeActivities(review.preview.activities.length)}`}
          </PendingButton>
        </FormFooter>
      )}
    </div>
  );
}

function ReferencesSection({ resolutions, onChange, options, disabled }) {
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="font-medium">Not in your catalog</h2>
        <p className="text-sm text-muted-foreground">
          Create each entry, or use one you already have.
        </p>
      </div>
      <ul className="flex flex-col divide-y rounded-lg border bg-card">
        {resolutions.map((resolution, index) => {
          if (resolution.action === "keep") return null;
          const { type, slug } = resolution;
          const replace = (next) =>
            onChange(resolutions.map((item, i) => (i === index ? next : item)));
          return (
            <li
              key={`${type}-${slug}`}
              className="grid items-start gap-3 p-3 sm:grid-cols-3"
            >
              <div className="min-w-0">
                <p className="truncate font-mono text-sm">{slug}</p>
                <p className="text-sm text-muted-foreground">{CATALOG[type].singular}</p>
              </div>
              <NativeSelect
                className="w-full"
                aria-label={`What to do with ${slug}`}
                disabled={disabled}
                value={resolution.action === "map" ? resolution.id : ""}
                onChange={(event) => {
                  const id = event.target.value;
                  replace(
                    id
                      ? { type, slug, action: "map", id }
                      : { type, slug, action: "create", name: titleFromSlug(slug) },
                  );
                }}
              >
                <NativeSelectOption value="">Create new</NativeSelectOption>
                {options[type].map((option) => (
                  <NativeSelectOption key={option.id} value={option.id}>
                    Use {option.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              {resolution.action === "create" && (
                <Input
                  aria-label={`Name of ${slug}`}
                  maxLength={100}
                  disabled={disabled}
                  value={resolution.name}
                  onChange={(event) =>
                    replace({ ...resolution, name: event.target.value })
                  }
                />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function PreviewSection({ preview, resolutions, preferences }) {
  const { measurementSystem, dateFormat, timeFormat } = preferences;

  const choices = new Map(resolutions.map((item) => [`${item.type}:${item.slug}`, item]));

  /** The entry that a slug stands for, which may be a new one. */
  const entryOf = (type, slug) => {
    const resolution = choices.get(`${type}:${slug}`);
    if (resolution.action === "create") return { slug, name: resolution.name };
    return preview.options[type].find((option) => option.id === resolution.id);
  };
  const nameOf = (type, slug) => entryOf(type, slug)?.name;
  /** Several slugs can stand for the same label. */
  const labelsOf = (slugs) => {
    const labels = slugs.map((slug) => ({
      color: DEFAULT_COLOR,
      ...entryOf("labels", slug),
    }));
    return [...new Map(labels.map((label) => [label.slug, label])).values()];
  };

  const duplicates = findDuplicates(preview.activities, preview.saved, (type, slug) => {
    const resolution = choices.get(`${type}:${slug}`);
    return resolution.action === "create" ? `new:${slug}` : resolution.id;
  });

  const created = CATALOG_TYPES.map((type) => ({
    type,
    count: resolutions.filter((item) => item.type === type && item.action === "create")
      .length,
  })).filter(({ count }) => count > 0);

  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="font-medium">Preview</h2>
        {created.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Also creates{" "}
            {created
              .map(({ type, count }) => pluralize(count, CATALOG[type].singular))
              .join(", ")}
            .
          </p>
        )}
      </div>
      <ol className="flex flex-col gap-3">
        {preview.activities.map((activity, index) => {
          const sportName = nameOf("sports", activity.sport);
          const times = [activity.startTime, activity.endTime]
            .map((time) => (time ? formatTime(time, timeFormat) : "?"))
            .join(" – ");
          const facts = [
            activity.name && sportName,
            formatDate(activity.date, dateFormat),
            (activity.startTime || activity.endTime) && `${times} (${activity.timezone})`,
            activity.savedDuration !== null && formatDuration(activity.savedDuration),
            activity.distance !== null &&
              formatMeasurement("distance", activity.distance, measurementSystem),
            activity.location && nameOf("locations", activity.location),
          ].filter(Boolean);
          return (
            <li
              key={index}
              className="flex flex-col gap-2 rounded-lg border bg-card p-4 text-sm"
            >
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-medium">{activity.name ?? sportName}</h3>
                {duplicates[index] && (
                  <Badge variant="warning">
                    <TriangleAlertIcon />
                    {duplicates[index] === "saved"
                      ? "Possible duplicate of a saved activity"
                      : "Possible duplicate within this import"}
                  </Badge>
                )}
                <LabelList labels={labelsOf(activity.labels)} />
              </div>
              <p className="text-muted-foreground tabular-nums">{facts.join(" · ")}</p>
              {activity.exercises.length > 0 && (
                <ol className="flex flex-col gap-1">
                  {activity.exercises.map((item, i) => (
                    <li key={i}>
                      <span className="font-medium">
                        {nameOf("exercises", item.exercise)}
                      </span>{" "}
                      <span className="tabular-nums">
                        {item.sets
                          .map((set) =>
                            set.weight === null
                              ? `${set.reps} reps`
                              : `${formatMeasurement("weight", set.weight, measurementSystem)} × ${set.reps}`,
                          )
                          .join(", ")}
                      </span>
                      {item.notes && (
                        <p className="text-muted-foreground">{item.notes}</p>
                      )}
                    </li>
                  ))}
                </ol>
              )}
              {activity.recordings.map((item, i) => {
                const recorded = [
                  item.otherDate && formatDate(item.otherDate, dateFormat),
                  (item.startTime || item.endTime) &&
                    [item.startTime, item.endTime]
                      .map((time) => (time ? formatTime(time, timeFormat) : "?"))
                      .join(" – "),
                  item.duration !== null && formatDuration(item.duration),
                  item.calories !== null && `${item.calories} kcal`,
                  item.averageHeartRate !== null && `avg ${item.averageHeartRate} bpm`,
                ].filter(Boolean);
                return (
                  <p key={i} className="tabular-nums">
                    <span className="font-medium">{nameOf("devices", item.device)}</span>{" "}
                    {recorded.join(" · ")}
                  </p>
                );
              })}
              {activity.notes && (
                <p className="whitespace-pre-wrap text-muted-foreground">
                  {activity.notes}
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
