"use client";

import { PlusIcon, Trash2Icon } from "lucide-react";

import { FieldGrid, FormField, TextField } from "@/components/form";
import { Button } from "@/components/ui/button";
import { DurationField } from "@/features/fitness/activities/form-fields";
import {
  changeItem,
  newRecording,
  removeItem,
} from "@/features/fitness/activities/form-state";
import { CatalogCombobox } from "@/features/fitness/catalog/catalog-combobox";

const NUMBER_FIELDS = [
  { key: "calories", label: "Calories", unit: "kcal" },
  { key: "averageHeartRate", label: "Average heart rate", unit: "bpm" },
];

/** `onChange` gets a function that calculates the new list from the current one. */
export function RecordingsEditor({ recordings, onChange, catalog, timePlaceholder }) {
  const add = () => {
    const item = newRecording();
    onChange((current) => [...current, item]);
  };
  return (
    <div className="flex flex-col gap-3">
      {recordings.map((recording, index) => {
        const path = `recordings.${index}`;
        const { key } = recording;
        const update = (change) =>
          onChange((current) => changeItem(current, key, change));
        return (
          <div
            key={key}
            role="group"
            aria-label={`Recording ${index + 1}`}
            className="flex flex-col gap-3 rounded-lg border bg-card p-3"
          >
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <FormField path={`${path}.idDevice`} label="Device">
                  {(control) => (
                    <CatalogCombobox
                      {...control}
                      type="devices"
                      catalog={catalog}
                      value={recording.idDevice}
                      onChange={(idDevice) => update({ idDevice })}
                    />
                  )}
                </FormField>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove recording ${index + 1}`}
                onClick={() => onChange((current) => removeItem(current, key))}
              >
                <Trash2Icon />
              </Button>
            </div>
            <FieldGrid className="gap-y-3">
              <TextField
                path={`${path}.startTime`}
                label="Start"
                span="narrow"
                placeholder={timePlaceholder}
                value={recording.startTime}
                onChange={(startTime) => update({ startTime })}
              />
              <TextField
                path={`${path}.endTime`}
                label="End"
                span="narrow"
                placeholder={timePlaceholder}
                value={recording.endTime}
                onChange={(endTime) => update({ endTime })}
              />
              <DurationField
                path={`${path}.duration`}
                label="Duration"
                value={recording.duration}
                onChange={(duration) => update({ duration })}
              />
              {NUMBER_FIELDS.map((field) => (
                <TextField
                  key={field.key}
                  path={`${path}.${field.key}`}
                  label={field.label}
                  unit={field.unit}
                  inputMode="numeric"
                  value={recording[field.key]}
                  onChange={(value) => update({ [field.key]: value })}
                />
              ))}
            </FieldGrid>
          </div>
        );
      })}
      <Button type="button" variant="outline" className="self-start" onClick={add}>
        <PlusIcon />
        Add recording
      </Button>
    </div>
  );
}
