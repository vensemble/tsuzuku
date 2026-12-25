import type { Bytes } from "./crypto"

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"

export function toBase32(bytes: Uint8Array): string {
  let out = ""
  let buffer = 0
  let bits = 0
  for (const byte of bytes) {
    buffer = ((buffer << 8) | byte) & 0xffff
    bits += 8
    while (bits >= 5) out += ALPHABET[(buffer >> (bits -= 5)) & 31]
  }
  return bits ? out + ALPHABET[(buffer << (5 - bits)) & 31] : out
}

/** Forgives spaces, dashes, lower case and the digits people mistake for letters. */
export const cleanBase32 = (s: string) =>
  s.toUpperCase().replace(/0/g, "O").replace(/1/g, "I").replace(/8/g, "B").replace(/[^A-Z2-7]/g, "")

export function fromBase32(text: string): Bytes {
  const s = cleanBase32(text)
  const out = new Uint8Array(Math.floor((s.length * 5) / 8))
  let buffer = 0
  let bits = 0
  let at = 0
  for (const c of s) {
    buffer = ((buffer << 5) | ALPHABET.indexOf(c)) & 0xfff
    bits += 5
    if (bits >= 8) out[at++] = (buffer >> (bits -= 8)) & 255
  }
  return out
}

export const groupsOf4 = (s: string) => s.match(/.{1,4}/g)?.join("-") ?? ""
