import type { AssetType } from "./domain.interfaces";

export const ASSET_TYPES = [
  "laptop",
  "desktop",
  "workstation",
  "mini_pc",
  "all_in_one",
  "server",
  "tablet",
  "nas",
  "monitor",
  "peripheral",
  "phone",
  "network",
  "printer",
  "other",
  "unknown",
] as const;

export const DRIVE_TYPES = ["ssd", "nvme", "hdd", "sas", "emmc", "unknown"] as const;

/** Fields that have a dedicated place on an asset. */
export const CORE_FIELDS = [
  "asset_type",
  "manufacturer",
  "model",
  "serial_number",
  "cpu",
  "ram",
  "storage",
  "screen_size",
] as const;

/** Useful bonus fields, kept as text in `extraFields`. */
export const EXTRA_FIELDS = [
  "asset_tag",
  "assigned_to",
  "location",
  "department",
  "purchase_date",
  "warranty",
  "operating_system",
  "graphics",
  "hostname",
  "status",
  "notes",
  "quantity",
] as const;

/** `combined`: several values in one cell. `other`: keep under its own header. */
export const TARGET_FIELDS = [...CORE_FIELDS, ...EXTRA_FIELDS, "combined", "other", "ignored"] as const;

export const MAPPING_SOURCES = ["heuristic", "learned", "user"] as const;

export const IMPORT_STATUSES = ["completed", "failed"] as const;

export const COMPUTER_TYPES: readonly AssetType[] = [
  "laptop",
  "desktop",
  "workstation",
  "mini_pc",
  "all_in_one",
  "server",
  "tablet",
];

export const UNDECIDED_TYPES: readonly AssetType[] = ["nas", "unknown"];
