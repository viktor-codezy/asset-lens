import type { AssetRow } from "./import.interfaces";

export interface AssetTableProps {
  rows: AssetRow[];
  showSheet: boolean;
  openRowKey: string | null;
  onOpen: (rowKey: string) => void;
}

export interface AssetDrawerProps {
  row: AssetRow;
  /** null when the import is not saved: it then has no details page and cannot be edited. */
  importId: string | null;
  onClose: () => void;
}
