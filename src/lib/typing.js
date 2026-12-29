/**
 * The text of a date or time input after a change. A change that brings in anything but
 * digits and separators is refused as a whole: without its letters, "6:30 PM" would be
 * another time.
 *
 * `complete` is applied to what was typed or pasted at the end. Completing a change in the
 * middle would move digits to another part, and a separator that comes back could never be
 * deleted.
 */
export function completeTyping(input, previous, complete) {
  const { value, selectionStart } = input;
  if (/[^\d\s.,:/-]/.test(value)) {
    // React puts the previous text back after this event, with the cursor at its end.
    const cursor = previous.length - (value.length - selectionStart);
    queueMicrotask(() => input.setSelectionRange(cursor, cursor));
    return previous;
  }
  const isAtEnd = selectionStart === value.length;
  return isAtEnd && !previous.startsWith(value) ? complete(value) : value;
}
