import { t } from "./i18n"
import { fromBase32, groupsOf4, toBase32 } from "./base32"
import type { Kdf, MasterKeys } from "./kdf"
import { KDF_COST } from "./kdf-cost"
import type { PasskeyRef } from "./passkey"
import KdfWorker from "./kdf.worker?worker&inline"

/**
 * Vault file. Binary: there is nothing readable in it. Everything before the ciphertext is authenticated
 * together with it, so changing any byte is detected. Plaintext is padded to hide how much is stored.
 *
 * Version 1, opened by the master password:
 *   "TSUZU" 01 | memory u32 | iterations u8 | parallelism u8 | salt 16 | iv 12 | AES-256-GCM ciphertext
 *
 * Version 2, opened by the master password AND a passkey (or the recovery code in its place):
 *   "TSUZU" 02 | memory u32 | iterations u8 | parallelism u8 | salt 16
 *   | passkey salt 32 | slot 60 (passkey) | slot 60 (recovery) | id length u16 | passkey id | iv 12 | ciphertext
 * The vault is encrypted with a random key. Each slot holds that key, wrapped with
 * HKDF(Argon2id(password), salt = second secret), so the password alone can't even be checked.
 */
export type Bytes = Uint8Array<ArrayBuffer>

export class BadFileError extends Error {}
export class WrongPasswordError extends Error {}

const MAGIC = [0x54, 0x53, 0x55, 0x5a, 0x55]
const BASE = 28
const IV = 12
const SLOT = IV + 32 + 16
const ID_AT = BASE + 32 + SLOT * 2 + 2
const PAD = 4096
export const MAX_FILE_SIZE = 64 * 1024 * 1024

const enc = new TextEncoder()
const random = (n: number): Bytes => crypto.getRandomValues(new Uint8Array(n))

export function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false
  return true
}

export const newKdf = (): Kdf => ({ ...KDF_COST, salt: random(16) })

/** Runs Argon2id in a throwaway worker: the page stays responsive and the memory used is discarded with it. */
export async function deriveKey(password: string, kdf: Kdf): Promise<MasterKeys> {
  if (typeof Worker === "undefined") return (await import("./kdf")).derive(password, kdf)
  const worker = new KdfWorker()
  try {
    return await new Promise<MasterKeys>((resolve, reject) => {
      worker.onmessage = (e: MessageEvent<{ keys?: MasterKeys; error?: string }>) =>
        e.data.keys ? resolve(e.data.keys) : reject(new Error(t("errKdf")))
      worker.onerror = () => reject(new Error(t("errKdf")))
      worker.postMessage({ password, kdf })
    })
  } finally {
    worker.terminate()
  }
}

/** The key that encrypts the contents, and the start of the file that says how to get to it. */
export interface VaultKey {
  cipher: CryptoKey
  head: Bytes
}

function headOf(version: number, kdf: Kdf, length = BASE): Bytes {
  const h = new Uint8Array(length)
  h.set([...MAGIC, version])
  new DataView(h.buffer).setUint32(6, kdf.memoryKiB)
  h[10] = kdf.iterations
  h[11] = kdf.parallelism
  h.set(kdf.salt, 12)
  return h
}

export const passwordKey = (master: MasterKeys, kdf: Kdf): VaultKey => ({ cipher: master.direct, head: headOf(1, kdf) })

export const newRecoveryCode = () => groupsOf4(toBase32(random(20)))

type SlotName = "passkey" | "recovery"
const slotKey = (master: MasterKeys, secret: Bytes, slot: SlotName) =>
  crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: secret, info: enc.encode(`tsuzuku 2 ${slot}`) },
    master.base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  )

/** A new random vault key that takes the password plus either the passkey or the recovery code to unwrap. */
export async function passkeyKey(master: MasterKeys, kdf: Kdf, passkey: PasskeyRef & { secret: Bytes }, recovery: string): Promise<VaultKey> {
  const raw = random(32)
  const head = headOf(2, kdf, ID_AT + passkey.id.length)
  head.set(passkey.salt, BASE)
  new DataView(head.buffer).setUint16(ID_AT - 2, passkey.id.length)
  head.set(passkey.id, ID_AT)
  const slots: [SlotName, Bytes][] = [["passkey", passkey.secret], ["recovery", fromBase32(recovery)]]
  for (const [i, [name, secret]] of slots.entries()) {
    const iv = random(IV)
    const at = BASE + 32 + SLOT * i
    head.set(iv, at)
    head.set(new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await slotKey(master, secret, name), raw)), at + IV)
  }
  const cipher = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"])
  raw.fill(0)
  return { cipher, head }
}

export async function unwrapKey(head: Bytes, master: MasterKeys, slot: SlotName, secret: Bytes): Promise<VaultKey> {
  const at = BASE + 32 + (slot === "passkey" ? 0 : SLOT)
  try {
    const iv = head.slice(at, at + IV)
    const raw = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, await slotKey(master, secret, slot), head.slice(at + IV, at + SLOT))
    const cipher = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"])
    new Uint8Array(raw).fill(0)
    return { cipher, head }
  } catch {
    throw new WrongPasswordError(t("errSecondWrong"))
  }
}

/** The passkey a version 2 file asks for; null when the password is enough. */
export const passkeyOf = (head: Bytes): PasskeyRef | null =>
  head[5] === 2 ? { salt: head.slice(BASE, BASE + 32), id: head.slice(ID_AT) } : null

export async function encryptVault(value: unknown, key: VaultKey): Promise<Bytes> {
  const iv = random(IV)
  const head = new Uint8Array(key.head.length + IV)
  head.set(key.head)
  head.set(iv, key.head.length)
  const json = enc.encode(JSON.stringify(value))
  // Padding with spaces: JSON.parse ignores trailing whitespace.
  const plain = new Uint8Array(Math.ceil((json.length + 1) / PAD) * PAD).fill(0x20)
  plain.set(json)
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: head }, key.cipher, plain)
  json.fill(0)
  plain.fill(0)
  const out = new Uint8Array(head.length + data.byteLength)
  out.set(head)
  out.set(new Uint8Array(data), head.length)
  return out
}

export interface VaultFile {
  version: 1 | 2
  head: Bytes
  kdf: Kdf
  iv: Bytes
  data: Bytes
  aad: Bytes
}

const between = (n: unknown, min: number, max: number) => Number.isInteger(n) && (n as number) >= min && (n as number) <= max

/** Bounds stop a planted file from exhausting memory or quietly weakening the KDF. */
function checkKdf(kdf: Kdf) {
  if (
    !between(kdf.memoryKiB, 19456, 1048576) ||
    !between(kdf.iterations, 1, 20) ||
    !between(kdf.parallelism, 1, 8) ||
    kdf.salt.length !== 16
  )
    throw new BadFileError(t("errDamaged"))
}

export const isVaultFile = (bytes: Uint8Array) => MAGIC.every((b, i) => bytes[i] === b)

/** File size is limited where files are read (see file.ts). */
export function parseFile(bytes: Bytes): VaultFile {
  if (!isVaultFile(bytes)) throw new BadFileError(t("errNotVault"))
  const version = bytes[5]
  if (version !== 1 && version !== 2) throw new BadFileError(t("errNewer"))
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  const end = version === 1 ? BASE : bytes.length < ID_AT ? Infinity : ID_AT + view.getUint16(ID_AT - 2)
  // Header, one padded block and the GCM tag are the least a real file can hold.
  if (bytes.length < end + IV + PAD + 16) throw new BadFileError(t("errDamaged"))
  const kdf = {
    memoryKiB: view.getUint32(6),
    iterations: bytes[10],
    parallelism: bytes[11],
    salt: bytes.slice(12, 28),
  }
  checkKdf(kdf)
  const start = end + IV
  return { version, kdf, head: bytes.slice(0, end), iv: bytes.slice(end, start), data: bytes.slice(start), aad: bytes.slice(0, start) }
}

export async function decryptWithKey(file: VaultFile, key: CryptoKey): Promise<unknown> {
  let plain: ArrayBuffer
  try {
    plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: file.iv, additionalData: file.aad }, key, file.data)
  } catch {
    throw new WrongPasswordError(t("errWrongPassword"))
  }
  const value: unknown = JSON.parse(new TextDecoder().decode(plain))
  new Uint8Array(plain).fill(0)
  return value
}

/** Checks the settings before spending memory on them, then runs the KDF. */
export async function masterKeys(file: VaultFile, password: string): Promise<MasterKeys> {
  checkKdf(file.kdf)
  return deriveKey(password, file.kdf)
}

export const isOutdated = ({ version, kdf }: VaultFile) =>
  version === 1 && (kdf.memoryKiB < KDF_COST.memoryKiB || kdf.iterations < KDF_COST.iterations)
