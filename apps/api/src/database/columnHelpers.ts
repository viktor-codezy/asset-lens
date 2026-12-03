import type { ValueTransformer } from "typeorm";

/** Postgres returns numeric and bigint as text to avoid rounding. Our values are small enough for a number. */
export const numberTransformer: ValueTransformer = {
  to: (value: number | null | undefined) => value,
  from: (value: string | null) => (value === null ? null : Number(value)),
};

export function oneOf(columnName: string, allowedValues: readonly string[]): string {
  return `"${columnName}" IN (${allowedValues.map((value) => `'${value}'`).join(", ")})`;
}
