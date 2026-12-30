import { customFetch } from "@/utils/api/fetch";

/** Asks the API in the name of one family; a refusal is thrown with the server's words. */
export async function socialRequest<T = void>(familyId: string | null, url: string, method = "GET", body?: unknown): Promise<T> {
  const headers = new Headers();
  if (familyId) headers.set("x-family-id", familyId);
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) headers.set("Content-Type", "application/json");
  const response = await customFetch(url, { method, credentials: "include", headers, body: body === undefined ? undefined : isForm ? body : JSON.stringify(body) });
  if (!response.ok) throw new Error(((await response.json().catch(() => null)) as { error?: string } | null)?.error ?? String(response.status));
  return (response.status === 204 ? undefined : await response.json()) as T;
}
