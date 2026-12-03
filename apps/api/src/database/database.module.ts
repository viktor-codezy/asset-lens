import { Global, Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { databaseOptions } from "./databaseOptions";
import { DatabaseConnectionService } from "./databaseConnection.service";

@Global()
@Module({
  imports: [TypeOrmModule.forRootAsync({ useFactory: () => ({ ...databaseOptions(), manualInitialization: true }) })],
  providers: [DatabaseConnectionService],
  exports: [DatabaseConnectionService],
})
export class DatabaseModule {}
