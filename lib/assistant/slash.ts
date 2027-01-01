import { toPlain } from "@/utils/plain";

/**
 * What can be asked for with a slash, in Vietnamese without accents and in
 * English. Read by the panel and by the server, so nothing else is in here.
 */
export const COMMANDS = {
  find: ["tim", "find"],
  related: ["xungho", "related"],
  days: ["gio", "days"],
  missing: ["thieu", "missing"],
  grave: ["mo", "grave"],
  numbers: ["so", "numbers"],
  children: ["con", "children"],
  generation: ["doi", "generation"],
  branches: ["chi", "branches"],
  add: ["them", "add"],
  update: ["sua", "update"],
  many: ["hangloat", "many"],
  link: ["noi", "link"],
  event: ["sukien", "event"],
  remember: ["nho", "remember"],
} as const satisfies Record<string, readonly [string, string]>;
export type Command = keyof typeof COMMANDS;
export const COMMAND_NAMES = Object.keys(COMMANDS) as Command[];
/** Who may not edit can only have a correction sent on. */
export const FOR_EDITORS: readonly Command[] = ["add", "many", "link", "event"];

export function readCommand(message: string): { command: Command; rest: string } | null {
  const found = /^\/([\p{L}\p{M}\d]+)(?:\s+([\s\S]*))?$/u.exec(message.trim());
  const word = found && toPlain(found[1]);
  const command = word && COMMAND_NAMES.find((name) => (COMMANDS[name] as readonly string[]).includes(word));
  return command ? { command, rest: (found[2] ?? "").trim() } : null;
}
