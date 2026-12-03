import { Logger } from "@nestjs/common";
import { randomBytes } from "node:crypto";

export const SESSION_COOKIE = "asset_lens_session";
export const SESSION_SECONDS = 8 * 60 * 60;
export const TOKEN_ISSUER = "asset-lens";
const MIN_SECRET_LENGTH = 32;

/** Without a configured secret, a random one is used. That is safe, but a restart signs everyone out. */
export function readJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    new Logger("Auth").warn("JWT_SECRET is not set. Using a random secret, so a restart signs everyone out.");
    return randomBytes(48).toString("base64url");
  }
  if (secret.length < MIN_SECRET_LENGTH)
    throw new Error(`JWT_SECRET must have at least ${MIN_SECRET_LENGTH} characters.`);
  return secret;
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "strict" as const,
    // Browsers drop secure cookies on plain http, so this is turned on only behind https.
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
  };
}
