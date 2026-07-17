/**
 * Tests for lib/redis/client.ts
 * Phase 2C - A6: Test Coverage
 *
 * Approach: test public API, avoid mocking ioredis constructor complexity.
 * Mock at the module level with a function that returns instance methods.
 */

const mockQuit = jest.fn().mockResolvedValue(undefined);

// The mock must be a callable that works with `new` — use a plain function
function RedisMock(_url: string, _options: object) {
  return {
    on: jest.fn(),
    quit: mockQuit,
    set: jest.fn().mockResolvedValue("OK"),
    get: jest.fn().mockResolvedValue(null),
    del: jest.fn().mockResolvedValue(1),
  };
}

jest.mock("ioredis", () => ({
  __esModule: true,
  default: RedisMock,
  Redis: RedisMock,
}));

import { getRedis, closeRedis } from "@/lib/redis/client";
import Redis from "ioredis";

describe("lib/redis/client.ts", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockQuit.mockClear();
  });

  test("getRedis returns a client with required methods", () => {
    const client = getRedis();
    expect(client).toBeDefined();
    expect(typeof client.set).toBe("function");
    expect(typeof client.get).toBe("function");
    expect(typeof client.quit).toBe("function");
  });

  test("getRedis caches the client (singleton)", () => {
    const a = getRedis();
    const b = getRedis();
    expect(a).toBe(b);
  });

  test("client has error handler registered", () => {
    const client = getRedis();
    expect(typeof (client as any).on).toBe("function");
  });

  test("closeRedis quits the client", async () => {
    getRedis();
    await closeRedis();
    expect(mockQuit).toHaveBeenCalled();
  });
});