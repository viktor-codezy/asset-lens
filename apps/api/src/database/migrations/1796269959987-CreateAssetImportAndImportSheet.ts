import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateAssetImportAndImportSheet1796269959987 implements MigrationInterface {
  name = "CreateAssetImportAndImportSheet1796269959987";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "asset_import" ("id" uuid NOT NULL DEFAULT uuidv7(), "file_name" text NOT NULL, "file_size_bytes" bigint NOT NULL, "status" text NOT NULL, "error_message" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_asset_import_status" CHECK ("status" IN ('completed', 'failed')), CONSTRAINT "ck_asset_import_file_size" CHECK ("file_size_bytes" >= 0), CONSTRAINT "pk_asset_import" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "ix_asset_import_created_at" ON "asset_import"  ("created_at") `);
    await queryRunner.query(
      `CREATE TABLE "import_sheet" ("id" uuid NOT NULL DEFAULT uuidv7(), "asset_import_id" uuid NOT NULL, "name" text NOT NULL, "position" integer NOT NULL, "first_row_index" integer NOT NULL, "is_transposed" boolean NOT NULL, "header_row_index" integer, "raw_cells" jsonb NOT NULL, "skipped_rows" jsonb NOT NULL, CONSTRAINT "uq_import_sheet_position" UNIQUE ("asset_import_id", "position"), CONSTRAINT "ck_import_sheet_header_row" CHECK ("header_row_index" >= 0), CONSTRAINT "ck_import_sheet_first_row" CHECK ("first_row_index" >= 0), CONSTRAINT "ck_import_sheet_position" CHECK ("position" >= 0), CONSTRAINT "pk_import_sheet" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "import_sheet" ADD CONSTRAINT "fk_import_sheet_asset_import" FOREIGN KEY ("asset_import_id") REFERENCES "asset_import"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "import_sheet" DROP CONSTRAINT "fk_import_sheet_asset_import"`);
    await queryRunner.query(`DROP TABLE "import_sheet"`);
    await queryRunner.query(`DROP INDEX "public"."ix_asset_import_created_at"`);
    await queryRunner.query(`DROP TABLE "asset_import"`);
  }
}
