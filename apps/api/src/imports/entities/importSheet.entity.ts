import type { SkippedRow } from "@asset-lens/contracts";
import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, Unique } from "typeorm";
import { AssetImportEntity } from "./assetImport.entity";

@Entity({ name: "import_sheet" })
@Unique("uq_import_sheet_position", ["assetImportId", "position"])
@Check("ck_import_sheet_position", `"position" >= 0`)
@Check("ck_import_sheet_first_row", `"first_row_index" >= 0`)
@Check("ck_import_sheet_header_row", `"header_row_index" >= 0`)
export class ImportSheetEntity {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()", primaryKeyConstraintName: "pk_import_sheet" })
  id: string;

  @Column({ type: "uuid" })
  assetImportId: string;

  @ManyToOne(() => AssetImportEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "asset_import_id", foreignKeyConstraintName: "fk_import_sheet_asset_import" })
  assetImport?: AssetImportEntity;

  @Column({ type: "text" })
  name: string;

  @Column({ type: "integer" })
  position: number;

  @Column({ type: "integer" })
  firstRowIndex: number;

  @Column({ type: "boolean" })
  isTransposed: boolean;

  /** null means no header was found. */
  @Column({ type: "integer", nullable: true })
  headerRowIndex: number | null;

  @Column({ type: "jsonb" })
  rawCells: string[][];

  @Column({ type: "jsonb" })
  skippedRows: SkippedRow[];
}
