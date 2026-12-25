import { argon2id } from "hash-wasm"

export interface Kdf {
  memoryKiB: number
  iterations: number
  parallelism: number
  salt: Uint8Array<ArrayBuffer>
}

/** Two uses of the same Argon2id result. Neither key can be read back by page code. */
export interface MasterKeys {
  /** Encrypts the vault directly when the password is the only secret. */
  direct: CryptoKey
  /** Gets mixed with a second secret when the vault also needs a passkey. */
  base: CryptoKey
}

export async function derive(password: string, kdf: Kdf): Promise<MasterKeys> {
  const raw = await argon2id({
    password: new TextEncoder().encode(password.normalize("NFKC")),
    salt: kdf.salt,
    memorySize: kdf.memoryKiB,
    iterations: kdf.iterations,
    parallelism: kdf.parallelism,
    hashLength: 32,
    outputType: "binary",
  })
  const bytes = new Uint8Array(raw)
  const direct = await crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"])
  const base = await crypto.subtle.importKey("raw", bytes, "HKDF", false, ["deriveKey"])
  bytes.fill(0)
  raw.fill(0)
  return { direct, base }
}
