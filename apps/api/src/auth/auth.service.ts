import type { SignedInUser } from "@asset-lens/contracts";
import { Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { InjectRepository } from "@nestjs/typeorm";
import { hash, verify } from "@node-rs/argon2";
import { randomBytes } from "node:crypto";
import type { Repository } from "typeorm";
import { DatabaseConnectionService } from "../database/databaseConnection.service";
import { AppUserEntity } from "../database/entities/appUser.entity";
import type { TokenPayload } from "./auth.interfaces";

@Injectable()
export class AuthService {
  /** Checked when the email is unknown, so both failures take the same time. */
  private readonly unusedHash = hash(randomBytes(32));

  constructor(
    @InjectRepository(AppUserEntity) private readonly users: Repository<AppUserEntity>,
    private readonly jwtService: JwtService,
    private readonly databaseConnection: DatabaseConnectionService,
  ) {}

  async login(email: string, password: string): Promise<SignedInUser> {
    await this.databaseConnection.requireAvailable();
    const user = await this.users.findOne({ where: { email }, select: { id: true, email: true, passwordHash: true } });
    const isCorrect = await verify(user?.passwordHash ?? (await this.unusedHash), password);
    if (!user || !isCorrect) throw new UnauthorizedException("The email or password is not correct.");
    return { id: user.id, email: user.email };
  }

  issueToken(user: SignedInUser): Promise<string> {
    const payload: TokenPayload = { sub: user.id, email: user.email };
    return this.jwtService.signAsync(payload);
  }

  /** Needs no database, so people who are signed in can keep reading files during an outage. */
  async readToken(token: string): Promise<SignedInUser | null> {
    try {
      const payload = await this.jwtService.verifyAsync<TokenPayload>(token);
      return { id: payload.sub, email: payload.email };
    } catch {
      return null;
    }
  }
}
