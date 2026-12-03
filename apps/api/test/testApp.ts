import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { readFileSync } from "node:fs";
import path from "node:path";
import request from "supertest";
import type { App } from "supertest/types";
import type { ImportResponse } from "@asset-lens/contracts";
import { AuthService } from "../src/auth/auth.service";
import { AppModule } from "../src/app.module";
import { configureApp } from "../src/configureApp";
import { SESSION_COOKIE } from "../src/auth/auth.constants";

export async function createTestApp(): Promise<INestApplication<App>> {
  const testingModule = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = testingModule.createNestApplication<INestApplication<App>>({ logger: false });
  configureApp(app);
  return app.init();
}

export async function signedInCookie(app: INestApplication<App>): Promise<string> {
  const token = await app
    .get(AuthService)
    .issueToken({ id: "00000000-0000-7000-8000-000000000001", email: "tester@example.test" });
  return `${SESSION_COOKIE}=${token}`;
}

export const FIXTURES = path.join(__dirname, "../../../fixtures");
export const readFixture = (name: string) => readFileSync(path.join(FIXTURES, name));

export async function upload(
  app: INestApplication<App>,
  fileName: string,
  content: Buffer | string,
): Promise<ImportResponse> {
  const response = await request(app.getHttpServer())
    .post("/imports")
    .set("Cookie", await signedInCookie(app))
    .attach("file", Buffer.from(content), fileName)
    .expect(201);
  return response.body as ImportResponse;
}
