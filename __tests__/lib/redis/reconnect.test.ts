/** @jest-environment node */
import { createServer, type Server, type Socket } from "net";
import { getRedis } from "@/lib/redis/client";

/** Answers every command with PONG, which is all this needs of Redis. */
function listen(port: number) {
  const sockets = new Set<Socket>();
  return new Promise<{ port: number; stop: () => Promise<void> }>((resolve) => {
    const server: Server = createServer((socket) => {
      sockets.add(socket);
      socket.on("error", () => undefined);
      socket.on("data", (data) => socket.write("+PONG\r\n".repeat(data.toString().match(/^\*\d+\r$/gm)?.length ?? 1)));
    }).listen(port, "127.0.0.1", () =>
      resolve({
        port: (server.address() as { port: number }).port,
        stop: () => new Promise((done) => {
          server.close(() => done());
          sockets.forEach((socket) => socket.destroy());
        }),
      }),
    );
  });
}

it("finds Redis again after it was away for longer than the first tries", async () => {
  const quiet = jest.spyOn(console, "error").mockImplementation(() => undefined);
  const first = await listen(0);
  process.env.REDIS_URL = `redis://127.0.0.1:${first.port}`;
  expect(await getRedis().ping()).toBe("PONG");
  const ended = new Promise((resolve) => getRedis().once("end", resolve));
  await first.stop();
  await ended;
  await expect(getRedis().ping()).rejects.toThrow();

  const again = await listen(first.port);
  const later = Date.now() + 6_000;
  const clock = jest.spyOn(Date, "now").mockImplementation(() => later);
  expect(await getRedis().ping()).toBe("PONG");
  clock.mockRestore();
  getRedis().disconnect();
  await again.stop();
  quiet.mockRestore();
}, 15_000);
