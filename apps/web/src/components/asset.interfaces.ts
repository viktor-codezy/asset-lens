import type { AssetRow } from "./import.interfaces";

export interface AssetTableProps {
  rows: AssetRow[];
  showSheet: boolean;
  openRowKey: string | null;
  onOpen: (rowKey: string) => void;
}
