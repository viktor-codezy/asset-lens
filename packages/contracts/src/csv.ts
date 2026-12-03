import { formatStorage, type ImportResponse } from "./domain";

/** Text starting with these characters can run as a formula in Excel. */
const FORMULA_START = /^[=+\-@\t\r]/;

function escapeCsvCell(value: string | number | boolean | null): string {
  if (value === null) return "";
  let text = String(value);
  if (typeof value === "string" && FORMULA_START.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function importToCsv(result: ImportResponse): string {
  const assets = result.sheets.flatMap((sheet) => sheet.assets.map((asset) => ({ sheet, asset })));
  const extraKeys = [...new Set(assets.flatMap(({ asset }) => Object.keys(asset.extraFields)))].sort();
  const header = [
    "sheet",
    "asset_type",
    "is_computer",
    "manufacturer",
    "model",
    "serial_number",
    "cpu",
    "ram_gb",
    "storage",
    "screen_size_inches",
    ...extraKeys,
    "warnings",
  ];
  const rows = assets.map(({ sheet, asset }) => [
    sheet.name,
    asset.assetType,
    asset.isComputer,
    asset.manufacturer,
    asset.model,
    asset.serialNumber,
    asset.cpu,
    asset.ramGb,
    formatStorage(asset.storage),
    asset.screenSizeInches,
    ...extraKeys.map((key) => asset.extraFields[key] ?? null),
    asset.warnings.map((warning) => warning.message).join("; "),
  ]);
  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\r\n");
}
