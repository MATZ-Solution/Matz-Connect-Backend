/** Escapes text so it is matched literally inside a regular expression. */
export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** A case-insensitive "contains" condition for user-supplied search text. */
export function containsText(text: string): { $regex: string; $options: string } {
  return { $regex: escapeRegExp(text), $options: 'i' };
}
