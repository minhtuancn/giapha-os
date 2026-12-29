/** @jest-environment node */
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";

jest.mock("@/lib/db", () => ({ getDb: jest.fn() }));
jest.mock("@/lib/db/prisma-client", () => ({ prisma: {} }));
import { complete, listModels, type Source } from "@/lib/assistant/providers";

let server: Server;
let baseUrl: string;
let asked: Array<{ path?: string; key?: string; body: string }>;
const read = async (request: IncomingMessage) => {
  let text = "";
  for await (const part of request) text += part;
  return text;
};

beforeEach(async () => {
  asked = [];
  server = createServer(async (request, response) => {
    asked.push({ path: request.url, key: request.headers.authorization, body: await read(request) });
    response.setHeader("Content-Type", "application/json");
    response.end(JSON.stringify(request.url === "/v1/models" ? { data: [{ id: "cx/one" }, { id: "two" }, {}] } : { choices: [{ message: { content: "được" } }], usage: { total_tokens: 3 } }));
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/`;
});
afterEach(() => new Promise((done) => server.close(done)));

const ask = (source: Source) => complete({ source, baseUrl, apiKey: "k", model: "cx/one" }, [{ role: "user", content: "?" }], []);

it.each(["local", "platform"] as const)("reaches the %s model on the private network", async (source) => {
  expect(await ask(source)).toEqual({ turn: { role: "assistant", content: "được" }, tokens: 3 });
  expect(asked).toMatchObject([{ path: "/v1/chat/completions", key: "Bearer k" }]);
  expect(JSON.parse(asked[0].body)).toMatchObject({ model: "cx/one", stream: false });
});

it("does not let a family's own address reach the private network", async () => {
  await expect(ask("own")).rejects.toThrow("Private address refused");
  expect(await listModels({ source: "own", baseUrl, apiKey: "k" })).toEqual([]);
  expect(asked).toEqual([]);
});

it("lists the models of a service, or none when it does not tell", async () => {
  expect(await listModels({ source: "platform", baseUrl, apiKey: "k" })).toEqual(["cx/one", "two"]);
  expect(await listModels({ source: "platform", baseUrl: "http://127.0.0.1:1/v1", apiKey: "k" })).toEqual([]);
});
