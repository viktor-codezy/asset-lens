import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { JwtModule } from "@nestjs/jwt";
import { ThrottlerModule } from "@nestjs/throttler";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AppUserEntity } from "../database/entities/appUser.entity";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { readJwtSecret } from "./authSettings";
import { JwtAuthGuard } from "./jwtAuth.guard";
import { SESSION_SECONDS, TOKEN_ISSUER } from "./auth.constants";

@Module({
  imports: [
    TypeOrmModule.forFeature([AppUserEntity]),
    JwtModule.registerAsync({
      useFactory: () => ({
        secret: readJwtSecret(),
        signOptions: { algorithm: "HS256", expiresIn: SESSION_SECONDS, issuer: TOKEN_ISSUER },
        // Fixing the algorithm stops forged tokens that claim to need no signature.
        verifyOptions: { algorithms: ["HS256"], issuer: TOKEN_ISSUER },
      }),
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 10 }]),
  ],
  controllers: [AuthController],
  providers: [AuthService, { provide: APP_GUARD, useClass: JwtAuthGuard }],
  exports: [AuthService],
})
export class AuthModule {}
