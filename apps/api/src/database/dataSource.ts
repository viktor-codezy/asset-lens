import "reflect-metadata";
import { DataSource } from "typeorm";
import { databaseOptions } from "./databaseOptions";

export default new DataSource(databaseOptions());
