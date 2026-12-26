import { unstable_rethrow } from "next/navigation";

/**
 * Turns a lost connection into a normal failure. Otherwise the error page would
 * replace the form together with everything typed into it.
 */
export async function callAction(
  call,
  message = "The connection was lost, so it is not known whether this was saved. Try again, or reload the page to check.",
) {
  try {
    return await call;
  } catch (error) {
    unstable_rethrow(error);
    return { ok: false, message, issues: [], isUncertain: true };
  }
}
