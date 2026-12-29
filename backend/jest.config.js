// Unit tests: pure logic (policy matrix, password hashing, health, CSV escaping, dates).
module.exports = {
  rootDir: '.',
  testMatch: ['<rootDir>/src/**/*.spec.ts'],
  moduleFileExtensions: ['ts', 'js', 'json'],
  transform: { '^.+\\.ts$': ['ts-jest', { diagnostics: { ignoreCodes: [151001] } }] },
  setupFiles: ['<rootDir>/test/setup/unit-env.ts'],
  testEnvironment: 'node',
};
