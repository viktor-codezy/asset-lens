/** A one-line description of anything that was thrown, for log messages. */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
