import { Injectable } from "@nestjs/common";
import { ThrottlerGuard } from "@nestjs/throttler";
import type { Request } from "express";

/** Counts attempts per account. The web proxy hides visitors' addresses, so counting by address would block everyone. */
@Injectable()
export class LoginThrottlerGuard extends ThrottlerGuard {
  protected override async getTracker(request: Request): Promise<string> {
    const email: unknown = (request.body as { email?: unknown } | undefined)?.email;
    return typeof email === "string" ? email.trim().toLowerCase().slice(0, 254) : "unknown";
  }

  protected override async getErrorMessage(): Promise<string> {
    return "Too many attempts. Please wait a minute and try again.";
  }
}
