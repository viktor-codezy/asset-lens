import type { CoreField } from "@asset-lens/contracts";

export const ASSET_FIELDS: CoreField[] = [
  "asset_type",
  "manufacturer",
  "model",
  "serial_number",
  "cpu",
  "ram",
  "storage",
  "screen_size",
];

export const PAGE_SIZE = 100;

export const CHECK_BELOW = 0.6;
