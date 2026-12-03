import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateColumnMapping1796269962231 implements MigrationInterface {
  name = "CreateColumnMapping1796269962231";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "column_mapping" ("id" uuid NOT NULL DEFAULT uuidv7(), "import_sheet_id" uuid NOT NULL, "column_index" integer NOT NULL, "header_text" text, "target_field" text NOT NULL, "confidence" numeric(3,2) NOT NULL, "source" text NOT NULL, CONSTRAINT "uq_column_mapping_column" UNIQUE ("import_sheet_id", "column_index"), CONSTRAINT "ck_column_mapping_target_field" CHECK ("target_field" IN ('asset_type', 'manufacturer', 'model', 'serial_number', 'cpu', 'ram', 'storage', 'screen_size', 'asset_tag', 'assigned_to', 'location', 'department', 'purchase_date', 'warranty', 'operating_system', 'graphics', 'hostname', 'status', 'notes', 'quantity', 'combined', 'other', 'ignored')), CONSTRAINT "ck_column_mapping_source" CHECK ("source" IN ('heuristic', 'learned', 'user')), CONSTRAINT "ck_column_mapping_confidence" CHECK ("confidence" BETWEEN 0 AND 1), CONSTRAINT "ck_column_mapping_column_index" CHECK ("column_index" >= 0), CONSTRAINT "pk_column_mapping" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "column_mapping" ADD CONSTRAINT "fk_column_mapping_import_sheet" FOREIGN KEY ("import_sheet_id") REFERENCES "import_sheet"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "column_mapping" DROP CONSTRAINT "fk_column_mapping_import_sheet"`);
    await queryRunner.query(`DROP TABLE "column_mapping"`);
  }
}
