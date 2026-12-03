import type { TargetField } from "@asset-lens/contracts";
import type { AssetFilter } from "@/lib/assetFilter.interfaces";

export const FILTERS: { filter: AssetFilter; label: string }[] = [
  { filter: "all", label: "All assets" },
  { filter: "computers", label: "Computers" },
  { filter: "not_computers", label: "Not computers" },
  { filter: "to_check", label: "To check" },
];

export const SPECIAL_FIELDS: TargetField[] = ["combined", "other", "ignored"];

export const SAMPLE_COUNT = 3;

export const SAMPLES = ["sample_assets_1.xlsx", "sample_assets_2.csv"];

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
