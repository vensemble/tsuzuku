import { fromBase32, toBase32 } from "./base32"

/** Time-based codes (RFC 6238) as used by Google Authenticator: SHA-1, 6 digits, 30 seconds. */
const STEP = 30_000

export const newTotpSecret = () => toBase32(crypto.getRandomValues(new Uint8Array(20)))

export async function totp(secret: string, time = Date.now()): Promise<string> {
  const key = await crypto.subtle.importKey("raw", fromBase32(secret), { name: "HMAC", hash: "SHA-1" }, false, ["sign"])
  const counter = new DataView(new ArrayBuffer(8))
  counter.setBigUint64(0, BigInt(Math.floor(time / STEP)))
  const mac = new DataView(await crypto.subtle.sign("HMAC", key, counter.buffer))
  const value = mac.getUint32(mac.getUint8(19) & 15) & 0x7fffffff
  return String(value % 1_000_000).padStart(6, "0")
}

/** Also accepts the neighbouring codes, because phone and computer clocks differ a little. */
export async function verifyTotp(secret: string, code: string, time = Date.now()): Promise<boolean> {
  const typed = code.replace(/\s/g, "")
  const valid = await Promise.all([-1, 0, 1].map((n) => totp(secret, time + n * STEP)))
  return /^\d{6}$/.test(typed) && valid.includes(typed)
}

export const totpUri = (secret: string, account: string) =>
  `otpauth://totp/Tsuzuku:${encodeURIComponent(account)}?secret=${secret}&issuer=Tsuzuku`
