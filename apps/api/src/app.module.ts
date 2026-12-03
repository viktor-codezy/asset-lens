import { Module } from "@nestjs/common";
import { AssetsModule } from "./assets/assets.module";
import { AuthModule } from "./auth/auth.module";
import { DatabaseModule } from "./database/database.module";
import { HealthController } from "./health/health.controller";
import { ImportsModule } from "./imports/imports.module";

@Module({
  imports: [DatabaseModule, AuthModule, ImportsModule, AssetsModule],
  controllers: [HealthController],
})
export class AppModule {}
