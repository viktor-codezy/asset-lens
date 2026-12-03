import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateLearnedMapping1796269966502 implements MigrationInterface {
  name = "CreateLearnedMapping1796269966502";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "learned_mapping" ("id" uuid NOT NULL DEFAULT uuidv7(), "normalized_header" text NOT NULL, "target_field" text NOT NULL, "usage_count" integer NOT NULL DEFAULT '1', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "uq_learned_mapping_header" UNIQUE ("normalized_header"), CONSTRAINT "ck_learned_mapping_target_field" CHECK ("target_field" IN ('asset_type', 'manufacturer', 'model', 'serial_number', 'cpu', 'ram', 'storage', 'screen_size', 'asset_tag', 'assigned_to', 'location', 'department', 'purchase_date', 'warranty', 'operating_system', 'graphics', 'hostname', 'status', 'notes', 'quantity', 'combined', 'other', 'ignored')), CONSTRAINT "ck_learned_mapping_usage" CHECK ("usage_count" > 0), CONSTRAINT "pk_learned_mapping" PRIMARY KEY ("id"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "learned_mapping"`);
  }
}
