import { Logger } from "@nestjs/common";
import { readJwtSecret } from "./authSettings";

describe("readJwtSecret", () => {
  const original = process.env.JWT_SECRET;
  beforeEach(() => jest.spyOn(Logger.prototype, "warn").mockImplementation());
  afterEach(() => {
    if (original === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = original;
    jest.restoreAllMocks();
  });

  it("uses the configured secret", () => {
    process.env.JWT_SECRET = "s".repeat(32);
    expect(readJwtSecret()).toBe("s".repeat(32));
  });

  it("refuses a short secret", () => {
    process.env.JWT_SECRET = "short";
    expect(() => readJwtSecret()).toThrow("at least 32");
  });

  it("makes a new random secret when none is set", () => {
    delete process.env.JWT_SECRET;
    expect(readJwtSecret()).not.toBe(readJwtSecret());
  });
});
