import { Injectable, Logger, OnApplicationBootstrap, ServiceUnavailableException } from "@nestjs/common";
import { DataSource } from "typeorm";
import { RETRY_INTERVAL_MS } from "./database.constants";

/** Lets the API start without Postgres: extraction still works, only saving is unavailable. */
@Injectable()
export class DatabaseConnectionService implements OnApplicationBootstrap {
  private readonly logger = new Logger(DatabaseConnectionService.name);
  private lastAttemptAt = 0;
  private pendingConnection: Promise<boolean> | null = null;

  constructor(private readonly dataSource: DataSource) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.isAvailable();
  }

  async isAvailable(): Promise<boolean> {
    if (!this.dataSource.isInitialized && !(await this.connect())) return false;
    try {
      await this.dataSource.query("SELECT 1");
      return true;
    } catch {
      return false;
    }
  }

  async requireAvailable(): Promise<void> {
    if (!(await this.isAvailable())) throw new ServiceUnavailableException("The database is not available right now.");
  }

  private connect(): Promise<boolean> {
    if (this.pendingConnection) return this.pendingConnection;
    if (Date.now() - this.lastAttemptAt < RETRY_INTERVAL_MS) return Promise.resolve(false);
    this.lastAttemptAt = Date.now();
    this.pendingConnection = this.dataSource
      .initialize()
      .then(() => true)
      .catch((error: unknown) => {
        this.logger.warn(`Database connection failed: ${error instanceof Error ? error.message : "unknown error"}`);
        return false;
      })
      .finally(() => {
        this.pendingConnection = null;
      });
    return this.pendingConnection;
  }
}
