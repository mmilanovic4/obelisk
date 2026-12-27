# JSON import format

This document is self-contained: give it to an AI assistant together with a
workout, and it can produce JSON that Obelisk accepts.

Paste the JSON under **Activities → Import**. Obelisk validates it, shows a
preview and saves nothing until the import is confirmed.

## Rules

- The JSON is one object with an `activities` array of 1 to 100 activities.
- Units are always metric: **kilograms, metres, seconds, beats per minute,
  kilocalories**. User preferences do not affect imports.
- Numbers are JSON numbers, not strings: `70`, not `"70"` or `"70 kg"`.
- Omit anything unknown, or set it to `null`. **Never guess or estimate a
  missing value.**
- Unknown fields are rejected, so that typing mistakes are not lost silently.
  Do not add fields such as `schemaVersion`, `id` or `measurementSystem`.
- Text can contain any Unicode characters except NUL (`\u0000`) and unpaired
  surrogates.
- The order of activities, exercises and sets is preserved.
- Separate workouts are separate activities. Strength training followed by
  the treadmill is two activities.
- The text can be at most 500 KB (500,000 bytes in UTF-8, where letters outside the
  Latin alphabet take two or three bytes). It can refer to at most 1,000 different
  sports, exercises, locations, devices and labels. Split anything larger.

## Catalog references

`sport`, `exercise`, `location`, `device` and each of the `labels` are slugs: lowercase letters and
digits separated by single hyphens, such as `incline-dumbbell-bench-press`.

An unknown slug is not an error. Before confirming, the user chooses to create
it or to use an existing entry instead. Reuse the same slug for the same thing.
Every exercise variation has its own slug.

These sports exist from the start. The user can rename them, change their slugs and
choose what they accept, so this table shows only the initial state:

| Slug | Accepts `distance` | Accepts `exercises` |
| --- | --- | --- |
| `strength-training` | no | yes |
| `treadmill` | yes | no |
| `stretching` | no | no |

Every sport accepts times, a duration and recordings. A sport created by an import
accepts both a distance and exercises.

Labels mark what was special about an activity. These exist from the start, and the
user can change or delete them as well:

| Slug | Name |
| --- | --- |
| `pain` | Pain |
| `injury` | Injury |
| `interrupted` | Interrupted |
| `fatigue` | Fatigue |
| `poor-sleep` | Poor sleep |
| `stress` | Stress |
| `recovery` | Recovery |
| `personal-record` | Personal record |

Only use a label for something the user said, and prefer an existing one to a new slug
with the same meaning. A label created by an import is gray until its color is changed
in the catalog.

## Activity

| Field | Required | Value |
| --- | --- | --- |
| `sport` | yes | Slug |
| `date` | yes | Local calendar date, `YYYY-MM-DD`. Not in the future in `timezone`, or, without one, anywhere on Earth |
| `name` | no | Text, up to 120 characters. Only for a real custom name such as `Push`; without one, the sport's name is displayed |
| `startTime` | no | Local time, `HH:mm` or `HH:mm:ss`, 24-hour |
| `endTime` | no | Local time, same format |
| `timezone` | with any time | IANA name such as `Europe/Belgrade`, not an offset or an abbreviation such as `CST` |
| `duration` | no | Whole seconds, from 1 to 604800. Calculated when both times are given |
| `distance` | no | Metres, at least 0.01, stored with two decimals |
| `location` | no | Slug |
| `labels` | no | Array of slugs, up to 20, such as `["fatigue", "poor-sleep"]`. A repeated one counts once |
| `notes` | no | Text, up to 10,000 characters |
| `exercises` | no | Array of exercises, up to 100 |
| `recordings` | no | Array of device recordings, up to 20 |

### Dates and times

- Times are what the clock showed at the place of the activity. Do not convert
  them to UTC.
- `timezone` is required if the activity or any of its recordings has a start or
  end time.
- An `endTime` earlier than `startTime` means the next day. Equal times are
  rejected.
- `duration` is the actual active time. With both a start and an end time, omit it
  unless there were breaks: Obelisk then saves the time between them. An explicit
  value always wins. It may be shorter than the time between start and end, but not
  longer (one minute of tolerance).
- Without both times, give `duration` if it is known. Obelisk never derives a time
  from it.
- A time skipped when the clocks go forward is rejected. A time that occurs twice
  when they go back means the first occurrence.

## Exercise

| Field | Required | Value |
| --- | --- | --- |
| `exercise` | yes | Slug |
| `sets` | no | Array of sets, up to 100 |
| `notes` | no | Text, up to 2,000 characters |

## Set

| Field | Required | Value |
| --- | --- | --- |
| `reps` | yes | Whole number, at least 1 |
| `weight` | no | Kilograms: 0, or from 0.0001 to 2000, stored with four decimals |

Omit `weight` for bodyweight exercises or when it is unknown. `0` is different:
it states explicitly that the weight was zero. List every set separately, even
when they are identical.

## Recording

What a device measured, kept apart from the activity's own values. Neither side is
ever filled in from the other, and a recording's duration is not calculated from its
times. Do not copy a recorded duration to the activity unless it is also the actual
duration.

| Field | Required | Value |
| --- | --- | --- |
| `device` | yes | Slug |
| `startTime` | no | Local time, in the activity's `timezone` |
| `endTime` | no | Local time, in the activity's `timezone` |
| `duration` | no | Whole seconds, from 1 to 604800 |
| `calories` | no | Whole kilocalories |
| `averageHeartRate` | no | Whole number, from 20 to 260 |

A recording has no date. It is placed on the day on which it lies within the activity
or, failing that, closest to it. This is only reliable if the activity itself has a
start and an end time, or one of them and a duration. The preview shows the date of a
recording when it differs from the activity's date.

## Examples

Only what is known, for an old workout:

```json
{
  "activities": [{ "sport": "stretching", "date": "2024-03-02" }]
}
```

A strength workout followed by the treadmill:

```json
{
  "activities": [
    {
      "sport": "strength-training",
      "name": "Push",
      "date": "2026-12-22",
      "exercises": [
        {
          "exercise": "barbell-bench-press",
          "sets": [
            { "weight": 70, "reps": 8 },
            { "weight": 70, "reps": 8 },
            { "weight": 72.5, "reps": 6 }
          ]
        },
        {
          "exercise": "push-up",
          "notes": "Slow tempo",
          "sets": [{ "reps": 15 }, { "reps": 12 }]
        }
      ]
    },
    {
      "sport": "treadmill",
      "date": "2026-12-22",
      "duration": 1800,
      "distance": 4000,
      "recordings": [
        {
          "device": "suunto-race-s",
          "duration": 1812,
          "calories": 320,
          "averageHeartRate": 145
        }
      ]
    }
  ]
}
```

With times, a location, labels and notes. The first duration leaves out breaks, the second is
calculated as 600 seconds:

```json
{
  "activities": [
    {
      "sport": "treadmill",
      "date": "2026-12-20",
      "startTime": "18:30",
      "endTime": "19:12",
      "timezone": "Europe/Belgrade",
      "location": "city-gym",
      "duration": 2400,
      "distance": 7250,
      "labels": ["interrupted", "poor-sleep"],
      "notes": "Slept badly. Two short breaks."
    },
    {
      "sport": "stretching",
      "date": "2026-12-20",
      "startTime": "19:15",
      "endTime": "19:25",
      "timezone": "Europe/Belgrade"
    }
  ]
}
```

## Duplicates

The preview warns when an activity has the same date and sport as another one
and nothing known about both differs, taking into account which existing entries the user
chose for unknown slugs. It is only a warning: two similar activities on one day are
allowed.

Confirming the same preview twice never imports it twice, not even after some of its
activities were deleted. After a lost connection, use **Retry this confirmation**.
Validating the JSON again starts a separate import with a preview of its own. If the
first one was saved after all, confirming the second adds the activities again, so
heed its duplicate warnings.
