const shared = {
  preset: "ts-jest",
  testEnvironment: "node",
  transform: { "^.+\\.ts$": ["ts-jest", { tsconfig: "tsconfig.json" }] },
};

module.exports = {
  projects: [
    { ...shared, displayName: "unit", testMatch: ["<rootDir>/src/**/*.spec.ts"] },
    {
      ...shared,
      displayName: "integration",
      testMatch: ["<rootDir>/test/**/*.integration.ts"],
      globalSetup: "<rootDir>/test/globalSetup.ts",
      setupFiles: ["<rootDir>/test/setupEnvironment.ts"],
    },
  ],
};
