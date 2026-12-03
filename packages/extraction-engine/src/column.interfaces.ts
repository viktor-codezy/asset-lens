import type { TargetField } from "@asset-lens/contracts";

export type LearnedMappings = ReadonlyMap<string, TargetField>;

export interface HeaderMatch {
  targetField: TargetField;
  score: number;
}

export type ValueScores = Partial<Record<TargetField, number>>;
