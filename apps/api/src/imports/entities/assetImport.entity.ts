import { IMPORT_STATUSES, type ImportStatus } from "@asset-lens/contracts";
import { Check, Column, CreateDateColumn, Entity, Index, PrimaryColumn, UpdateDateColumn } from "typeorm";
import { numberTransformer, oneOf } from "../../database/columnHelpers";

@Entity({ name: "asset_import" })
@Check("ck_asset_import_file_size", `"file_size_bytes" >= 0`)
@Check("ck_asset_import_status", oneOf("status", IMPORT_STATUSES))
export class AssetImportEntity {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()", primaryKeyConstraintName: "pk_asset_import" })
  id: string;

  @Column({ type: "text" })
  fileName: string;

  @Column({ type: "bigint", transformer: numberTransformer })
  fileSizeBytes: number;

  @Column({ type: "text" })
  status: ImportStatus;

  @Column({ type: "text", nullable: true })
  errorMessage: string | null;

  @Index("ix_asset_import_created_at")
  @CreateDateColumn({ type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ type: "timestamptz" })
  updatedAt: Date;
}
