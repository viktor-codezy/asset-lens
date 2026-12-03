export interface RawSheet {
  name: string;
  rows: string[][];
}

export type SpreadsheetErrorCode = "unsupported_type" | "unreadable_file" | "empty_file" | "too_large";
