import { Module } from "@nestjs/common";
import { ImportsModule } from "../imports/imports.module";
import { AssetsController } from "./assets.controller";
import { AssetsService } from "./assets.service";

@Module({
  imports: [ImportsModule],
  controllers: [AssetsController],
  providers: [AssetsService],
})
export class AssetsModule {}
