import { CORE_FIELDS, type CoreField } from "@asset-lens/contracts";
import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, Unique } from "typeorm";
import { numberTransformer, oneOf } from "../../database/columnHelpers";
import { AssetEntity } from "./asset.entity";

@Entity({ name: "asset_field_evidence" })
@Unique("uq_asset_field_evidence_field", ["assetId", "fieldName"])
@Check("ck_asset_field_evidence_confidence", `"confidence" BETWEEN 0 AND 1`)
@Check("ck_asset_field_evidence_field_name", oneOf("field_name", CORE_FIELDS))
export class AssetFieldEvidenceEntity {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()", primaryKeyConstraintName: "pk_asset_field_evidence" })
  id: string;

  @Column({ type: "uuid" })
  assetId: string;

  @ManyToOne(() => AssetEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "asset_id", foreignKeyConstraintName: "fk_asset_field_evidence_asset" })
  asset?: AssetEntity;

  @Column({ type: "text" })
  fieldName: CoreField;

  /** null means the value was inferred or typed by the user. */
  @Column({ type: "integer", nullable: true })
  sourceColumnIndex: number | null;

  @Column({ type: "text", nullable: true })
  sourceText: string | null;

  @Column({ type: "numeric", precision: 3, scale: 2, transformer: numberTransformer })
  confidence: number;

  @Column({ type: "text" })
  reason: string;
}
