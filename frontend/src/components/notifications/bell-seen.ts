/**
 * How far each person has looked in the bell, so a reload or the next visit does not ring again for
 * logs already seen (DEC-072). Only a time is kept, in this browser. Without storage the bell still
 * works; it just forgets.
 */
const key = (userId: string) => `matz.bell-seen.${userId}`;

export function readSeenUpTo(userId: string): string {
  try {
    return localStorage.getItem(key(userId)) ?? '';
  } catch {
    return '';
  }
}

export function saveSeenUpTo(userId: string, createdAt: string): void {
  try {
    localStorage.setItem(key(userId), createdAt);
  } catch {
    // Private windows may refuse storage; the bell then rings again after a reload.
  }
}
