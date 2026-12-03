export interface LocatedTable {
  name: string;
  firstRowIndex: number;
  isTransposed: boolean;
  headerRowIndex: number | null;
  headers: (string | null)[];
  rawCells: string[][];
}

export interface HeaderScore {
  matchedCells: number;
  matchedFields: number;
  filledCells: number;
  looksLikeData: boolean;
}
