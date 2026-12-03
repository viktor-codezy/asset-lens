export interface Candidate {
  value: unknown;
  confidence: number;
  reason: string;
  sourceColumnIndex: number | null;
  sourceText: string | null;
}
