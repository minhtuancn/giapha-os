const tsJest = ["ts-jest", { tsconfig: { module: "commonjs", target: "es2022", esModuleInterop: true, allowJs: true }, diagnostics: false }];

module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  testMatch: ["<rootDir>/tests/**/*.test.ts"],
  // Fastify's plugins load packages that only come as ES modules.
  transform: { "^.+\\.tsx?$": tsJest, "/node_modules/.+\\.js$": tsJest },
  transformIgnorePatterns: ["/node_modules/(?!.*(cookie|@lukeed/ms)/)"],
  moduleNameMapper: {
    "^(\\.{1,2}/.*)\\.js$": "$1",
  },
};
