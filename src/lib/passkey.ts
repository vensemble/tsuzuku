import type { Bytes } from "./crypto"
import { t } from "./i18n"

/**
 * Passkeys and security keys through the WebAuthn PRF extension. The device turns `salt` into a 32-byte secret
 * that never leaves it otherwise, and that secret becomes part of the vault's encryption key.
 */
export interface PasskeyRef {
  id: Bytes
  salt: Bytes
}

const random = (n: number): Bytes => crypto.getRandomValues(new Uint8Array(n))
export const canUsePasskey = typeof window !== "undefined" && "PublicKeyCredential" in window

const secretOf = (credential: PublicKeyCredential): Bytes | null => {
  const first = credential.getClientExtensionResults().prf?.results?.first
  return first ? new Uint8Array(first as ArrayBuffer).slice() : null
}

async function ask<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run()
  } catch (e) {
    // The browser reports "cancelled", "timed out" and "no such key" the same way on purpose.
    if (e instanceof DOMException) throw new Error(t(e.name === "NotSupportedError" ? "errPasskeySupport" : "errPasskey"))
    throw e
  }
}

export async function usePasskeySecret({ id, salt }: PasskeyRef): Promise<Bytes> {
  const credential = await ask(() =>
    navigator.credentials.get({
      publicKey: {
        challenge: random(32),
        allowCredentials: [{ type: "public-key", id }],
        userVerification: "required",
        extensions: { prf: { eval: { first: salt } } },
      },
    }),
  )
  const secret = credential && secretOf(credential as PublicKeyCredential)
  if (secret?.length !== 32) throw new Error(t("errPasskeySupport"))
  return secret
}

export async function createPasskey(name: string): Promise<PasskeyRef & { secret: Bytes }> {
  const salt = random(32)
  const credential = (await ask(() =>
    navigator.credentials.create({
      publicKey: {
        challenge: random(32),
        rp: { name: "Tsuzuku" },
        user: { id: random(16), name, displayName: name },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 },
        ],
        authenticatorSelection: { residentKey: "preferred", userVerification: "required" },
        extensions: { prf: { eval: { first: salt } } },
      },
    }),
  )) as PublicKeyCredential | null
  if (!credential?.getClientExtensionResults().prf?.enabled) throw new Error(t("errPasskeySupport"))
  const ref = { id: new Uint8Array(credential.rawId).slice(), salt }
  // Many devices only reveal the secret when signing in, so ask once more. This also proves the key works.
  return { ...ref, secret: secretOf(credential) ?? (await usePasskeySecret(ref)) }
}
