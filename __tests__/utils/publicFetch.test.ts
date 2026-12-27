/**
 * @jest-environment node
 */
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { isPublicAddress, publicFetch } from "@/utils/publicFetch";

describe("publicFetch", () => {
  let server: Server;
  let port: number;
  let hits = 0;

  beforeAll(async () => {
    server = createServer((_request, response) => {
      hits += 1;
      response.end("inside");
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    port = (server.address() as AddressInfo).port;
  });
  afterAll(() => new Promise((resolve) => server.close(resolve)));
  afterEach(() => {
    delete process.env.TRUSTED_PRIVATE_HOSTS;
  });

  test.each(["127.0.0.1", "10.0.0.5", "172.20.0.2", "192.168.1.1", "169.254.169.254", "0.0.0.0", "::1", "::", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "2002:7f00:1::"])(
    "%s is not public",
    (address) => expect(isPublicAddress(address)).toBe(false),
  );
  test.each(["8.8.8.8", "172.32.0.1", "2606:4700::1111", "2001:4860:4860::8888"])("%s is public", (address) =>
    expect(isPublicAddress(address)).toBe(true),
  );

  test("never connects to a server on the private network", async () => {
    for (const host of ["127.0.0.1", "localhost", "2130706433", "[::1]", "[::ffff:127.0.0.1]"]) {
      await expect(publicFetch(`http://${host}:${port}/`)).rejects.toThrow();
    }
    await expect(publicFetch("file:///etc/passwd")).rejects.toThrow("Unsupported address");
    expect(hits).toBe(0);
  });

  test("reaches a private host the server owner trusts", async () => {
    process.env.TRUSTED_PRIVATE_HOSTS = "litellm, localhost";
    expect(await (await publicFetch(`http://localhost:${port}/`)).text()).toBe("inside");
  });
});
