import { readdirSync } from "node:fs";
import path from "node:path";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types";
import { DataSource } from "typeorm";
import type { ApiErrorResponse, ImportResponse } from "@asset-lens/contracts";
import { createTestApp, FIXTURES, readFixture, signedInCookie, upload } from "./testApp";

const UNKNOWN_ID = "00000000-0000-7000-8000-000000000000";
const widgetCsv = "Model,Serial,Widget\nLatitude 5420,7HKQ2M3,Zed\nXPS 15,3XQ9PK3,Why\n";

describe("imports API with a real database", () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let cookie: string;
  const http = () => request.agent(app.getHttpServer()).set("Cookie", cookie);

  beforeAll(async () => {
    app = await createTestApp();
    dataSource = app.get(DataSource);
    cookie = await signedInCookie(app);
  });
  beforeEach(() => dataSource.query("TRUNCATE asset_import, learned_mapping CASCADE"));
  afterAll(() => app.close());

  it("saves an upload and reads back exactly the same result", async () => {
    const created = await upload(app, "sample.xlsx", readFixture("sample_assets_1_recreated.xlsx"));
    expect(created.sheets.map((sheet) => sheet.assets.length)).toEqual([15, 4]);
    expect(created.sheets[0]?.assets[7]).toMatchObject({
      ramGb: 256,
      storage: [{ driveQuantity: 4, capacityGb: 1920, driveType: "ssd", raidLevel: "RAID 5" }],
    });
    const { body } = await http().get(`/imports/${created.id}`).expect(200);
    expect(body).toEqual(created);
  });

  it.each(readdirSync(path.join(FIXTURES, "unseen")))("saves and reads back unseen/%s", async (fileName) => {
    const created = await upload(app, fileName, readFixture(`unseen/${fileName}`));
    const { body } = await http().get(`/imports/${created.id}`).expect(200);
    expect(body).toEqual(created);
  });

  it("keeps accents in file names", async () => {
    expect((await upload(app, "thiết bị.csv", widgetCsv)).fileName).toBe("thiết bị.csv");
  });

  it("lists imports, newest first, including failed ones", async () => {
    await upload(app, "good.csv", widgetCsv);
    await http().post("/imports").attach("file", Buffer.from("broken"), "bad.xlsx").expect(422);
    const { body } = await http().get("/imports").expect(200);
    expect(body).toMatchObject([
      { fileName: "bad.xlsx", status: "failed", assetCount: 0 },
      { fileName: "good.csv", status: "completed", assetCount: 2 },
    ]);
  });

  it.each([
    ["old.xls", "x", 422, "unsupported_type"],
    ["empty.csv", "", 422, "empty_file"],
    ["bad.xlsx", "broken", 422, "unreadable_file"],
  ])("explains why %s failed", async (fileName, content, statusCode, code) => {
    const { body } = await http().post("/imports").attach("file", Buffer.from(content), fileName).expect(statusCode);
    expect(body as ApiErrorResponse).toMatchObject({ statusCode, code, message: expect.any(String) });
  });

  it("rejects a file over 10 MB", async () => {
    const { body } = await http()
      .post("/imports")
      .attach("file", Buffer.alloc(10 * 1024 * 1024 + 1, "a"), "big.csv")
      .expect(413);
    expect((body as ApiErrorResponse).code).toBe("too_large");
  });

  it("rejects a request without a file", () => http().post("/imports").expect(400));

  it("saves 5,000 rows", async () => {
    const rows = Array.from(
      { length: 5000 },
      (_, index) => `Dell Latitude 5420 / i7 / 16GB / 512GB SSD,SN${100000 + index}`,
    );
    const created = await upload(app, "large.csv", ["Description,Serial", ...rows].join("\n"));
    expect(created.sheets[0]?.assets).toHaveLength(5000);
    expect(created.sheets[0]?.assets[4999]).toMatchObject({
      serialNumber: "SN104999",
      ramGb: 16,
      storage: [{ capacityGb: 512 }],
    });
  }, 30_000);

  describe("fixing the mapping", () => {
    const fix = (created: ImportResponse, body: object) =>
      http()
        .patch(`/imports/${created.id}/mapping`)
        .send({
          sheetId: created.sheets[0]?.id,
          remember: false,
          columns: [{ columnIndex: 2, targetField: "cpu" }],
          ...body,
        });

    it("extracts the sheet again", async () => {
      const created = await upload(app, "a.csv", widgetCsv);
      const { body } = await fix(created, {}).expect(200);
      expect((body as ImportResponse).sheets[0]?.assets.map((asset) => asset.cpu)).toEqual(["Zed", "Why"]);
    });

    it("remembers the choice for the next file", async () => {
      await fix(await upload(app, "a.csv", widgetCsv), { remember: true }).expect(200);
      const next = await upload(app, "b.csv", "Widget,Serial,Model\nZed,ABC12345,XPS 15\n");
      expect(next.sheets[0]?.columnMappings[0]).toMatchObject({ targetField: "cpu", source: "learned" });
    });

    it("does not remember unless asked", async () => {
      await fix(await upload(app, "a.csv", widgetCsv), {}).expect(200);
      const next = await upload(app, "b.csv", widgetCsv);
      expect(next.sheets[0]?.columnMappings[2]?.source).toBe("heuristic");
    });

    it("counts repeated choices once per header", async () => {
      for (const name of ["a.csv", "b.csv"]) {
        const created = await upload(app, name, widgetCsv);
        await fix(created, {
          remember: true,
          columns: [{ columnIndex: 2, targetField: name === "a.csv" ? "cpu" : "notes" }],
        }).expect(200);
      }
      expect(
        await dataSource.query("SELECT normalized_header, target_field, usage_count FROM learned_mapping"),
      ).toEqual([{ normalized_header: "widget", target_field: "notes", usage_count: 2 }]);
    });

    it.each([
      ["an unknown field", { columns: [{ columnIndex: 2, targetField: "colour" }] }],
      ["a negative column", { columns: [{ columnIndex: -1, targetField: "cpu" }] }],
      ["a column that does not exist", { columns: [{ columnIndex: 99, targetField: "cpu" }] }],
      [
        "the same column twice",
        {
          columns: [
            { columnIndex: 2, targetField: "cpu" },
            { columnIndex: 2, targetField: "ram" },
          ],
        },
      ],
      ["no columns", { columns: [] }],
      ["an unexpected property", { hacked: true }],
    ])("rejects %s", async (_, body) => {
      await fix(await upload(app, "a.csv", widgetCsv), body).expect(400);
    });

    it("does not touch a sheet of another import", async () => {
      const first = await upload(app, "a.csv", widgetCsv);
      const second = await upload(app, "b.csv", widgetCsv);
      await fix(first, { sheetId: second.sheets[0]?.id }).expect(404);
    });
  });

  describe("editing an asset", () => {
    it("saves values and marks them as edited", async () => {
      const created = await upload(app, "a.csv", widgetCsv);
      const assetId = created.sheets[0]?.assets[0]?.id;
      const { body } = await http()
        .patch(`/assets/${assetId}`)
        .send({ ramGb: 32, storageText: "2x 1TB SSD", cpu: " ", assetType: "server" })
        .expect(200);
      const asset = (body as ImportResponse).sheets[0]?.assets[0];
      expect(asset).toMatchObject({
        ramGb: 32,
        cpu: null,
        assetType: "server",
        isComputer: true,
        storage: [{ driveQuantity: 2, capacityGb: 1000, driveType: "ssd" }],
      });
      expect(asset?.evidence).toContainEqual(
        expect.objectContaining({ fieldName: "ram", confidence: 1, reason: "Edited by you" }),
      );
    });

    it("updates duplicate warnings on other assets", async () => {
      const created = await upload(app, "a.csv", widgetCsv);
      const { body } = await http()
        .patch(`/assets/${created.sheets[0]?.assets[0]?.id}`)
        .send({ serialNumber: "3XQ9PK3" })
        .expect(200);
      const codes = (body as ImportResponse).sheets[0]?.assets.map((asset) =>
        asset.warnings.some((warning) => warning.code === "duplicate_serial"),
      );
      expect(codes).toEqual([true, true]);
    });

    it.each([
      { ramGb: -1 },
      { ramGb: "16" },
      { assetType: "spaceship" },
      { assetType: null },
      { storageText: "lots" },
      { unknownField: 1 },
    ])("rejects %j", async (body) => {
      const created = await upload(app, "a.csv", widgetCsv);
      await http().patch(`/assets/${created.sheets[0]?.assets[0]?.id}`).send(body).expect(400);
    });

    it("returns 404 for an unknown asset", () => http().patch(`/assets/${UNKNOWN_ID}`).send({ ramGb: 8 }).expect(404));
  });

  describe("export", () => {
    it("returns CSV that cannot run formulas", async () => {
      const created = await upload(app, "a.csv", 'Model,Serial,Notes\nLatitude 5420,7HKQ2M3,"=HYPERLINK(""x"")"\n');
      const response = await http()
        .get(`/imports/${created.id}/export?format=csv`)
        .expect(200)
        .expect("content-type", /text\/csv/);
      expect(response.text).toContain(`"'=HYPERLINK(""x"")"`);
    });

    it("returns JSON", async () => {
      const created = await upload(app, "a.csv", widgetCsv);
      const { body } = await http().get(`/imports/${created.id}/export?format=json`).expect(200);
      expect(body).toEqual(created);
    });

    it("rejects other formats", async () => {
      const created = await upload(app, "a.csv", widgetCsv);
      await http().get(`/imports/${created.id}/export?format=pdf`).expect(400);
    });
  });

  it("deletes an import with everything under it", async () => {
    const created = await upload(app, "a.csv", widgetCsv);
    await http().delete(`/imports/${created.id}`).expect(204);
    expect(
      await dataSource.query(
        "SELECT (SELECT count(*) FROM asset)::int AS assets, (SELECT count(*) FROM asset_field_evidence)::int AS evidence",
      ),
    ).toEqual([{ assets: 0, evidence: 0 }]);
    await http().delete(`/imports/${created.id}`).expect(404);
  });

  it("returns 404 and 400 for wrong ids", async () => {
    await http().get(`/imports/${UNKNOWN_ID}`).expect(404);
    await http().get("/imports/not-an-id").expect(400);
  });

  it("reports health", () => http().get("/health").expect(200, { api: "up", database: "up" }));
});

describe("imports API without a database", () => {
  let app: INestApplication<App>;
  const originalUrl = process.env.DATABASE_URL;

  beforeAll(async () => {
    process.env.DATABASE_URL = "postgres://nobody:nothing@localhost:1/none";
    app = await createTestApp();
  });
  afterAll(async () => {
    process.env.DATABASE_URL = originalUrl;
    await app.close();
  });

  it("still extracts, without saving", async () => {
    const result = await upload(app, "a.csv", widgetCsv);
    expect(result.id).toBeNull();
    expect(result.sheets[0]?.assets).toHaveLength(2);
  });

  it("says clearly that history is unavailable", async () => {
    await request(app.getHttpServer())
      .get("/imports")
      .set("Cookie", await signedInCookie(app))
      .expect(503);
  });

  it("says clearly that nobody can sign in", () =>
    request(app.getHttpServer())
      .post("/auth/login")
      .send({ email: "a@example.test", password: "anything" })
      .expect(503));

  it("reports health", () => request(app.getHttpServer()).get("/health").expect(200, { api: "up", database: "down" }));
});
