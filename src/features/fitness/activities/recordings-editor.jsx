"use client";

import { PlusIcon, Trash2Icon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DurationField,
  FormField,
  TextField,
} from "@/features/fitness/activities/form-fields";
import {
  changeItem,
  newRecording,
  removeItem,
} from "@/features/fitness/activities/form-state";
import { CatalogCombobox } from "@/features/fitness/catalog/catalog-combobox";

const NUMBER_FIELDS = [
  { key: "calories", label: "Calories (kcal)" },
  { key: "averageHeartRate", label: "Average heart rate (bpm)" },
];

/** `onChange` gets a function that calculates the new list from the current one. */
export function RecordingsEditor({ recordings, onChange, catalog, timePlaceholder }) {
  const add = () => {
    const item = newRecording();
    onChange((current) => [...current, item]);
  };
  return (
    <div className="flex flex-col gap-4">
      {recordings.map((recording, index) => {
        const path = `recordings.${index}`;
        const { key } = recording;
        const update = (change) =>
          onChange((current) => changeItem(current, key, change));
        return (
          <div key={key} className="flex flex-col gap-4 rounded-lg border bg-card p-3">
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
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                path={`${path}.startTime`}
                label="Recorded start"
                placeholder={timePlaceholder}
                value={recording.startTime}
                onChange={(startTime) => update({ startTime })}
              />
              <TextField
                path={`${path}.endTime`}
                label="Recorded end"
                placeholder={timePlaceholder}
                value={recording.endTime}
                onChange={(endTime) => update({ endTime })}
              />
              <DurationField
                path={`${path}.duration`}
                label="Recorded duration"
                value={recording.duration}
                onChange={(duration) => update({ duration })}
              />
              {NUMBER_FIELDS.map((field) => (
                <TextField
                  key={field.key}
                  path={`${path}.${field.key}`}
                  label={field.label}
                  inputMode="numeric"
                  value={recording[field.key]}
                  onChange={(value) => update({ [field.key]: value })}
                />
              ))}
            </div>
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
