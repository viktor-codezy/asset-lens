import { Controller, Get } from "@nestjs/common";
import { Public } from "../auth/jwtAuth.guard";
import { DatabaseConnectionService } from "../database/databaseConnection.service";

@Public()
@Controller("health")
export class HealthController {
  constructor(private readonly databaseConnection: DatabaseConnectionService) {}

  @Get()
  async check(): Promise<{ api: "up"; database: "up" | "down" }> {
    return { api: "up", database: (await this.databaseConnection.isAvailable()) ? "up" : "down" };
  }
}
