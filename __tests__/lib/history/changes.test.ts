import { changesOf, detailChangesOf, HISTORY_FIELDS } from "@/lib/history/changes";
import messages from "@/messages/vi.json";

const before = { full_name: "An", birth_year: 1950, birth_month: null, birth_day: null, is_deceased: false, note: null, email: "a@b.c", achievements: [] };

it("keeps only what differs, though the form sends everything", () => {
  expect(changesOf(before, { ...before, note: "", achievements: null })).toEqual([]);
  expect(changesOf(before, { ...before, full_name: "Ân", birth_month: 3, is_deceased: true })).toEqual([
    { field: "birth", before: "?/?/1950", after: "?/3/1950" },
    { field: "full_name", before: "An", after: "Ân" },
    { field: "is_deceased", before: null, after: "true" },
  ]);
});

it("does not copy private details into the history", () => {
  expect(changesOf(before, { ...before, email: "new@b.c" })).toEqual([{ field: "email", before: null, after: null }]);
});

it("notices a change late in a long text, and keeps its beginning", () => {
  const long = "a".repeat(300);
  const [change] = changesOf({ note: long }, { note: `${long}b` });
  expect(change.field).toBe("note");
  expect(change.after).toHaveLength(200);
});

it("names private details that changed, without their values", () => {
  expect(detailChangesOf({}, { phone_number: "0900000000", occupation: null })).toEqual([{ field: "phone_number", before: null, after: null }]);
  expect(detailChangesOf({ phone_number: "1" }, { phone_number: "1" })).toEqual([]);
});

it("has a name for every field", () => {
  for (const field of [...HISTORY_FIELDS, "spouse", "child", "relative"]) expect(messages.history.fields).toHaveProperty(field);
});
