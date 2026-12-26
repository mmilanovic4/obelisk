import "server-only";

import { unstable_rethrow } from "next/navigation";

import { UserError } from "@/lib/errors";
import { requireUser } from "@/lib/session";

/**
 * Wraps a server action: authenticates, converts expected failures to results
 * and hides everything else. Error messages are not logged because database
 * errors can contain personal data.
 *
 * Returns `{ ok: true, data }` or `{ ok: false, message, issues, isUncertain }`.
 * Each issue has the `path` of a field and a `message`. `isUncertain` means that the
 * failure was unexpected, so the action may have taken effect anyway.
 */
export async function runAction(action) {
  try {
    return { ok: true, data: await action(await requireUser()) };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof UserError) {
      return { ok: false, message: error.message, issues: error.issues };
    }
    const { name, code } = error;
    console.error("Action failed", { name, code });
    return {
      ok: false,
      message: "Something went wrong. Try again.",
      issues: [],
      isUncertain: true,
    };
  }
}

export function parseInput(schema, input) {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  throw new UserError(
    "Check the highlighted fields.",
    result.error.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    })),
  );
}
