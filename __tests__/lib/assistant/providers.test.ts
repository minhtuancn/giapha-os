/** @jest-environment node */
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";

jest.mock("@/lib/db", () => ({ getDb: jest.fn() }));
jest.mock("@/lib/db/prisma-client", () => ({ prisma: {} }));
jest.mock("@/lib/assistant/platform", () => ({ getModel: jest.fn(), operatorAddresses: jest.fn(async () => []) }));
import { operatorAddresses } from "@/lib/assistant/platform";
import { complete, listModels, type Source, testModel } from "@/lib/assistant/providers";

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

it("lets a family use a private address the super admin entered, and only that service", async () => {
  jest.mocked(operatorAddresses).mockResolvedValue([baseUrl.replace("/v1/", "/other")]);
  expect(await testModel({ source: "own", baseUrl, apiKey: "k", model: "cx/one" })).toMatchObject({ result: "ok", models: ["cx/one", "two"] });
  jest.mocked(operatorAddresses).mockResolvedValue(["http://127.0.0.1:1/v1"]);
  expect((await testModel({ source: "own", baseUrl, apiKey: "k", model: "cx/one" })).result).toBe("private");
  // A name is only found out to be private when it is looked up.
  expect((await testModel({ source: "own", baseUrl: baseUrl.replace("127.0.0.1", "localhost"), apiKey: "k", model: "cx/one" })).result).toBe("private");
  jest.mocked(operatorAddresses).mockResolvedValue([]);
});

it("lists the models of a service, or none when it does not tell", async () => {
  expect(await listModels({ source: "platform", baseUrl, apiKey: "k" })).toEqual(["cx/one", "two"]);
  expect(await listModels({ source: "platform", baseUrl: "http://127.0.0.1:1/v1", apiKey: "k" })).toEqual([]);
});

describe("long answers", () => {
  /** Answers one after another, whatever is asked. */
  const playing = async (answers: Array<{ status?: number; body: object }>) => {
    const other = createServer(async (request, response) => {
      asked.push({ body: await read(request) });
      const { status = 200, body } = answers.shift()!;
      response.statusCode = status;
      response.end(JSON.stringify(body));
    });
    await new Promise<void>((done) => other.listen(0, "127.0.0.1", done));
    return { other, provider: { source: "local" as const, baseUrl: `http://127.0.0.1:${(other.address() as AddressInfo).port}/v1`, apiKey: "k", model: "m" } };
  };
  const said = (content: string, finish_reason: string) => ({ body: { choices: [{ message: { content }, finish_reason }], usage: { total_tokens: 5 } } });

  it("asks for less from a model that cannot write as much", async () => {
    const { other, provider } = await playing([{ status: 400, body: {} }, said("được", "stop")]);
    expect((await complete(provider, [{ role: "user", content: "?" }], [])).turn.content).toBe("được");
    const [first, second] = asked.map(({ body }) => JSON.parse(body).max_tokens);
    expect(second).toBeLessThan(first);
    other.close();
  });

  it("says when an answer broke off", async () => {
    const { other, provider } = await playing([said("một nửa", "length")]);
    expect(await complete(provider, [{ role: "user", content: "?" }], [])).toMatchObject({ cut: true });
    other.close();
  });
});

describe("an answer in pieces", () => {
  const body = (...events: string[]) => new Response(events.map((event) => `data: ${event}\n\n`).join("") + "data: [DONE]\n\n").body!;
  it("passes on the words as they come, and puts the answer and its tool calls back together", async () => {
    const pieces: string[] = [];
    const { readPieces } = jest.requireActual("@/lib/assistant/providers");
    const result = await readPieces(
      body(
        JSON.stringify({ choices: [{ delta: { content: "Ông " } }] }),
        JSON.stringify({ choices: [{ delta: { content: "Tổ" } }] }),
        JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, id: "c1", function: { name: "find_", arguments: '{"na' } }] } }] }),
        JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, function: { name: "person", arguments: 'me":"Tổ"}' } }] }, finish_reason: "tool_calls" }] }),
        JSON.stringify({ choices: [], usage: { total_tokens: 42 } }),
      ),
      (piece: string) => pieces.push(piece),
    );
    expect(pieces).toEqual(["Ông ", "Tổ"]);
    expect(result).toEqual({ turn: { role: "assistant", content: "Ông Tổ", tool_calls: [{ id: "c1", type: "function", function: { name: "find_person", arguments: '{"name":"Tổ"}' } }] }, tokens: 42 });
  });

  it("does not take as an answer one that failed or broke off half way", async () => {
    const { readPieces } = jest.requireActual("@/lib/assistant/providers");
    const piece = JSON.stringify({ choices: [{ delta: { content: "Ông" } }] });
    await expect(readPieces(body(piece, JSON.stringify({ error: { message: "overloaded" } })), () => undefined)).rejects.toThrow("failed while answering");
    await expect(readPieces(new Response(`data: ${piece}\n\n`).body!, () => undefined)).rejects.toThrow("broke off");
  });

  it("knows an answer that was cut", async () => {
    const { readPieces } = jest.requireActual("@/lib/assistant/providers");
    expect(await readPieces(body(JSON.stringify({ choices: [{ delta: { content: "Dài" }, finish_reason: "length" }] })), () => undefined)).toMatchObject({ cut: true });
  });
});

it("asks for pieces when told where they go, and takes a whole answer from a service that sends one", async () => {
  const pieces: string[] = [];
  expect(await complete({ source: "local", baseUrl, apiKey: "k", model: "cx/one" }, [{ role: "user", content: "?" }], [], (piece) => pieces.push(piece))).toEqual({ turn: { role: "assistant", content: "được" }, tokens: 3 });
  expect(JSON.parse(asked[0].body)).toMatchObject({ stream: true, stream_options: { include_usage: true } });
});
