import { changesOf, HISTORY_FIELDS } from "@/lib/history/changes";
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

it("has a name for every field", () => {
  for (const field of [...HISTORY_FIELDS, "spouse", "child", "relative"]) expect(messages.history.fields).toHaveProperty(field);
});
