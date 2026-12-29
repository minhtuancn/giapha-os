import "server-only";
import { AssistantError } from "./chat";
import { type ChatTurn, complete, providersFor, recordUse } from "./providers";
import { quotaOf } from "./quota";

/**
 * One text by the first model that works, counted like a question to the assistant.
 * `turns` gets true for an outside service, which must not read the names of
 * living people; it returns null to say that such a service cannot help.
 */
export async function write(familyId: string, userId: string, turns: (hideLiving: boolean) => ChatTurn[] | null): Promise<string> {
  const [providers, quota] = await Promise.all([providersFor(familyId), quotaOf(familyId)]);
  if (!providers.length) throw new AssistantError("not_configured");
  const usable = providers.filter(({ source }) => source === "own" || quota.left > 0);
  if (!usable.length) throw new AssistantError("quota");
  for (const provider of usable) {
    const messages = turns(provider.source === "platform");
    if (!messages) continue;
    try {
      const { turn, tokens } = await complete(provider, messages, []);
      const text = turn.content?.trim();
      if (!text) throw new Error("Model gave no answer");
      await recordUse(userId, familyId, provider, tokens);
      return text;
    } catch (error) {
      console.error(`[ai] ${provider.source} model failed:`, error);
    }
  }
  throw new AssistantError("unavailable");
}
