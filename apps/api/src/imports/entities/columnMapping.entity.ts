import { MAPPING_SOURCES, TARGET_FIELDS, type MappingSource, type TargetField } from "@asset-lens/contracts";
import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, Unique } from "typeorm";
import { numberTransformer, oneOf } from "../../database/columnHelpers";
import { ImportSheetEntity } from "./importSheet.entity";

@Entity({ name: "column_mapping" })
@Unique("uq_column_mapping_column", ["importSheetId", "columnIndex"])
@Check("ck_column_mapping_column_index", `"column_index" >= 0`)
@Check("ck_column_mapping_confidence", `"confidence" BETWEEN 0 AND 1`)
@Check("ck_column_mapping_source", oneOf("source", MAPPING_SOURCES))
@Check("ck_column_mapping_target_field", oneOf("target_field", TARGET_FIELDS))
export class ColumnMappingEntity {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()", primaryKeyConstraintName: "pk_column_mapping" })
  id: string;

  @Column({ type: "uuid" })
  importSheetId: string;

  @ManyToOne(() => ImportSheetEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "import_sheet_id", foreignKeyConstraintName: "fk_column_mapping_import_sheet" })
  importSheet?: ImportSheetEntity;

  @Column({ type: "integer" })
  columnIndex: number;

  @Column({ type: "text", nullable: true })
  headerText: string | null;

  @Column({ type: "text" })
  targetField: TargetField;

  @Column({ type: "numeric", precision: 3, scale: 2, transformer: numberTransformer })
  confidence: number;

  @Column({ type: "text" })
  source: MappingSource;
}
