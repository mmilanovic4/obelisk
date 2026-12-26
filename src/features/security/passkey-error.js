/** See `callPasskey`. */
export const isConnectionError = (error) =>
  ["UNREACHABLE", "ANSWER_LOST"].includes(error.code);

/** Returns null when the user simply dismissed the browser's passkey prompt. */
export function describePasskeyError(error) {
  switch (error.code) {
    case "AUTH_CANCELLED":
    case "ERROR_CEREMONY_ABORTED":
    case "REGISTRATION_CANCELLED":
      return null;
    case "UNREACHABLE":
      return "Obelisk could not be reached. Check your connection and try again.";
    case "ANSWER_LOST":
      return "The connection was lost, so it is not known whether this worked. Reload the page to check.";
    case "PASSKEY_NOT_FOUND":
      return "This passkey is not registered with Obelisk.";
    case "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED":
      return "This device already has a passkey for Obelisk.";
    case "SESSION_NOT_FRESH":
      return "Confirm your passkey first.";
  }
  if (error.status === 401) return "This setup link is invalid or has expired.";
  if (error.status === 429) return "Too many attempts. Wait a moment and try again.";
  return "The passkey could not be verified. Try again.";
}
