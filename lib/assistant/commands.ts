import type { Command } from "./slash";
import { relationOf, runTool, type ToolContext } from "./tools";

/** A translator of `assistant.command`. */
type Words = (key: string, params?: Record<string, string | number>) => string;
type Card = { name: string; born?: string; died?: string; died_lunar?: string; living?: boolean; generation?: number; parents?: string[]; spouses?: string[]; children?: string[] };

/**
 * Commands that read are answered from the genealogy itself: at once, without a
 * model and without counting as a question. The answer in words, or null when a
 * model has to understand it.
 */
export async function runCommand(t: Words, context: ToolContext, { command, rest }: { command: Command; rest: string }): Promise<string | null> {
  const read = async (name: string, input: object) => JSON.parse(await runTool(context, name, JSON.stringify(input))) as Record<string, any>;
  const line = (card: Card) =>
    [
      `• ${card.name}`,
      card.generation && t("generation", { count: card.generation }),
      card.born && t("born", { date: card.born }),
      card.died && t("died", { date: card.died }),
      card.died_lunar && t("lunar", { date: card.died_lunar }),
      card.parents?.length && t("parents", { names: card.parents.join(", ") }),
      card.spouses?.length && t("spouses", { names: card.spouses.join(", ") }),
      card.children?.length && t("children", { names: card.children.join(", ") }),
    ]
      .filter(Boolean)
      .join(" · ");

  if (command === "find") {
    if (!rest) return t("needName");
    const { count, people } = (await read("find_person", { name: rest })) as { count: number; people: Card[] };
    return count ? [t("found", { count }), ...people.map(line)].join("\n") : t("nobody", { name: rest });
  }
  if (command === "related") {
    const names = rest.split(/\s*(?:,|;|->|→)\s*/).filter(Boolean);
    // One name: what the reader calls them.
    const [from, to] = names.length > 1 ? names : ["tôi", names[0]];
    if (!to) return t("needNames");
    const found = await relationOf(context, from, to);
    if ("problem" in found) return [t(`relation.${found.problem}`, { name: found.name, count: found.people?.length ?? 0 }), ...(found.people ?? []).map(line)].join("\n");
    return [t("relation.calls", { name: found.a, other: found.b, word: found.aCallsB }), t("relation.calls", { name: found.b, other: found.a, word: found.bCallsA })].join("\n");
  }
  if (command === "days") {
    const days = Number(/\d+/.exec(rest)?.[0] ?? 30);
    const found = (await read("upcoming_days", { days: Math.min(366, Math.max(1, days)) })) as unknown as Array<{ name: string; what: string; on: string; date: string; in_days: number }>;
    if (!Array.isArray(found) || !found.length) return t("noDays", { days });
    return [t("days", { days }), ...found.map((day) => `• ${day.on}: ${t(day.what === "giỗ" ? "memorial" : day.what === "sinh nhật" ? "birthday" : "occasion", { name: day.name })} (${t("inDays", { count: day.in_days })})`)].join("\n");
  }
  if (command === "missing") {
    const found = (await read("missing_information", {})) as Record<string, { count: number; names: string[] } & number>;
    const gaps = (["not_linked_to_anyone", "without_parents", "without_birth_year", "deceased_without_anniversary"] as const).filter((key) => found[key]?.count);
    const graves = Number(found.graves_without_position);
    if (!gaps.length && !graves) return t("nothingMissing");
    return [...gaps.map((key) => `• ${t(`gap.${key}`, { count: found[key].count })} ${found[key].names.slice(0, 5).join(", ")}${found[key].count > 5 ? "…" : ""}`), ...(graves ? [`• ${t("gap.graves", { count: graves })}`] : [])].join("\n");
  }
  if (command === "grave") {
    if (!rest) return t("needName");
    const { error, graves } = (await read("find_grave", { name: rest })) as { error?: string; graves?: Array<{ name: string; cemetery?: string; address?: string; map?: string }> };
    if (error || !graves?.length) return t("noGrave", { name: rest });
    return graves.map((grave) => [`• ${grave.name}`, grave.cemetery, grave.address, grave.map].filter(Boolean).join(" · ")).join("\n");
  }
  if (command === "numbers") {
    const { members, living, deceased, men, women, generations } = (await read("family_numbers", {})) as { members: number; living: number; deceased: number; men: number; women: number; generations: Record<string, number> };
    return [t("numbers", { members, living, deceased, men, women }), ...Object.entries(generations).map(([generation, count]) => `• ${t("generation", { count: Number(generation) })}: ${count}`)].join("\n");
  }
  const listed = (found: { count: number; names: string[]; more?: number }) => [...found.names.map((name) => `• ${name}`), ...(found.more ? [t("more", { count: found.more })] : [])];
  if (command === "children") {
    if (!rest) return t("needName");
    const found = (await read("list_people", { children_of: rest })) as { error?: string; count: number; names: string[]; more?: number };
    if (found.error) return found.error;
    return found.count ? [t("childrenOf", { name: rest, count: found.count }), ...listed(found)].join("\n") : t("noChildren", { name: rest });
  }
  if (command === "generation") {
    const generation = Number(/\d+/.exec(rest)?.[0] ?? 0);
    if (!generation) return t("needGeneration");
    const found = (await read("list_people", { generation })) as { error?: string; count: number; names: string[]; more?: number };
    if (found.error) return found.error;
    return found.count ? [t("inGeneration", { generation, count: found.count }), ...listed(found)].join("\n") : t("noGeneration", { generation });
  }
  if (command === "branches") {
    const { branches, without_branch } = (await read("list_branches", {})) as { branches: Array<{ name: string; members: number }>; without_branch: number };
    if (!branches.length) return t("noBranches");
    return [t("branchList"), ...branches.map(({ name, members }) => `• ${t("branchLine", { name, count: members })}`), ...(without_branch ? [t("withoutBranch", { count: without_branch })] : [])].join("\n");
  }
  if (command === "remember") {
    if (!rest) return t("needWords");
    return t((await read("remember", { content: rest })).ok ? "remembered" : "notRemembered");
  }
  return rest ? null : t("needWords");
}

/** For the model, in the place of the slash. */
export const REQUESTS: Partial<Record<Command, string>> = {
  add: "Thêm người này vào gia phả:",
  update: "Sửa hồ sơ trong gia phả:",
  many: "Sửa cho nhiều người trong gia phả:",
  link: "Nối những người này trong gia phả:",
  event: "Tạo sự kiện của dòng họ:",
};
