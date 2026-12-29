/** @jest-environment node */
import { randomUUID } from "crypto";
import { getDb } from "@/lib/db";
import { contribute, decide, decidersOf, getProposals, getPublicAreas, getPublicGraves, getSite, getSitePhotos, linkArea } from "@/lib/sites/server";

jest.mock("server-only", () => ({}), { virtual: true });
const removed = jest.fn();
jest.mock("@/lib/storage", () => ({ getStorage: () => ({ getPublicUrl: (bucket: string, path: string) => `/uploads/${bucket}/${path}`, delete: async (...file: unknown[]) => removed(...file) }) }));

const [admin, stranger, member, platform] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
const [family, other] = [randomUUID(), randomUUID()];
const [dead, alive] = [randomUUID(), randomUUID()];
const area = randomUUID();
const name = `Nghĩa trang thử ${family}`;
const site = { name, address: "", kind: "village", description: "", lat: 20.1, lng: 106.4, boundary: [], drawing: [] };
const who = async (id: string) => (await decidersOf(id))!;
const must = async (query: PromiseLike<{ error?: unknown }>) => {
  const { error } = await query;
  if (error) throw new Error(JSON.stringify(error));
};
let siteId: string;

beforeAll(async () => {
  const db = getDb();
  await must(db.from("profiles").insert([admin, stranger, member, platform].map((id) => ({ id, is_active: true, full_name: id.slice(0, 4), role: id === platform ? "admin" : "member" }))).execute());
  await must(db.from("families").insert([{ id: family, name: "Họ Thử", slug: `ho-${family}`, created_by: admin }, { id: other, name: "Họ Khác", slug: `ho-${other}`, created_by: stranger }]).execute());
  await must(
    db.from("family_members").insert([{ family_id: family, user_id: admin, role: "owner" }, { family_id: family, user_id: member, role: "member" }, { family_id: other, user_id: stranger, role: "owner" }]).execute(),
  );
  await must(
    db.from("persons").insert([
      { id: dead, family_id: family, full_name: "Người Đã Mất", gender: "male", birth_year: 1900, death_year: 1980, is_deceased: true },
      { id: alive, family_id: family, full_name: "Người Còn Sống", gender: "male", birth_year: 1950, is_deceased: false },
    ]).execute(),
  );
  await must(db.from("cemeteries").insert({ id: area, family_id: family, name }).execute());
  await must(
    db.from("grave_records").insert([
      { person_id: dead, family_id: family, cemetery_name: name.toUpperCase(), grave_status: "has_grave", epitaph: "RIENG", gps_lat: 20.1, gps_lng: 106.4 },
      { person_id: alive, family_id: family, cemetery_id: area, cemetery_name: name, grave_status: "has_grave", is_prepared: true },
    ]).execute(),
  );
});

afterAll(async () => {
  const db = getDb();
  await db.from("site_proposals").delete().in("user_id", [admin, stranger, member, platform]).execute();
  if (siteId) await db.from("cemetery_sites").delete().eq("id", siteId).execute();
  for (const table of ["grave_records", "cemeteries", "persons", "family_members"]) await db.from(table).delete().in("family_id", [family, other]).execute();
  await db.from("families").delete().in("id", [family, other]).execute();
  await db.from("notifications").delete().in("user_id", [admin, stranger, member, platform]).execute();
  await db.from("profiles").delete().in("id", [admin, stranger, member, platform]).execute();
});

it("lists a cemetery only after an admin of the sender's family agrees, and links their area", async () => {
  expect(await contribute(await who(member), { kind: "site", siteId: null, values: site, familyId: family, cemeteryId: area })).toMatchObject({ ok: true, applied: false, siteId: null });
  const { waiting } = await getProposals(await who(admin));
  expect(waiting.map(({ values }) => values.name)).toEqual([name]);
  expect((await getProposals(await who(stranger))).waiting).toEqual([]);
  expect(await decide(await who(stranger), waiting[0].id, true, "")).toEqual({ ok: false, error: "forbidden" });
  const done = await decide(await who(admin), waiting[0].id, true, "Cảm ơn");
  if (!done.ok) throw new Error(done.error);
  siteId = done.siteId!;
  expect(await decide(await who(admin), waiting[0].id, true, "")).toEqual({ ok: false, error: "gone" });
  expect(await getSite(siteId)).toMatchObject({ name, lat: 20.1, managerId: admin });
  expect((await getProposals(await who(member))).mine[0]).toMatchObject({ status: "approved", reason: "Cảm ơn" });
});

it("refuses the same cemetery twice, but not one of that name elsewhere", async () => {
  expect(await contribute(await who(stranger), { kind: "site", siteId: null, values: { ...site, name: name.toUpperCase() }, familyId: other })).toEqual({ ok: false, error: "duplicate" });
  expect(await contribute(await who(member), { kind: "site", siteId: null, values: { ...site, lat: 10.1 }, familyId: family })).toMatchObject({ ok: true, applied: false });
});

it("shows every family's graves without the names of the living or private words", async () => {
  const graves = await getPublicGraves(siteId);
  expect(graves).toHaveLength(2);
  expect(graves[0]).toMatchObject({ name: "Người Đã Mất", birthYear: 1900, deathYear: 1980, lat: 20.1, family: { name: "Họ Thử" }, memorial: null });
  expect(graves[1]).toMatchObject({ name: null, birthYear: null });
  expect(JSON.stringify(graves)).not.toMatch(/Còn Sống|RIENG|1950/);
});

it("lets a family that joins decide about graves, but not rename the place", async () => {
  const joined = randomUUID();
  const db = getDb(other);
  await must(getDb().from("cemeteries").insert({ id: joined, family_id: other, name }).execute());
  await linkArea(db, { id: joined, name, family_id: other }, siteId);
  const grave = { name: "Người Ngoài", birthYear: 1920, deathYear: 1999, lat: null, lng: null, note: "" };
  expect(await contribute(await who(stranger), { kind: "grave", siteId, values: grave })).toMatchObject({ ok: true, applied: true });
  expect(await contribute(await who(stranger), { kind: "details", siteId, values: { ...site, name: "Tên khác" } })).toMatchObject({ ok: true, applied: false });
  expect((await getSite(siteId))!.name).toBe(name);
  expect((await getPublicGraves(siteId)).map((one) => one.name)).toContain("Người Ngoài");
  const { waiting } = await getProposals(await who(admin));
  const change = waiting.find(({ kind }) => kind === "details")!;
  expect(change.before!.name).toBe(name);
  expect(await decide(await who(platform), change.id, false, "Sai tên")).toMatchObject({ ok: true });
  expect((await getSite(siteId))!.name).toBe(name);
  expect(await contribute(await who(member), { kind: "grave", siteId, values: { ...grave, deathYear: 1900 } })).toEqual({ ok: false, error: "name" });
});

it("puts a drawing in place once it is approved, beside what others drew meanwhile", async () => {
  const gate = { id: "gate1", kind: "gate" as const, label: "Cổng chính", at: [20.1, 106.4] as [number, number], facing: 180, width: 5, length: 1 };
  const boundary: Array<[number, number]> = [[20.09, 106.39], [20.09, 106.41], [20.11, 106.41], [20.11, 106.39]];
  const nothing = { boundary: null, shapes: [], removed: [] };
  expect(await contribute(await who(member), { kind: "drawing", siteId, values: nothing })).toEqual({ ok: false, error: "nothing" });
  expect(await contribute(await who(stranger), { kind: "drawing", siteId, values: { ...nothing, shapes: [gate] } })).toMatchObject({ ok: true, applied: false });
  expect(await contribute(await who(admin), { kind: "drawing", siteId, values: { ...nothing, boundary, shapes: [{ ...gate, id: "gate2", label: "Cổng sau" }] } })).toMatchObject({ ok: true, applied: true });
  const [entry] = (await getProposals(await who(admin))).waiting.filter(({ kind }) => kind === "drawing");
  expect(entry.drawn).toMatchObject({ boundary, shapes: [{ id: "gate2" }] });
  expect(await decide(await who(stranger), entry.id, true, "")).toEqual({ ok: false, error: "forbidden" });
  expect(await decide(await who(admin), entry.id, true, "")).toMatchObject({ ok: true });
  // What does not fit is refused, not cut off, and does not wait for a decision either.
  const many = Array.from({ length: 399 }, (_, index) => ({ ...gate, id: `many${index}` }));
  expect(await contribute(await who(admin), { kind: "drawing", siteId, values: { ...nothing, shapes: many } })).toEqual({ ok: false, error: "full" });
  expect((await getSite(siteId))!.drawing).toHaveLength(2);
  expect((await getProposals(await who(admin))).waiting.filter(({ kind }) => kind === "drawing")).toEqual([]);
  // Changing the words leaves the drawing alone.
  await contribute(await who(admin), { kind: "details", siteId, values: { ...site, description: "Cạnh sông" } });
  expect(await getSite(siteId)).toMatchObject({ description: "Cạnh sông", boundary, drawing: [{ id: "gate2" }, gate] });
});

it("shows the parts of the families and tombs true to size", async () => {
  const boundary = [[20.1, 106.4], [20.1, 106.401], [20.101, 106.401]];
  await must(getDb().from("cemeteries").update({ boundary }).eq("id", area).execute());
  await must(getDb().from("grave_records").update({ facing: 90, tomb_style: "double" }).eq("person_id", dead).execute());
  expect(await getPublicAreas(siteId)).toEqual([{ id: area, familyId: family, family: "Họ Thử", boundary }]);
  const graves = await getPublicGraves(siteId);
  expect(graves.find(({ name: called }) => called === "Người Đã Mất")!.tomb).toMatchObject({ facing: 90 });
  expect(graves.find(({ name: called }) => called === null)!.tomb).toBeNull();
  // Both have a record in the tomb they share: it is drawn once, and both are named.
  await must(getDb().from("grave_records").update({ facing: 90, partner_person_id: dead }).eq("person_id", alive).execute());
  await must(getDb().from("grave_records").update({ partner_person_id: alive }).eq("person_id", dead).execute());
  const couple = (await getPublicGraves(siteId)).filter(({ family: of }) => of?.id === family);
  expect(couple).toHaveLength(2);
  expect(couple.filter(({ tomb }) => tomb)).toHaveLength(1);
  await contribute(await who(admin), { kind: "grave", siteId, values: { name: "Mộ Đôi", birthYear: null, deathYear: 1960, lat: 20.1, lng: 106.4, note: "", tomb: { double: true, width: 99, length: 3, facing: 45 } } });
  expect((await getPublicGraves(siteId)).find(({ name: called }) => called === "Mộ Đôi")!.tomb).toEqual({ width: 12, length: 3, facing: 45 });
});

it("shows a photo once it is approved, and throws the file of a refused one away", async () => {
  const photo = (file: string, rest = {}) => ({ url: `/uploads/grave-photos/sites/${siteId}/${file}.jpg`, panorama: false, caption: "Cổng", lat: 20.1, lng: 106.4, takenOn: "2026-04-05", graveId: null, ...rest });
  const graves = await getPublicGraves(siteId);
  // Whoever names a tomb that nobody may see learns nothing about it.
  const sent = await contribute(await who(member), { kind: "photo", siteId, values: photo("one", { graveId: randomUUID() }) });
  await contribute(await who(member), { kind: "photo", siteId, values: photo("two") });
  if (!sent.ok) throw new Error(sent.error);
  expect(sent.applied).toBe(false);
  expect(await getSitePhotos(siteId, graves)).toEqual([]);
  const other = (await getProposals(await who(admin))).waiting.find(({ kind, id }) => kind === "photo" && id !== sent.id)!;
  expect(await decide(await who(admin), other.id, false, "Mờ")).toMatchObject({ ok: true });
  expect(removed.mock.calls).toEqual([["grave-photos", [`sites/${siteId}/two.jpg`]]]);
  expect(await decide(await who(admin), sent.id, true, "")).toMatchObject({ ok: true });
  expect(await getSitePhotos(siteId, graves, member)).toEqual([{ id: sent.id, ...photo("one"), mine: true }]);
  expect(await getSitePhotos(siteId, graves)).toMatchObject([{ mine: false, takenOn: "2026-04-05" }]);
  const grave = graves.find(({ name: called }) => called === "Người Đã Mất")!;
  expect(await contribute(await who(admin), { kind: "photo", siteId, values: photo("three", { graveId: grave.id, panorama: true }) })).toMatchObject({ ok: true, applied: true });
  expect((await getSitePhotos(siteId, graves))[0]).toMatchObject({ graveId: grave.id, panorama: true });
  // The second person of a double tomb, not the first.
  const second = { ...grave, id: `${grave.id}-2` };
  await contribute(await who(admin), { kind: "photo", siteId, values: photo("four", { graveId: second.id }) });
  expect((await getSitePhotos(siteId, [...graves, second]))[0].graveId).toBe(second.id);
});

it("gives an account that is switched off no say", async () => {
  await getDb().from("profiles").update({ is_active: false }).eq("id", member).execute();
  expect(await decidersOf(member)).toBeNull();
});

it("lets one of two people decide who press at the same moment", async () => {
  const values = { name: "Người Chờ", birthYear: null, deathYear: 1970, lat: null, lng: null, note: "" };
  const helper = randomUUID();
  await must(getDb().from("profiles").insert({ id: helper, is_active: true, full_name: "helper", role: "member" }).execute());
  await contribute(await who(helper), { kind: "grave", siteId, values });
  const [entry] = (await getProposals(await who(admin))).waiting.filter(({ values: { name: called } }) => called === values.name);
  const results = await Promise.all([decide(await who(admin), entry.id, true, ""), decide(await who(platform), entry.id, false, "")]);
  expect(results.filter(({ ok }) => ok)).toHaveLength(1);
  const { data } = await getDb().from("site_proposals").select("status").eq("id", entry.id).single();
  expect((await getPublicGraves(siteId)).some(({ name: called }) => called === values.name)).toBe(data.status === "approved");
  await getDb().from("profiles").delete().eq("id", helper).execute();
});
