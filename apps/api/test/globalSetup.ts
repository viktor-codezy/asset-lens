import "reflect-metadata";
import { Client } from "pg";
import { DataSource } from "typeorm";
import { databaseOptions } from "../src/database/databaseOptions";
import { adminDatabaseUrl, testDatabaseUrl } from "./testDatabase";

export default async function prepareTestDatabase(): Promise<void> {
  const client = new Client({ connectionString: adminDatabaseUrl() });
  await client.connect();
  await client.query("DROP DATABASE IF EXISTS asset_lens_test WITH (FORCE)");
  await client.query("CREATE DATABASE asset_lens_test");
  await client.end();

  const dataSource = await new DataSource(databaseOptions(testDatabaseUrl())).initialize();
  await dataSource.runMigrations();
  await dataSource.destroy();
}
