import { Errors } from '../utils/errors.js';

const DUPLICATE_KEY = 11_000;

export function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' && error !== null && 'code' in error && error.code === DUPLICATE_KEY
  );
}

/**
 * Reports a unique-index violation as a 409 on the named field. The unique index, not a
 * prior lookup, is what guarantees uniqueness, so two simultaneous requests cannot both pass.
 */
export async function mapDuplicateKey<T>(operation: Promise<T>, field: string): Promise<T> {
  try {
    return await operation;
  } catch (error) {
    if (isDuplicateKeyError(error)) throw Errors.conflict([{ field, message: 'Already in use' }]);
    throw error;
  }
}
