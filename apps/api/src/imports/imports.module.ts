import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { LearnedMappingEntity } from "../database/entities/learnedMapping.entity";
import { LearnedMappingsService } from "../mappings/learnedMappings.service";
import { ImportsController } from "./imports.controller";
import { ImportsRepository } from "./imports.repository";
import { ImportsService } from "./imports.service";

@Module({
  imports: [TypeOrmModule.forFeature([LearnedMappingEntity])],
  controllers: [ImportsController],
  providers: [ImportsService, ImportsRepository, LearnedMappingsService],
  exports: [ImportsService],
})
export class ImportsModule {}
