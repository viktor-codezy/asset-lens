import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateAssetTables1796269964350 implements MigrationInterface {
  name = "CreateAssetTables1796269964350";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "asset" ("id" uuid NOT NULL DEFAULT uuidv7(), "import_sheet_id" uuid NOT NULL, "source_row_index" integer NOT NULL, "asset_type" text NOT NULL DEFAULT 'unknown', "is_computer" boolean, "manufacturer" text, "model" text, "serial_number" text, "cpu" text, "ram_gb" numeric(12,2), "screen_size_inches" numeric(4,1), "extra_fields" jsonb NOT NULL DEFAULT '{}', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "uq_asset_source_row" UNIQUE ("import_sheet_id", "source_row_index"), CONSTRAINT "ck_asset_screen_size" CHECK ("screen_size_inches" > 0), CONSTRAINT "ck_asset_ram" CHECK ("ram_gb" > 0), CONSTRAINT "ck_asset_type" CHECK ("asset_type" IN ('laptop', 'desktop', 'workstation', 'mini_pc', 'all_in_one', 'server', 'tablet', 'nas', 'monitor', 'peripheral', 'phone', 'network', 'printer', 'other', 'unknown')), CONSTRAINT "ck_asset_source_row" CHECK ("source_row_index" >= 0), CONSTRAINT "pk_asset" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "ix_asset_serial_number" ON "asset"  ("serial_number") WHERE "serial_number" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE TABLE "asset_storage" ("id" uuid NOT NULL DEFAULT uuidv7(), "asset_id" uuid NOT NULL, "position" integer NOT NULL, "drive_quantity" integer NOT NULL DEFAULT '1', "capacity_gb" numeric(14,2) NOT NULL, "drive_type" text NOT NULL DEFAULT 'unknown', "raid_level" text, CONSTRAINT "uq_asset_storage_position" UNIQUE ("asset_id", "position"), CONSTRAINT "ck_asset_storage_drive_type" CHECK ("drive_type" IN ('ssd', 'nvme', 'hdd', 'sas', 'emmc', 'unknown')), CONSTRAINT "ck_asset_storage_capacity" CHECK ("capacity_gb" > 0), CONSTRAINT "ck_asset_storage_quantity" CHECK ("drive_quantity" > 0), CONSTRAINT "pk_asset_storage" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "asset_field_evidence" ("id" uuid NOT NULL DEFAULT uuidv7(), "asset_id" uuid NOT NULL, "field_name" text NOT NULL, "source_column_index" integer, "source_text" text, "confidence" numeric(3,2) NOT NULL, "reason" text NOT NULL, CONSTRAINT "uq_asset_field_evidence_field" UNIQUE ("asset_id", "field_name"), CONSTRAINT "ck_asset_field_evidence_field_name" CHECK ("field_name" IN ('asset_type', 'manufacturer', 'model', 'serial_number', 'cpu', 'ram', 'storage', 'screen_size')), CONSTRAINT "ck_asset_field_evidence_confidence" CHECK ("confidence" BETWEEN 0 AND 1), CONSTRAINT "pk_asset_field_evidence" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "asset" ADD CONSTRAINT "fk_asset_import_sheet" FOREIGN KEY ("import_sheet_id") REFERENCES "import_sheet"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "asset_storage" ADD CONSTRAINT "fk_asset_storage_asset" FOREIGN KEY ("asset_id") REFERENCES "asset"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "asset_field_evidence" ADD CONSTRAINT "fk_asset_field_evidence_asset" FOREIGN KEY ("asset_id") REFERENCES "asset"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "asset_field_evidence" DROP CONSTRAINT "fk_asset_field_evidence_asset"`);
    await queryRunner.query(`ALTER TABLE "asset_storage" DROP CONSTRAINT "fk_asset_storage_asset"`);
    await queryRunner.query(`ALTER TABLE "asset" DROP CONSTRAINT "fk_asset_import_sheet"`);
    await queryRunner.query(`DROP TABLE "asset_field_evidence"`);
    await queryRunner.query(`DROP TABLE "asset_storage"`);
    await queryRunner.query(`DROP INDEX "public"."ix_asset_serial_number"`);
    await queryRunner.query(`DROP TABLE "asset"`);
  }
}
