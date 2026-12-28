import { InfoPopover } from "@/components/info-popover";
import { MAX_ESTIMATE_REPS } from "@/features/fitness/exercises/metrics";

/** As short as the other labels, so that it fits into a card on a phone. */
export const ESTIMATE_LABEL = "Est. 1RM (Epley)";

export function EstimateInfo() {
  return (
    <InfoPopover label="About the estimated 1RM">
      <p className="font-medium">Estimated one-repetition maximum</p>
      <p>Weight × (1 + reps / 30). A single rep counts as its own weight.</p>
      <p className="text-muted-foreground">
        Only weighted sets of 1–{MAX_ESTIMATE_REPS} reps are used. It is an estimate, not a
        tested maximum, and gets less accurate with more reps.
      </p>
    </InfoPopover>
  );
}
