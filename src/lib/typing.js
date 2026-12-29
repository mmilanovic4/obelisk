/**
 * The text of an input for a number, date or time after a change. A change that brings in
 * anything but digits and separators is refused as a whole: without its letters,
 * "6:30 PM" would be another time.
 */
export function refuseLetters(input, previous) {
  const { value, selectionStart } = input;
  if (!/[^\d\s.,:/-]/.test(value)) return value;
  // React puts the previous text back after this event, with the cursor at its end.
  const cursor = previous.length - (value.length - selectionStart);
  queueMicrotask(() => input.setSelectionRange(cursor, cursor));
  return previous;
}

/**
 * Also applies `complete` to what was typed or pasted at the end. Completing a change in
 * the middle would move digits to another part, and a separator that comes back could
 * never be deleted.
 */
export function completeTyping(input, previous, complete) {
  const isAtEnd = input.selectionStart === input.value.length;
  const value = refuseLetters(input, previous);
  return isAtEnd && !previous.startsWith(value) ? complete(value) : value;
}
