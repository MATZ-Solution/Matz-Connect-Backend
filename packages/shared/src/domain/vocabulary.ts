/** A stored code paired with the label screens show for it (D16: labels can change, codes cannot). */
export interface Option<TValue extends string = string> {
  readonly value: TValue;
  readonly label: string;
}

export function toOptions<TValue extends string>(
  values: readonly TValue[],
  labels: Readonly<Record<TValue, string>>,
): Option<TValue>[] {
  return values.map((value) => ({ value, label: labels[value] }));
}
