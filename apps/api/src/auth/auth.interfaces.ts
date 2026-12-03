import type { SignedInUser } from "@asset-lens/contracts";
import type { Request } from "express";

export interface AuthenticatedRequest extends Request {
  user: SignedInUser;
}

export interface TokenPayload {
  sub: string;
  email: string;
}
