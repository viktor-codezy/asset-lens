import { DataSource } from "typeorm";
import { databaseOptions } from "../src/database/databaseOptions";

describe("migrations", () => {
  let dataSource: DataSource;

  beforeAll(async () => {
    dataSource = await new DataSource(databaseOptions()).initialize();
  });
  afterAll(() => dataSource.destroy());

  const tableNames = async () => {
    const rows: { table_name: string }[] = await dataSource.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1",
    );
    return rows.map((row) => row.table_name);
  };

  it("can be undone completely and applied again", async () => {
    const before = await tableNames();
    for (let count = 0; count < dataSource.migrations.length; count++) await dataSource.undoLastMigration();
    expect(await tableNames()).toEqual(["schema_migration"]);
    await dataSource.runMigrations();
    expect(await tableNames()).toEqual(before);
  });

  it("matches the entities", async () => {
    const pending = await dataSource.driver.createSchemaBuilder().log();
    expect(pending.upQueries).toEqual([]);
  });
});
