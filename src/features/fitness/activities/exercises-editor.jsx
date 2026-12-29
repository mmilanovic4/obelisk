"use client";

import { PlusIcon } from "lucide-react";

import { FormField, TextField, useIssue } from "@/components/form";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ItemControls } from "@/features/fitness/activities/form-fields";
import {
  changeItem,
  newExercise,
  newSet,
} from "@/features/fitness/activities/form-state";
import { CatalogCombobox } from "@/features/fitness/catalog/catalog-combobox";

import { refuseLetters } from "@/lib/typing";

/** `onChange` gets a function that calculates the new list from the current one. */
export function ExercisesEditor({ exercises, onChange, catalog, weightUnit }) {
  const update = (key, change) => onChange((current) => changeItem(current, key, change));
  const add = () => {
    const item = newExercise();
    onChange((current) => [...current, item]);
  };

  return (
    <div className="flex flex-col gap-3">
      {exercises.length > 0 && (
        <ol className="flex flex-col gap-3">
          {exercises.map((exercise, index) => {
            const path = `exercises.${index}`;
            const label = `exercise ${index + 1}`;
            return (
              <li
                key={exercise.key}
                className="flex flex-col gap-3 rounded-lg border bg-card p-3"
              >
                <div className="flex items-end gap-2">
                  <div className="min-w-0 flex-1">
                    <FormField
                      path={`${path}.idExercise`}
                      label={`Exercise ${index + 1}`}
                    >
                      {(control) => (
                        <CatalogCombobox
                          {...control}
                          type="exercises"
                          catalog={catalog}
                          value={exercise.idExercise}
                          onChange={(idExercise) => update(exercise.key, { idExercise })}
                        />
                      )}
                    </FormField>
                  </div>
                  <ItemControls
                    label={label}
                    items={exercises}
                    index={index}
                    onChange={onChange}
                  />
                </div>
                <SetsEditor
                  path={path}
                  exerciseLabel={label}
                  sets={exercise.sets}
                  onChange={(change) =>
                    update(exercise.key, (item) => ({ sets: change(item.sets) }))
                  }
                  weightUnit={weightUnit}
                />
                <TextField
                  path={`${path}.notes`}
                  label="Notes"
                  optional
                  value={exercise.notes}
                  onChange={(notes) => update(exercise.key, { notes })}
                />
              </li>
            );
          })}
        </ol>
      )}
      <Button type="button" variant="outline" className="self-start" onClick={add}>
        <PlusIcon />
        Add exercise
      </Button>
    </div>
  );
}

function SetsEditor({ path, exerciseLabel, sets, onChange, weightUnit }) {
  const add = () => {
    const item = newSet(sets.at(-1));
    onChange((current) => [...current, item]);
  };
  return (
    <div className="flex flex-col gap-2">
      {sets.length > 0 && (
        <ol className="flex flex-col gap-2">
          {sets.map((set, index) => (
            <SetRow
              key={set.key}
              path={`${path}.sets.${index}`}
              label={`set ${index + 1} of ${exerciseLabel}`}
              number={index + 1}
              set={set}
              onChange={(change) =>
                onChange((current) => changeItem(current, set.key, change))
              }
              weightUnit={weightUnit}
              controls={
                <ItemControls
                  label={`set ${index + 1} of ${exerciseLabel}`}
                  items={sets}
                  index={index}
                  onChange={onChange}
                />
              }
            />
          ))}
        </ol>
      )}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="self-start"
        onClick={add}
      >
        <PlusIcon />
        Add set
      </Button>
    </div>
  );
}

function SetRow({ path, label, number, set, onChange, weightUnit, controls }) {
  const weightError = useIssue(`${path}.weight`);
  const repsError = useIssue(`${path}.reps`);
  const error = weightError ?? repsError;
  return (
    <li>
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className="w-4 shrink-0 text-right text-sm text-muted-foreground tabular-nums"
        >
          {number}
        </span>
        <Input
          inputMode="decimal"
          autoComplete="off"
          className="min-w-0 flex-1 sm:max-w-24"
          placeholder={weightUnit}
          aria-label={`Weight in ${weightUnit}, ${label}, optional`}
          aria-invalid={!!weightError}
          value={set.weight}
          onChange={({ target }) =>
            onChange({ weight: refuseLetters(target, set.weight) })
          }
        />
        <span aria-hidden="true" className="text-sm text-muted-foreground">
          ×
        </span>
        <Input
          inputMode="numeric"
          autoComplete="off"
          className="min-w-0 flex-1 sm:max-w-24"
          placeholder="reps"
          aria-label={`Repetitions, ${label}`}
          aria-invalid={!!repsError}
          value={set.reps}
          onChange={({ target }) => onChange({ reps: refuseLetters(target, set.reps) })}
        />
        {controls}
      </div>
      {error && <FieldError className="mt-1.5 pl-6">{error}</FieldError>}
    </li>
  );
}
