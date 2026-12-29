/** Leaves an input as it was before the change, with the cursor in the same place. */
function refuse(input, previous) {
  // React puts the previous text back after this event, with the cursor at its end.
  const cursor = previous.length - (input.value.length - input.selectionStart);
  queueMicrotask(() => input.setSelectionRange(cursor, cursor));
  return previous;
}

/**
 * The text of an input for a number, date or time after a change. A change that brings in
 * anything but digits and separators is refused as a whole: without its letters,
 * "6:30 PM" would be another time.
 */
export const refuseLetters = (input, previous) =>
  /[^\d\s.,:/-]/.test(input.value) ? refuse(input, previous) : input.value;

/**
 * Also applies `complete` to what was typed or pasted at the end. Completing a change in
 * the middle would move digits to another part, and a separator that comes back could
 * never be deleted.
 *
 * A change that makes the text longer than `fits` allows is refused as well. Cutting it
 * off, as the maxLength of an input does, could leave another date.
 */
export function completeTyping(input, previous, complete, fits) {
  const isAtEnd = input.selectionStart === input.value.length;
  const value = refuseLetters(input, previous);
  const text = isAtEnd && !previous.startsWith(value) ? complete(value) : value;
  return text.length > previous.length && !fits(text) ? refuse(input, previous) : text;
}
