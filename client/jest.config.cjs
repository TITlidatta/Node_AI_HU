module.exports = {
  testEnvironment: 'jsdom',
  setupFiles: ['<rootDir>/src/test/polyfills.js'],
  setupFilesAfterEnv: ['<rootDir>/src/test/setupTests.js'],
  moduleNameMapper: {
    '\\.(css|scss)$': 'identity-obj-proxy',
    // import.meta.env is Vite-only: tests use a static config instead
    '^(\\.{1,2}/)+config/env_1(\\.js)?$': '<rootDir>/src/test/envMock.js',
  },
  // Every source and test file carries its milestone suffix (_1 … _5)
  testMatch: ['<rootDir>/src/**/*_[1-5].test.{js,jsx}'],
  collectCoverageFrom: [
    'src/**/*_[1-5].{js,jsx}',
    '!src/**/*.test.{js,jsx}',
    '!src/config/env_1.js',
  ],
  coverageThreshold: { global: { statements: 75, branches: 75, functions: 75, lines: 75 } },
};
