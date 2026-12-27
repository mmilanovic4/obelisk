"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { DateInput } from "@/components/date-input";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldDescription, FieldLegend, FieldSet } from "@/components/ui/field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { createActivity, editActivity } from "@/features/fitness/activities/actions";
import { calculateElapsed } from "@/features/fitness/activities/elapsed";
import { ExercisesEditor } from "@/features/fitness/activities/exercises-editor";
import {
  DurationField,
  FormField,
  IssuesContext,
  TextField,
} from "@/features/fitness/activities/form-fields";
import {
  toActivityInput,
  toDurationText,
  toFormState,
} from "@/features/fitness/activities/form-state";

import { RecordingsEditor } from "@/features/fitness/activities/recordings-editor";
import { useTimezones } from "@/features/fitness/activities/timezones";
import { saveCatalogEntry } from "@/features/fitness/catalog/actions";
import { CatalogCombobox } from "@/features/fitness/catalog/catalog-combobox";
import { CATALOG } from "@/features/fitness/catalog/config";

import { callAction } from "@/lib/call-action";
import { formatDuration, formatTime, parseDate, parseTime } from "@/lib/datetime";
import { unitSymbol } from "@/lib/units";

export function ActivityForm({
  activity: initialActivity,
  options: initialOptions,
  preferences: initialPreferences,
}) {
  const router = useRouter();
  const formRef = useRef(null);
  // The page can receive a newer version, or other preferences, while the form
  // still shows these.
  const [activity] = useState(initialActivity);
  // Generated once per opened form, so submitting it twice saves it once.
  const [id] = useState(() => activity?.id ?? crypto.randomUUID());
  const [state, setState] = useState(() => toFormState(activity, initialPreferences));
  const [options, setOptions] = useState(initialOptions);
  const [issues, setIssues] = useState([]);
  const [failure, setFailure] = useState(null);
  const [isPending, startTransition] = useTransition();
  const [isCreating, startCreating] = useTransition();
  // Stays true while the browser moves on to the saved activity.
  const [isSaved, setIsSaved] = useState(false);
  const isFrozen = isPending || isSaved;
  const timezones = useTimezones();

  const update = (change) => setState((current) => ({ ...current, ...change }));
  const updateList = (key) => (change) =>
    setState((current) => ({ ...current, [key]: change(current[key]) }));

  /** Creates a catalog entry while the user can go on filling in the form. */
  const create = (type, entry, onCreated) =>
    startCreating(async () => {
      const { singular, extraFields } = CATALOG[type];
      const extra = Object.fromEntries(extraFields.map(({ key }) => [key, ""]));
      const result = await callAction(
        saveCatalogEntry(type, null, { ...entry, ...extra }),
        `The connection was lost, so it is not known whether the ${singular} was added. Try again. If its slug is already in use, it was added and appears here after reloading the page.`,
      );
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      // A sport added here can record both until it is changed in the catalog.
      const uses = type === "sports" && { usesDistance: true, usesExercises: true };
      const option = { id: result.data.id, ...entry, ...uses };
      setOptions((current) => ({ ...current, [type]: [...current[type], option] }));
      onCreated(option.id);
    });
  const catalog = { options, create, isCreating };

  const sport = options.sports.find((option) => option.id === state.idSport);
  // Data the chosen sport does not use stays visible, so that it is never
  // dropped without the user noticing.
  const showDistance = sport?.usesDistance || state.distance !== "";
  const showExercises = sport?.usesExercises || state.exercises.length > 0;

  const timezone = state.timezone ?? timezones?.current ?? "";
  const { dateFormat, timeFormat, measurementSystem } = state.preferences;
  const timePlaceholder = formatTime("18:30", timeFormat);
  const elapsed = calculateElapsed({
    date: parseDate(state.date, dateFormat),
    startTime: parseTime(state.startTime),
    endTime: parseTime(state.endTime),
    timezone,
  });

  useEffect(() => {
    if (!issues.length) return;
    formRef.current?.querySelector("[aria-invalid=true]")?.focus();
  }, [issues]);

  function submit(event) {
    event.preventDefault();
    const { input, issues: found } = toActivityInput(state, {
      original: activity,
      browserTimezone: timezones?.current ?? null,
    });
    setIssues(found);
    setFailure(null);
    if (found.length) return;

    startTransition(async () => {
      const result = await callAction(
        activity ? editActivity(id, activity.revision, input) : createActivity(id, input),
        activity
          ? "The connection was lost. Save again: if the first attempt was saved after all, nothing is overwritten and you are told so."
          : "The connection was lost. Save again: it is never saved twice.",
      );
      if (!result.ok) {
        setIssues(result.issues);
        if (!result.issues.length) setFailure(result);
        return;
      }
      setIsSaved(true);
      toast.success("Activity saved.");
      router.push(`/fitness/activities/${id}`);
    });
  }

  return (
    <IssuesContext value={issues}>
      <form ref={formRef} noValidate onSubmit={submit} className="max-w-2xl">
        <fieldset disabled={isFrozen} className="flex min-w-0 flex-col gap-10">
          <FieldSet>
            <FieldLegend>General information</FieldLegend>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField path="idSport" label="Sport">
                {(control) => (
                  <CatalogCombobox
                    {...control}
                    type="sports"
                    catalog={catalog}
                    value={state.idSport}
                    onChange={(idSport) => update({ idSport })}
                  />
                )}
              </FormField>
              <TextField
                path="name"
                label="Name (optional)"
                placeholder={sport?.name}
                maxLength={120}
                value={state.name}
                onChange={(name) => update({ name })}
              />
              <FormField path="idLocation" label="Location (optional)">
                {(control) => (
                  <CatalogCombobox
                    {...control}
                    clearable
                    type="locations"
                    catalog={catalog}
                    value={state.idLocation}
                    onChange={(idLocation) => update({ idLocation })}
                  />
                )}
              </FormField>
            </div>
            <FormField path="notes" label="Notes (optional)">
              {(control) => (
                <Textarea
                  {...control}
                  value={state.notes}
                  onChange={(event) => update({ notes: event.target.value })}
                />
              )}
            </FormField>
          </FieldSet>

          <FieldSet>
            <FieldLegend>Date and time</FieldLegend>
            <FieldDescription>
              Only the date is required. An end time earlier than the start time means the
              next day. With both times, the duration is calculated. Shorten it if there
              were breaks.
            </FieldDescription>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField path="date" label="Date">
                {(control) => (
                  <DateInput
                    {...control}
                    format={dateFormat}
                    value={state.date}
                    onChange={(date) => update({ date })}
                  />
                )}
              </FormField>
              <DurationField
                path="duration"
                label="Duration (optional)"
                value={state.duration ?? toDurationText(elapsed)}
                onChange={(duration) => update({ duration })}
                hint={
                  elapsed !== null && (
                    <DurationHint
                      elapsed={elapsed}
                      duration={state.duration}
                      onReset={() => update({ duration: null })}
                    />
                  )
                }
              />
              <TextField
                path="startTime"
                label="Start time (optional)"
                placeholder={timePlaceholder}
                value={state.startTime}
                onChange={(startTime) => update({ startTime })}
              />
              <TextField
                path="endTime"
                label="End time (optional)"
                placeholder={timePlaceholder}
                value={state.endTime}
                onChange={(endTime) => update({ endTime })}
              />
              <FormField path="timezone" label="Timezone">
                {(control) => (
                  <NativeSelect
                    {...control}
                    className="w-full"
                    value={timezone}
                    onChange={(event) => update({ timezone: event.target.value })}
                  >
                    {[...new Set([timezone, ...(timezones?.all ?? [])])]
                      .sort()
                      .map((name) => (
                        <NativeSelectOption key={name} value={name}>
                          {name.replaceAll("_", " ")}
                        </NativeSelectOption>
                      ))}
                  </NativeSelect>
                )}
              </FormField>
            </div>
          </FieldSet>

          {showDistance && (
            <FieldSet>
              <FieldLegend>Distance</FieldLegend>
              {sport && !sport.usesDistance && (
                <UnusedNotice sport={sport.name} what="a distance" />
              )}
              <div className="sm:max-w-1/2 sm:pr-2">
                <TextField
                  path="distance"
                  label={`Distance in ${unitSymbol("distance", measurementSystem)} (optional)`}
                  inputMode="decimal"
                  value={state.distance}
                  onChange={(distance) => update({ distance })}
                />
              </div>
            </FieldSet>
          )}

          {showExercises && (
            <FieldSet>
              <FieldLegend>Exercises</FieldLegend>
              {sport && !sport.usesExercises && (
                <UnusedNotice sport={sport.name} what="exercises" />
              )}
              <ExercisesEditor
                exercises={state.exercises}
                onChange={updateList("exercises")}
                catalog={catalog}
                weightUnit={unitSymbol("weight", measurementSystem)}
              />
            </FieldSet>
          )}

          <FieldSet>
            <FieldLegend>Device recordings</FieldLegend>
            <FieldDescription>
              Optional. What a watch recorded is kept apart from the activity itself.
            </FieldDescription>
            <RecordingsEditor
              recordings={state.recordings}
              onChange={updateList("recordings")}
              catalog={catalog}
              timePlaceholder={timePlaceholder}
            />
          </FieldSet>

          {issues.length > 0 && (
            <Alert variant="destructive">
              <AlertTitle>The activity was not saved</AlertTitle>
              <AlertDescription>
                <ul className="list-disc pl-4">
                  {[...new Set(issues.map((issue) => issue.message))].map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          )}

          {failure && (
            <Alert variant="destructive">
              <AlertTitle>
                {failure.isUncertain
                  ? "It is not known whether the activity was saved"
                  : "The activity was not saved"}
              </AlertTitle>
              <AlertDescription>
                <p>{failure.message}</p>
                {activity && (
                  <p>
                    What you entered is still here.{" "}
                    <a href={`/fitness/activities/${id}`} target="_blank">
                      Open the activity in a new tab
                    </a>{" "}
                    to compare it with what is saved now, and edit it from there.
                  </p>
                )}
              </AlertDescription>
            </Alert>
          )}

          <div className="flex gap-2">
            <Button type="submit" disabled={isFrozen || isCreating}>
              {isFrozen ? "Saving…" : "Save activity"}
            </Button>
            <Button asChild variant="outline">
              <Link
                href={
                  activity ? `/fitness/activities/${activity.id}` : "/fitness/activities"
                }
              >
                Cancel
              </Link>
            </Button>
          </div>
        </fieldset>
      </form>
    </IssuesContext>
  );
}

function DurationHint({ elapsed, duration, onReset }) {
  if (!duration) return "Calculated from the start and end time.";
  const isEmpty = Object.values(duration).every((text) => !text.trim());
  return (
    <>
      {isEmpty ? "If left empty, it will be " : "Start to end is "}
      <span className="tabular-nums">{formatDuration(elapsed)}</span>.{" "}
      <button
        type="button"
        className="underline underline-offset-4 hover:text-foreground"
        onClick={onReset}
      >
        Use this
      </button>
    </>
  );
}

function UnusedNotice({ sport, what }) {
  return (
    <p className="text-sm text-destructive">
      {sport} does not use {what}. Remove it or choose another sport.
    </p>
  );
}
