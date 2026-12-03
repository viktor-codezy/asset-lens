import type { TargetField } from "@asset-lens/contracts";
import { normalizeHeader, type LearnedMappings } from "@asset-lens/extraction-engine";
import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import type { EntityManager, Repository } from "typeorm";
import { LearnedMappingEntity } from "../database/entities/learnedMapping.entity";

@Injectable()
export class LearnedMappingsService {
  constructor(@InjectRepository(LearnedMappingEntity) private readonly repository: Repository<LearnedMappingEntity>) {}

  async findAll(): Promise<LearnedMappings> {
    const mappings = await this.repository.find();
    return new Map(mappings.map((mapping) => [mapping.normalizedHeader, mapping.targetField]));
  }

  async remember(manager: EntityManager, headerText: string, targetField: TargetField): Promise<void> {
    const normalizedHeader = normalizeHeader(headerText);
    if (normalizedHeader === "") return;
    // One atomic statement, so two people saving the same header cannot clash.
    await manager.query(
      `INSERT INTO learned_mapping (normalized_header, target_field) VALUES ($1, $2)
       ON CONFLICT ON CONSTRAINT uq_learned_mapping_header
       DO UPDATE SET target_field = EXCLUDED.target_field, usage_count = learned_mapping.usage_count + 1, updated_at = now()`,
      [normalizedHeader, targetField],
    );
  }
}
