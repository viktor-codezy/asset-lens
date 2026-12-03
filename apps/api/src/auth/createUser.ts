import dataSource from "../database/dataSource";
import { saveUser } from "./saveUser";

/** There is no sign-up page, so accounts are made with: pnpm --filter @asset-lens/api user:create */
async function createUser(): Promise<void> {
  await dataSource.initialize();
  try {
    await saveUser(dataSource, process.env.USER_EMAIL ?? "", process.env.USER_PASSWORD ?? "");
    console.log("The account is ready.");
  } finally {
    await dataSource.destroy();
  }
}

createUser().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
