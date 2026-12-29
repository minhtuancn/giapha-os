import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import { BlockList, isIP } from "node:net";
import { Agent } from "undici";

// Addresses typed in by users (an AI provider, a webhook) must not reach the
// services next to the app, such as Redis, MinIO or a cloud metadata server.

const blocked = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 3],
] as const) {
  blocked.addSubnet(network, prefix, "ipv4");
}

export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return !blocked.check(address, "ipv4");
  // Global IPv6 unicast is 2000::/3; 2002::/16 and 2001:0::/32 wrap an IPv4 address.
  return family === 6 && /^[23]/.test(address) && /^[^:]{4}:/.test(address) && !/^(2002:|2001:(0{1,4})?:)/.test(address);
}

/** Hosts the person who runs the server trusts, such as their own LiteLLM. */
function isTrustedHost(hostname: string): boolean {
  return (process.env.TRUSTED_PRIVATE_HOSTS ?? "").split(",").some((host) => host.trim().toLowerCase() === hostname);
}

// The check sits in the lookup of the connection itself, so a name cannot
// answer with one address for the check and another for the request.
const publicOnly = new Agent({
  connect: {
    lookup(hostname, options, callback) {
      dnsLookup(hostname, { ...options, all: true }, (error, found) => {
        const addresses = found as LookupAddress[] | undefined;
        if (error || !addresses?.length) return callback(error ?? new Error("Host not found"), "", 4);
        if (!addresses.every(({ address }) => isPublicAddress(address))) {
          return callback(new Error(REFUSED), "", 4);
        }
        if (options.all) return (callback as unknown as (e: null, a: LookupAddress[]) => void)(null, addresses);
        callback(null, addresses[0].address, addresses[0].family);
      });
    },
  },
});

const REFUSED = "Private address refused";
/** Whether a request failed because its address is on a private network. */
export function wasRefused(error: unknown): boolean {
  const { message, cause } = (error ?? {}) as { message?: unknown; cause?: unknown };
  return message === REFUSED || (cause != null && wasRefused(cause));
}

/**
 * `fetch` for an address a user typed in: public hosts only, no redirects.
 * `known`: addresses the person who runs the server entered; the same service
 * (protocol, host and port) may then be private.
 */
export async function publicFetch(address: string, init: RequestInit = {}, known: string[] = []): Promise<Response> {
  const url = new URL(address);
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Unsupported address");
  const hostname = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  const request = { ...init, redirect: "error" as const };
  if (isTrustedHost(hostname) || known.some((entry) => URL.canParse(entry) && new URL(entry).origin === url.origin)) return fetch(url, request);
  // An address in digits needs no lookup, so it is checked here.
  if (isIP(hostname) && !isPublicAddress(hostname)) throw new Error(REFUSED);
  return fetch(url, { ...request, dispatcher: publicOnly } as RequestInit);
}
