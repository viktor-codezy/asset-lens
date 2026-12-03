import { TARGET_FIELDS, type TargetField } from "@asset-lens/contracts";
import { Check, Column, CreateDateColumn, Entity, PrimaryColumn, Unique, UpdateDateColumn } from "typeorm";
import { oneOf } from "../database/columnHelpers";

@Entity({ name: "learned_mapping" })
@Unique("uq_learned_mapping_header", ["normalizedHeader"])
@Check("ck_learned_mapping_usage", `"usage_count" > 0`)
@Check("ck_learned_mapping_target_field", oneOf("target_field", TARGET_FIELDS))
export class LearnedMappingEntity {
  @PrimaryColumn({ type: "uuid", default: () => "uuidv7()", primaryKeyConstraintName: "pk_learned_mapping" })
  id: string;

  @Column({ type: "text" })
  normalizedHeader: string;

  @Column({ type: "text" })
  targetField: TargetField;

  @Column({ type: "integer", default: 1 })
  usageCount: number;

  @CreateDateColumn({ type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ type: "timestamptz" })
  updatedAt: Date;
}
