/**
 * Runs a passkey ceremony so that a lost connection becomes a normal error. The
 * library rejects when it cannot start, but reports an answer that got lost at the
 * end as if the user had cancelled. In that case the server may have finished.
 */
export async function callPasskey(ceremony) {
  let isSent = false;
  let isAnswered = false;
  let refusal = null;
  // These run for the last request only, the one that changes something.
  const options = {
    onRequest: () => {
      isSent = true;
    },
    // The connection can still be lost after this, while the body is read. The
    // status alone is enough to know that the server refused.
    onResponse: ({ response: { status } }) => {
      if (status >= 400 && status < 500) refusal = { status };
    },
    onSuccess: () => {
      isAnswered = true;
    },
    onError: () => {
      isAnswered = true;
    },
  };
  try {
    const result = await ceremony(options);
    if (!result.error || !isSent || isAnswered) return result;
  } catch {
    // Reported below.
  }
  return { error: refusal ?? { code: isSent ? "ANSWER_LOST" : "UNREACHABLE" } };
}
