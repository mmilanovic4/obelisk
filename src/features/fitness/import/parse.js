import { resolveTimes } from "@/features/fitness/activities/resolve";
import { importSchema } from "@/features/fitness/activities/schema";

import { MAX_IMPORT_REFERENCES } from "@/features/fitness/import/config";

/** Checks everything that does not depend on the database. */
export function parseImport(text) {
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    return {
      ok: false,
      issues: [
        {
          path: "",
          message: "This is not valid JSON. Copy the whole object, from { to }.",
        },
      ],
    };
  }

  const result = importSchema.safeParse(json);
  if (!result.success) {
    return {
      ok: false,
      issues: result.error.issues.map((issue) => ({
        path: describePath(issue.path.join("."), json),
        message: issue.message,
      })),
    };
  }

  const { activities } = result.data;
  const issues = activities.flatMap((activity, index) =>
    resolveTimes(activity).issues.map((issue) => ({
      path: describePath(`activities.${index}.${issue.path}`, json),
      message: issue.message,
    })),
  );
  const references = Object.values(collectReferences(activities)).flat().length;
  if (references > MAX_IMPORT_REFERENCES) {
    issues.push({
      path: "",
      message: `The import refers to ${references} different sports, exercises, locations, devices and labels, and the limit is ${MAX_IMPORT_REFERENCES}. Split it into smaller imports.`,
    });
  }
  return issues.length ? { ok: false, issues } : { ok: true, activities };
}

const ITEM_LABELS = {
  activities: "Activity",
  exercises: "Exercise",
  sets: "Set",
  recordings: "Recording",
  labels: "Label",
};

/**
 * Turns "activities.1.exercises.0.sets.2.reps" into
 * "Activity 2 (Push) › Exercise 1 (barbell-row) › Set 3 › reps".
 */
export function describePath(path, json) {
  const keys = path.split(".").filter(Boolean);
  const parts = [];
  let node = json;
  for (let i = 0; i < keys.length; i += 1) {
    const key = keys[i];
    const label = ITEM_LABELS[key];
    node = node?.[key];
    if (!label || keys[i + 1] === undefined) {
      parts.push(key);
      continue;
    }
    i += 1;
    node = node?.[keys[i]];
    // A label is its slug itself.
    const hint = [node, node?.name, node?.sport, node?.exercise, node?.device].find(
      (value) => typeof value === "string" && value,
    );
    parts.push(`${label} ${Number(keys[i]) + 1}${hint ? ` (${hint.slice(0, 40)})` : ""}`);
  }
  return parts.join(" › ");
}

/** Every distinct catalog slug used by the import, by type. */
export function collectReferences(activities) {
  const unique = (slugs) => [...new Set(slugs.filter((slug) => slug !== null))];
  return {
    sports: unique(activities.map((activity) => activity.sport)),
    exercises: unique(
      activities.flatMap((activity) => activity.exercises.map((e) => e.exercise)),
    ),
    locations: unique(activities.map((activity) => activity.location)),
    devices: unique(
      activities.flatMap((activity) => activity.recordings.map((r) => r.device)),
    ),
    labels: unique(activities.flatMap((activity) => activity.labels)),
  };
}
