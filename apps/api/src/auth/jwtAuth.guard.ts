import type { SignedInUser } from "@asset-lens/contracts";
import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";
import { SESSION_COOKIE } from "./authSettings";
import { AuthService } from "./auth.service";

const PUBLIC_ROUTE = "publicRoute";

export interface AuthenticatedRequest extends Request {
  user: SignedInUser;
}

/** Every route needs a sign-in unless it is marked with this. */
export const Public = () => SetMetadata(PUBLIC_ROUTE, true);

export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<AuthenticatedRequest>().user,
);

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC_ROUTE, [context.getHandler(), context.getClass()]))
      return true;
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token: unknown = request.cookies?.[SESSION_COOKIE];
    const user = typeof token === "string" ? await this.authService.readToken(token) : null;
    if (!user) throw new UnauthorizedException("Please sign in.");
    request.user = user;
    return true;
  }
}
