/** @jest-environment node */
import { countVisitors, GONE_MS, meet, visitInput } from "@/lib/graves/visitors";

function store() {
  const hashes = new Map<string, Map<string, string>>();
  const of = (key: string) => hashes.get(key) ?? hashes.set(key, new Map()).get(key)!;
  return {
    hset: async (key: string, id: string, text: string) => void of(key).set(id, text),
    hdel: async (key: string, ...ids: string[]) => void ids.forEach((id) => of(key).delete(id)),
    hgetall: async (key: string) => Object.fromEntries(of(key)),
    hvals: async (key: string) => [...of(key).values()],
    expire: async () => 1,
  } as never;
}
const user = (id: string) => ({ id, tag: (other: string) => `tag-${other}`, who: async () => ({ name: `Tên ${id}`, gender: "male" }) });
const at = (x: number) => ({ x, z: 1.23456, yaw: 0, lit: null });

it("shows those who want to be seen, in their own cemetery and family only", async () => {
  const redis = store();
  await meet(redis, "f", user("an"), { place: "A", me: at(1) }, 0);
  expect(await meet(redis, "f", user("binh"), { place: "A", me: null }, 1000)).toEqual([{ id: "tag-an", name: "Tên an", gender: "male", x: 1, z: 1.23, yaw: 0, lit: null }]);
  expect(await meet(redis, "f", user("an"), { place: "A", me: at(2) }, 1000)).toMatchObject([{ me: true, x: 2 }]);
  expect(await meet(redis, "f", user("binh"), { place: "B", me: null }, 1000)).toEqual([]);
  expect(await meet(redis, "g", user("binh"), { place: "A", me: null }, 1000)).toEqual([]);
});

it("forgets who hides again or has gone", async () => {
  const redis = store();
  await meet(redis, "f", user("an"), { place: "A", me: at(1) }, 0);
  await meet(redis, "f", user("an"), { place: "A", me: null }, 100);
  expect(await meet(redis, "f", user("binh"), { place: "A", me: null }, 200)).toEqual([]);
  await meet(redis, "f", user("an"), { place: "A", me: at(1) }, 300);
  expect(await meet(redis, "f", user("binh"), { place: "A", me: null }, 301 + GONE_MS)).toEqual([]);
});

it.each([{ place: "A", me: { ...at(1e9) } }, { place: "A", me: { ...at(1), lit: "<b>" } }, { me: null }])("refuses %j", (input) => {
  expect(visitInput.safeParse(input).success).toBe(false);
});

it("counts those to be seen in each cemetery, and nobody who left", async () => {
  const redis = store();
  await meet(redis, "f", user("an"), { place: "A", me: at(1) }, 0);
  await meet(redis, "f", user("binh"), { place: "A", me: at(1) }, GONE_MS);
  await meet(redis, "f", user("chi"), { place: "B", me: null }, GONE_MS);
  await meet(redis, "g", user("dung"), { place: "B", me: at(1) }, GONE_MS);
  expect(await countVisitors(redis, "f", ["A", "B"], GONE_MS)).toEqual({ A: 2 });
  expect(await countVisitors(redis, "f", ["A", "B"], GONE_MS + 1)).toEqual({ A: 1 });
});
