/** @jest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { useVisitors } from "@/hooks/useVisitors";
import { customFetch } from "@/utils/api/fetch";

jest.mock("@/utils/api/fetch", () => ({ customFetch: jest.fn() }));

const answers: Array<() => void> = [];
const sent = () => jest.mocked(customFetch).mock.calls.map(([, init]) => JSON.parse(String(init?.body)).me);
const pose = { current: () => ({ x: 1, z: 2, yaw: 0 }) };
const pass = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));
const answerAll = () => act(async () => answers.splice(0).forEach((answer) => answer()));

beforeEach(() => {
  jest.useFakeTimers();
  localStorage.clear();
  answers.length = 0;
  jest.mocked(customFetch).mockReset().mockImplementation(
    () => new Promise((resolve) => answers.push(() => resolve({ ok: true, json: async () => ({ visitors: [] }) } as Response))),
  );
});
afterEach(() => jest.useRealTimers());

it("asks in one round only, however often the tab comes back", async () => {
  renderHook(() => useVisitors("f", "A", pose, null));
  await pass(0);
  for (let i = 0; i < 5; i++) document.dispatchEvent(new Event("visibilitychange"));
  await answerAll();
  await answerAll();
  jest.mocked(customFetch).mockClear();
  await pass(8000);
  expect(customFetch).toHaveBeenCalledTimes(1);
});

it("hides me after a request that still shows me, not before", async () => {
  const { result } = renderHook(() => useVisitors("f", "A", pose, null));
  await pass(0);
  await answerAll();
  act(() => result.current.show(true));
  await pass(0);
  expect(sent().at(-1)).not.toBeNull();
  const before = sent().length;
  act(() => result.current.show(false));
  await pass(0);
  expect(sent()).toHaveLength(before);
  await answerAll();
  expect(sent().length).toBeGreaterThan(before);
  expect(sent().slice(before).every((me) => me === null)).toBe(true);
});
