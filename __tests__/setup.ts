/**
 * Jest Setup File
 * Runs before all tests
 */

import '@testing-library/jest-dom'

// Mock environment variables for testing
process.env.AUTH_PROVIDER = 'local';
process.env.DB_PROVIDER = 'prisma';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgresql://test:test@localhost:5432/giapha_test';
process.env.JWT_SECRET = 'test-jwt-secret-key-for-testing-only';
process.env.CRON_SECRET = 'test-cron-secret';

// Suppress console output during tests
global.console = {
  ...console,
  log: jest.fn(),
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn()
};

// Set test timeout
jest.setTimeout(10000);

// Marks files that must not reach the browser; tests load them in Node.
jest.mock("server-only", () => ({}), { virtual: true });

// jsdom does not know how to open a dialog.
if (typeof HTMLDialogElement !== "undefined" && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
}
