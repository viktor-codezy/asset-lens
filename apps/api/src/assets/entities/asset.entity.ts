import { ASSET_TYPES, type AssetType } from "@asset-lens/contracts";
import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  Unique,
  UpdateDateColumn,
} from "typeorm";
import { numberTransformer, oneOf } from "../../database/columnHelpers";
import { ImportSheetEntity } from "../../imports/entities/importSheet.entity";

@Entity({ name: "asset" })
@Unique("uq_asset_source_row", ["importSheetId", "sourceRowIndex"])
@Check("ck_asset_source_row", `"source_row_index" >= 0`)
@Check("ck_asset_type", oneOf("asset_type", ASSET_TYPES))
@Check("ck_asset_ram", `"ram_gb" > 0`)
@Check("ck_asset_screen_size", `"screen_size_inches" > 0`)
export class AssetEntity {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()", primaryKeyConstraintName: "pk_asset" })
  id: string;

  @Column({ type: "uuid" })
  importSheetId: string;

  @ManyToOne(() => ImportSheetEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "import_sheet_id", foreignKeyConstraintName: "fk_asset_import_sheet" })
  importSheet?: ImportSheetEntity;

  @Column({ type: "integer" })
  sourceRowIndex: number;

  @Column({ type: "text", default: "unknown" })
  assetType: AssetType;

  /** null means the app could not decide. */
  @Column({ type: "boolean", nullable: true })
  isComputer: boolean | null;

  @Column({ type: "text", nullable: true })
  manufacturer: string | null;

  @Column({ type: "text", nullable: true })
  model: string | null;

  /** Not unique on purpose: duplicates in real files should be reported, not rejected. */
  @Index("ix_asset_serial_number", { where: `"serial_number" IS NOT NULL` })
  @Column({ type: "text", nullable: true })
  serialNumber: string | null;

  @Column({ type: "text", nullable: true })
  cpu: string | null;

  @Column({ type: "numeric", precision: 12, scale: 2, nullable: true, transformer: numberTransformer })
  ramGb: number | null;

  @Column({ type: "numeric", precision: 4, scale: 1, nullable: true, transformer: numberTransformer })
  screenSizeInches: number | null;

  @Column({ type: "jsonb", default: {} })
  extraFields: Record<string, string>;

  @CreateDateColumn({ type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ type: "timestamptz" })
  updatedAt: Date;
}
