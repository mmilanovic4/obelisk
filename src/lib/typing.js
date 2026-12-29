/**
 * The text of an input after a change, with `complete` applied if it was typed or pasted
 * at the end. Completing a change in the middle would move digits to another part, and a
 * separator that comes back could never be deleted.
 */
export const completeTyping = ({ value, selectionStart }, previous, complete) =>
  selectionStart === value.length && !previous.startsWith(value)
    ? complete(value)
    : value;
