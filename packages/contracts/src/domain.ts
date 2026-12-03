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
export type AssetType = (typeof ASSET_TYPES)[number];

export const DRIVE_TYPES = ["ssd", "nvme", "hdd", "sas", "emmc", "unknown"] as const;
export type DriveType = (typeof DRIVE_TYPES)[number];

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
export type CoreField = (typeof CORE_FIELDS)[number];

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
export type ExtraField = (typeof EXTRA_FIELDS)[number];

/** `combined`: several values in one cell. `other`: keep under its own header. */
export const TARGET_FIELDS = [...CORE_FIELDS, ...EXTRA_FIELDS, "combined", "other", "ignored"] as const;
export type TargetField = (typeof TARGET_FIELDS)[number];

export const MAPPING_SOURCES = ["heuristic", "learned", "user"] as const;
export type MappingSource = (typeof MAPPING_SOURCES)[number];

export const IMPORT_STATUSES = ["completed", "failed"] as const;
export type ImportStatus = (typeof IMPORT_STATUSES)[number];

export interface ColumnMapping {
  columnIndex: number;
  headerText: string | null;
  targetField: TargetField;
  confidence: number;
  source: MappingSource;
}

export interface StorageDrive {
  driveQuantity: number;
  /** Capacity of one drive. */
  capacityGb: number;
  driveType: DriveType;
  raidLevel: string | null;
}

export interface FieldEvidence {
  fieldName: CoreField;
  sourceColumnIndex: number | null;
  sourceText: string | null;
  confidence: number;
  reason: string;
}

export interface AssetValues {
  assetType: AssetType;
  /** null means the app could not decide. */
  isComputer: boolean | null;
  manufacturer: string | null;
  model: string | null;
  serialNumber: string | null;
  cpu: string | null;
  ramGb: number | null;
  screenSizeInches: number | null;
  storage: StorageDrive[];
  extraFields: Record<string, string>;
}

export interface ExtractedAsset extends AssetValues {
  /** Row index inside the table's `rawCells`. */
  sourceRowIndex: number;
  evidence: FieldEvidence[];
}

export interface SkippedRow {
  rowIndex: number;
  reason: string;
  text: string;
}

export interface ExtractedTable {
  name: string;
  position: number;
  /** Where rawCells[0] sits in the original sheet. */
  firstRowIndex: number;
  isTransposed: boolean;
  headerRowIndex: number | null;
  rawCells: string[][];
  columnMappings: ColumnMapping[];
  assets: ExtractedAsset[];
  skippedRows: SkippedRow[];
}

export type WarningCode =
  | "duplicate_serial"
  | "missing_serial"
  | "suspicious_serial"
  | "unusual_ram"
  | "low_confidence"
  | "possible_non_computer";

export interface AssetWarning {
  code: WarningCode;
  message: string;
}

export interface AssetResponse extends ExtractedAsset {
  id: string | null;
  warnings: AssetWarning[];
}

export interface SheetResponse extends Omit<ExtractedTable, "assets"> {
  id: string | null;
  assets: AssetResponse[];
}

export interface ImportResponse {
  /** null when the database was unavailable and nothing was saved. */
  id: string | null;
  fileName: string;
  createdAt: string;
  sheets: SheetResponse[];
}

export interface ImportSummary {
  id: string;
  fileName: string;
  status: ImportStatus;
  errorMessage: string | null;
  assetCount: number;
  createdAt: string;
}

export interface UpdateMappingRequest {
  sheetId: string;
  columns: { columnIndex: number; targetField: TargetField }[];
  remember: boolean;
}

export interface UpdateAssetRequest {
  assetType?: AssetType;
  manufacturer?: string | null;
  model?: string | null;
  serialNumber?: string | null;
  cpu?: string | null;
  ramGb?: number | null;
  screenSizeInches?: number | null;
  /** Free text such as "2x 1TB SSD". */
  storageText?: string | null;
}

export interface ApiErrorResponse {
  statusCode: number;
  code: string;
  message: string;
  details: string[];
}

const COMPUTER_TYPES: readonly AssetType[] = [
  "laptop",
  "desktop",
  "workstation",
  "mini_pc",
  "all_in_one",
  "server",
  "tablet",
];
const UNDECIDED_TYPES: readonly AssetType[] = ["nas", "unknown"];

export function isComputerType(assetType: AssetType): boolean | null {
  if (UNDECIDED_TYPES.includes(assetType)) return null;
  return COMPUTER_TYPES.includes(assetType);
}

export function formatCapacity(capacityGb: number): string {
  if (capacityGb < 1000) return `${capacityGb} GB`;
  // 1024 and 2048 are binary terabytes; 1920 is the usual decimal SSD size.
  const divisor = capacityGb % 1024 === 0 ? 1024 : 1000;
  return `${Number((capacityGb / divisor).toFixed(2))} TB`;
}

export function formatDrive(drive: StorageDrive): string {
  const quantity = drive.driveQuantity > 1 ? `${drive.driveQuantity} x ` : "";
  const driveType =
    drive.driveType === "unknown"
      ? ""
      : ` ${drive.driveType === "nvme" ? "NVMe" : drive.driveType === "emmc" ? "eMMC" : drive.driveType.toUpperCase()}`;
  const raid = drive.raidLevel ? ` (${drive.raidLevel})` : "";
  return `${quantity}${formatCapacity(drive.capacityGb)}${driveType}${raid}`;
}

export function formatStorage(drives: StorageDrive[]): string {
  return drives.map(formatDrive).join(" + ");
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface SignedInUser {
  id: string;
  email: string;
}
