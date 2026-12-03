const localUrl = "postgres://asset_lens:asset_lens_local@localhost:5433/asset_lens";

/** Tests always use their own database, so they can never erase real imports. */
export function testDatabaseUrl(): string {
  const url = new URL(process.env.DATABASE_URL ?? localUrl);
  url.pathname = "/asset_lens_test";
  return url.toString();
}

export function adminDatabaseUrl(): string {
  const url = new URL(process.env.DATABASE_URL ?? localUrl);
  url.pathname = "/postgres";
  return url.toString();
}
