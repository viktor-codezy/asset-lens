import { hash } from "@node-rs/argon2";
import { isEmail } from "class-validator";
import type { DataSource } from "typeorm";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "./auth.constants";

/** Creates an account, or changes its password if it already exists. */
export async function saveUser(dataSource: DataSource, rawEmail: string, password: string): Promise<void> {
  const email = rawEmail.trim().toLowerCase();
  if (!isEmail(email)) throw new Error("USER_EMAIL must be a valid email address.");
  if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
    throw new Error(`USER_PASSWORD must have ${MIN_PASSWORD_LENGTH} to ${MAX_PASSWORD_LENGTH} characters.`);
  }
  await dataSource.query(
    `INSERT INTO app_user (email, password_hash) VALUES ($1, $2)
     ON CONFLICT ON CONSTRAINT uq_app_user_email
     DO UPDATE SET password_hash = EXCLUDED.password_hash, updated_at = now()`,
    [email, await hash(password)],
  );
}
