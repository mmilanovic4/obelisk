"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { DateInput } from "@/components/date-input";
import {
  FieldGrid,
  Form,
  FormActions,
  FormField,
  FormFooter,
  TextField,
} from "@/components/form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { FieldDescription, FieldLegend, FieldSet } from "@/components/ui/field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { createActivity, editActivity } from "@/features/fitness/activities/actions";
import { calculateElapsed } from "@/features/fitness/activities/elapsed";
import { ExercisesEditor } from "@/features/fitness/activities/exercises-editor";
import { DurationField } from "@/features/fitness/activities/form-fields";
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
import { LabelsCombobox } from "@/features/fitness/catalog/labels-combobox";
import { DEFAULT_COLOR } from "@/features/fitness/colors";

import { callAction } from "@/lib/call-action";
import { formatDuration, formatTime, parseDate, parseTime } from "@/lib/datetime";
import { unitSymbol } from "@/lib/units";

export function ActivityForm({
  activity: initialActivity,
  options: initialOptions,
  preferences: initialPreferences,
}) {
  const router = useRouter();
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
      // What the entry has until it is changed in the catalog.
      const defaults = {
        sports: { usesDistance: true, usesExercises: true },
        labels: { color: DEFAULT_COLOR },
      };
      const option = { id: result.data.id, ...entry, ...defaults[type] };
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
  const startTime = parseTime(state.startTime);
  const endTime = parseTime(state.endTime);
  const endsNextDay = startTime && endTime && endTime < startTime;
  const elapsed = calculateElapsed({
    date: parseDate(state.date, dateFormat),
    startTime,
    endTime,
    timezone,
  });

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
    <Form issues={issues} isPending={isFrozen} onSubmit={submit} className="max-w-2xl">
      <FieldSet>
        <FieldLegend>General information</FieldLegend>
        <FieldGrid>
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
            label="Name"
            optional
            placeholder={sport?.name}
            maxLength={120}
            value={state.name}
            onChange={(name) => update({ name })}
          />
          <FormField path="idLocation" label="Location" optional>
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
          {showDistance && (
            <TextField
              path="distance"
              label="Distance"
              unit={unitSymbol("distance", measurementSystem)}
              optional
              hint={
                sport &&
                !sport.usesDistance && (
                  <UnusedNotice sport={sport.name} what="a distance" />
                )
              }
              inputMode="decimal"
              value={state.distance}
              onChange={(distance) => update({ distance })}
            />
          )}
          <FormField path="idLabels" label="Labels" optional span="full">
            {(control) => (
              <LabelsCombobox
                {...control}
                catalog={catalog}
                value={state.idLabels}
                onChange={updateList("idLabels")}
              />
            )}
          </FormField>
          <FormField path="notes" label="Notes" optional span="full">
            {(control) => (
              <Textarea
                {...control}
                value={state.notes}
                onChange={(event) => update({ notes: event.target.value })}
              />
            )}
          </FormField>
        </FieldGrid>
      </FieldSet>

      <FieldSet>
        <FieldLegend>Date and time</FieldLegend>
        <FieldGrid>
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
          <TextField
            path="startTime"
            label="Start"
            optional
            span="narrow"
            placeholder={timePlaceholder}
            value={state.startTime}
            onChange={(startTime) => update({ startTime })}
          />
          <TextField
            path="endTime"
            label="End"
            optional
            hint={endsNextDay && "On the next day."}
            span="narrow"
            placeholder={timePlaceholder}
            value={state.endTime}
            onChange={(endTime) => update({ endTime })}
          />
          <DurationField
            path="duration"
            label="Duration"
            optional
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
        </FieldGrid>
      </FieldSet>

      {showExercises && (
        <FieldSet>
          <FieldLegend>Exercises</FieldLegend>
          {sport && !sport.usesExercises && (
            <FieldDescription>
              <UnusedNotice sport={sport.name} what="exercises" />
            </FieldDescription>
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
          What a watch recorded, kept apart from the activity. Only the device is
          required.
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

      <FormFooter>
        <FormActions
          submitLabel="Save activity"
          isPending={isFrozen}
          disabled={isCreating}
          cancelHref={
            activity ? `/fitness/activities/${activity.id}` : "/fitness/activities"
          }
        />
      </FormFooter>
    </Form>
  );
}

function DurationHint({ elapsed, duration, onReset }) {
  if (!duration) return "From start to end. Shorten it if there were breaks.";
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
    <span className="text-destructive">
      {sport} does not use {what}. Remove it or choose another sport.
    </span>
  );
}
