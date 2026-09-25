/** The fields of `values` that differ from `original`, for PATCH requests that send only changes. */
export function changedFields<T extends Record<string, unknown>>(
  values: T,
  original: Partial<Record<keyof T, unknown>>,
): Partial<T> {
  const changes: Partial<T> = {};
  for (const key of Object.keys(values) as (keyof T)[]) {
    if (values[key] !== original[key]) changes[key] = values[key];
  }
  return changes;
}
