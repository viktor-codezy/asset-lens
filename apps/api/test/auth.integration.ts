import type { INestApplication } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import request from "supertest";
import type { App } from "supertest/types";
import { DataSource } from "typeorm";
import { saveUser } from "../src/auth/saveUser";
import { createTestApp } from "./testApp";
import { SESSION_COOKIE, TOKEN_ISSUER } from "../src/auth/auth.constants";

const email = "person@example.test";
const password = "a long test password";
const ID = "00000000-0000-7000-8000-000000000000";
const unsafePart = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

describe("sign-in", () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  const http = () => request(app.getHttpServer());
  const login = (body: object) => http().post("/auth/login").send(body);
  const sessionCookie = (response: request.Response) => String(response.headers["set-cookie"]?.[0]);

  beforeEach(async () => {
    app = await createTestApp();
    dataSource = app.get(DataSource);
    await dataSource.query("TRUNCATE app_user");
    await saveUser(dataSource, email, password);
  });
  afterEach(() => app.close());

  it("signs in, stays signed in and signs out", async () => {
    const agent = request.agent(app.getHttpServer());
    const response = await agent.post("/auth/login").send({ email, password }).expect(200);
    expect(response.body).toEqual({ id: expect.any(String), email });
    await agent.get("/auth/me").expect(200, response.body);
    await agent.get("/imports").expect(200);
    await agent.post("/auth/logout").expect(204);
    await agent.get("/auth/me").expect(401);
  });

  it("hides the token from scripts and other sites", async () => {
    const response = await login({ email, password }).expect(200);
    expect(sessionCookie(response)).toMatch(/HttpOnly/);
    expect(sessionCookie(response)).toMatch(/SameSite=Strict/);
    expect(JSON.stringify(response.body)).not.toContain("eyJ");
  });

  it("uses a secure cookie when told to", async () => {
    process.env.COOKIE_SECURE = "true";
    const response = await login({ email, password });
    delete process.env.COOKIE_SECURE;
    expect(sessionCookie(response)).toMatch(/Secure/);
  });

  it("ignores case and spaces in the email", () => login({ email: "  Person@Example.TEST ", password }).expect(200));

  it("gives the same answer for a wrong password and an unknown email", async () => {
    const wrongPassword = await login({ email, password: "wrong" }).expect(401);
    const unknownEmail = await login({ email: "nobody@example.test", password }).expect(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
    expect(wrongPassword.headers["set-cookie"]).toBeUndefined();
  });

  it.each([
    {},
    { email },
    { email, password: "" },
    { email: "not an email", password },
    { email: { $ne: "" }, password },
    { email, password: ["x"] },
    { email, password: "x".repeat(201) },
    { email, password, role: "admin" },
  ])("rejects %j", (body) => login(body).expect(400));

  it("blocks repeated guesses for one account only", async () => {
    for (let attempt = 0; attempt < 10; attempt++) await login({ email, password: "wrong" }).expect(401);
    await login({ email, password }).expect(429);
    await login({ email: "other@example.test", password }).expect(401);
  });

  it.each([
    ["get", "/imports"],
    ["post", "/imports"],
    ["get", `/imports/${ID}`],
    ["delete", `/imports/${ID}`],
    ["patch", `/imports/${ID}/mapping`],
    ["get", `/imports/${ID}/export?format=csv`],
    ["patch", `/assets/${ID}`],
    ["get", "/auth/me"],
  ] as const)("protects %s %s", async (method, path) => {
    const { body } = await http()[method](path).expect(401);
    expect(body).toMatchObject({ code: "unauthorized", message: "Please sign in." });
  });

  it("keeps health open", () => http().get("/health").expect(200));

  describe("bad tokens", () => {
    const payload = { sub: ID, email };
    const tryToken = (token: string) => http().get("/auth/me").set("Cookie", `${SESSION_COOKIE}=${token}`).expect(401);

    it("rejects nonsense", () => tryToken("nonsense"));
    it("rejects an expired token", async () => {
      await tryToken(await app.get(JwtService).signAsync(payload, { expiresIn: -1 }));
    });
    it("rejects a token signed with another secret", async () => {
      await tryToken(await new JwtService({}).signAsync(payload, { secret: "x".repeat(40), issuer: TOKEN_ISSUER }));
    });
    it("rejects a token from another issuer", async () => {
      await tryToken(await app.get(JwtService).signAsync(payload, { issuer: "someone-else" }));
    });
    it("rejects an unsigned token", () =>
      tryToken(`${unsafePart({ alg: "none", typ: "JWT" })}.${unsafePart({ ...payload, iss: TOKEN_ISSUER })}.`));
    it("rejects a changed token", async () => {
      const [header, , signature] = (await app.get(JwtService).signAsync(payload)).split(".");
      await tryToken(
        `${header}.${unsafePart({ ...payload, email: "boss@example.test", iss: TOKEN_ISSUER })}.${signature}`,
      );
    });
  });

  describe("accounts", () => {
    it("never stores the password itself", async () => {
      const [user] = await dataSource.query("SELECT password_hash FROM app_user");
      expect(user.password_hash).toMatch(/^\$argon2id\$/);
    });

    it("changes the password of an existing account", async () => {
      await saveUser(dataSource, "PERSON@example.test", "another long password");
      await login({ email, password }).expect(401);
      await login({ email, password: "another long password" }).expect(200);
    });

    it.each([
      ["bad email", password],
      [email, "short"],
    ])("refuses %s / %s", async (badEmail, badPassword) => {
      await expect(saveUser(dataSource, badEmail, badPassword)).rejects.toThrow("must");
    });
  });
});
