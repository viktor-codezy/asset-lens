import { DRIVE_TYPES, type DriveType } from "@asset-lens/contracts";
import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, Unique } from "typeorm";
import { numberTransformer, oneOf } from "../../database/columnHelpers";
import { AssetEntity } from "./asset.entity";

@Entity({ name: "asset_storage" })
@Unique("uq_asset_storage_position", ["assetId", "position"])
@Check("ck_asset_storage_quantity", `"drive_quantity" > 0`)
@Check("ck_asset_storage_capacity", `"capacity_gb" > 0`)
@Check("ck_asset_storage_drive_type", oneOf("drive_type", DRIVE_TYPES))
export class AssetStorageEntity {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()", primaryKeyConstraintName: "pk_asset_storage" })
  id: string;

  @Column({ type: "uuid" })
  assetId: string;

  @ManyToOne(() => AssetEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "asset_id", foreignKeyConstraintName: "fk_asset_storage_asset" })
  asset?: AssetEntity;

  @Column({ type: "integer" })
  position: number;

  @Column({ type: "integer", default: 1 })
  driveQuantity: number;

  /** Capacity of one drive. */
  @Column({ type: "numeric", precision: 14, scale: 2, transformer: numberTransformer })
  capacityGb: number;

  @Column({ type: "text", default: "unknown" })
  driveType: DriveType;

  @Column({ type: "text", nullable: true })
  raidLevel: string | null;
}
