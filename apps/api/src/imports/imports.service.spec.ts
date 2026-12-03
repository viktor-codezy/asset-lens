import { ImportsService } from "./imports.service";

const csv = Buffer.from("Model,Serial\nLatitude 5420,7HKQ2M3\n");

function createService(options: { databaseAvailable: boolean; saveFails?: boolean }) {
  const repository = {
    saveCompleted: jest.fn(() =>
      options.saveFails ? Promise.reject(new Error("disk full")) : Promise.resolve("import-id"),
    ),
    saveFailed: jest.fn().mockResolvedValue(undefined),
    findImport: jest.fn().mockResolvedValue({ id: "import-id", fileName: "a.csv", createdAt: new Date(0) }),
    loadTables: jest.fn().mockResolvedValue([]),
  };
  const learnedMappings = { findAll: jest.fn().mockResolvedValue(new Map()) };
  const connection = {
    isAvailable: jest.fn().mockResolvedValue(options.databaseAvailable),
    requireAvailable: jest.fn().mockResolvedValue(undefined),
  };
  const service = new ImportsService(repository as never, learnedMappings as never, connection as never);
  Object.assign(service, { logger: { error: jest.fn() } });
  return { service, repository };
}

describe("ImportsService", () => {
  it("saves when the database is available", async () => {
    const { service } = createService({ databaseAvailable: true });
    expect((await service.importFile("a.csv", csv)).id).toBe("import-id");
  });

  it("returns results without saving when the database is down", async () => {
    const { service, repository } = createService({ databaseAvailable: false });
    const result = await service.importFile("a.csv", csv);
    expect(result.id).toBeNull();
    expect(result.sheets[0]?.assets).toHaveLength(1);
    expect(repository.saveCompleted).not.toHaveBeenCalled();
  });

  it("still returns results when saving fails", async () => {
    const { service } = createService({ databaseAvailable: true, saveFails: true });
    expect((await service.importFile("a.csv", csv)).id).toBeNull();
  });

  it("records files that cannot be read", async () => {
    const { service, repository } = createService({ databaseAvailable: true });
    await expect(service.importFile("a.xlsx", Buffer.from("broken"))).rejects.toMatchObject({
      code: "unreadable_file",
    });
    expect(repository.saveFailed).toHaveBeenCalled();
  });
});
