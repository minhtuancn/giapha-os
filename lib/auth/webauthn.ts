/**
 * WebAuthn / Passkey Utilities
 *
 * Uses @simplewebauthn for server-side verification of WebAuthn ceremonies.
 * Registration: create credential → store public key → login with biometric.
 */

import { getSiteUrl } from "@/utils/siteUrl";
import type {
  VerifiedRegistrationResponse,
  VerifiedAuthenticationResponse,
} from "@simplewebauthn/server";

// Dynamic import to avoid bundling issues in edge runtime
let server: typeof import("@simplewebauthn/server") | null = null;

async function getServer() {
  if (!server) {
    server = await import("@simplewebauthn/server");
  }
  return server;
}

const RP_NAME = "Gia Tộc Số";

function getOrigin(): string {
  return new URL(getSiteUrl()).origin;
}

/** The relying party is a host name, not a URL. */
const RP_ID = process.env.WEBAUTHN_RP_ID || new URL(getSiteUrl()).hostname;

/**
 * Generate registration options for the browser to create a new credential.
 */
export async function generateRegistrationOptions(
  userId: string,
  userEmail: string,
  existingCredentialIds: string[],
) {
  const { generateRegistrationOptions: genOpts } = await getServer();
  return genOpts({
    rpName: RP_NAME,
    rpID: RP_ID,
    userName: userEmail,
    userDisplayName: userEmail,
    attestationType: "none",
    excludeCredentials: existingCredentialIds.map((id) => ({
      id,
      type: "public-key" as const,
    })),
    authenticatorSelection: {
      residentKey: "preferred",
      userVerification: "preferred",
    },
  });
}

/**
 * Verify registration response from browser.
 */
export async function verifyRegistrationResponse(
  credential: unknown,
  expectedChallenge: string,
): Promise<VerifiedRegistrationResponse> {
  const { verifyRegistrationResponse: verify } = await getServer();
  return verify({
    response: credential as any,
    expectedChallenge,
    expectedOrigin: getOrigin(),
    expectedRPID: RP_ID,
  });
}

/**
 * Generate authentication options for the browser to authenticate.
 */
export async function generateAuthenticationOptions(
  allowedCredentialIds: string[],
) {
  const { generateAuthenticationOptions: genOpts } = await getServer();
  return genOpts({
    rpID: RP_ID,
    allowCredentials: allowedCredentialIds.map((id) => ({
      id,
      type: "public-key" as const,
    })),
    userVerification: "preferred",
  });
}

/**
 * Verify authentication response from browser.
 */
export async function verifyAuthenticationResponse(
  credential: unknown,
  expectedChallenge: string,
  credentialPublicKey: Uint8Array | Buffer,
  credentialCounter: number,
): Promise<VerifiedAuthenticationResponse> {
  const { verifyAuthenticationResponse: verify } = await getServer();
  return verify({
    response: credential as any,
    expectedChallenge,
    expectedOrigin: getOrigin(),
    expectedRPID: RP_ID,
    credential: {
      id: (credential as any).id,
      publicKey: credentialPublicKey as any,
      counter: credentialCounter,
      transports: (credential as any).response?.transports || [],
    },
  });
}
