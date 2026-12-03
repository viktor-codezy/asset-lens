import path from "node:path";
import type { DataSourceOptions } from "typeorm";
import { entities } from "./entities";
import { SnakeNamingStrategy } from "./snakeNamingStrategy";
import { LOCAL_DATABASE_URL } from "./database.constants";

export function databaseOptions(
  url = process.env.DATABASE_URL ?? LOCAL_DATABASE_URL,
): Extract<DataSourceOptions, { type: "postgres" }> {
  return {
    type: "postgres",
    url,
    entities,
    migrations: [path.join(__dirname, "migrations/*.{js,ts}")],
    migrationsTableName: "schema_migration",
    namingStrategy: new SnakeNamingStrategy(),
    synchronize: false,
    extra: { connectionTimeoutMillis: 3000 },
  };
}
