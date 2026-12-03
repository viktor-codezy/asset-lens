import type { SignedInUser } from "@asset-lens/contracts";
import { Body, Controller, Get, HttpCode, Post, Res, UseGuards } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type { Response } from "express";
import { AuthService } from "./auth.service";
import { sessionCookieOptions } from "./authSettings";
import { LoginDto } from "./dto/login.dto";
import { CurrentUser, Public } from "./jwtAuth.guard";
import { LoginThrottlerGuard } from "./loginThrottler.guard";
import { SESSION_COOKIE, SESSION_SECONDS } from "./auth.constants";

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @UseGuards(LoginThrottlerGuard)
  @Post("login")
  @HttpCode(200)
  async login(
    @Body() { email, password }: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<SignedInUser> {
    const user = await this.authService.login(email, password);
    const token = await this.authService.issueToken(user);
    response.cookie(SESSION_COOKIE, token, { ...sessionCookieOptions(), maxAge: SESSION_SECONDS * 1000 });
    return user;
  }

  @Public()
  @Post("logout")
  @HttpCode(204)
  logout(@Res({ passthrough: true }) response: Response): void {
    response.clearCookie(SESSION_COOKIE, sessionCookieOptions());
  }

  @Get("me")
  currentUser(@CurrentUser() user: SignedInUser): SignedInUser {
    return user;
  }
}
