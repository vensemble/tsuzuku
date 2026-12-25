import { t, type Key } from "./i18n"

const COMMON =
  /password|passw0rd|\u0439\u0446\u0443\u043a\u0435\u043d|\u043f\u0430\u0440\u043e\u043b\u044c|qwerty|qwertz|asdfgh|zxcvbn|parol|admin|letmein|welcome|iloveyou|monkey|dragon|master|login|1q2w3e|abc123|123123|111111/gi

export const STRENGTH_LABELS: Key[] = ["strength0", "strength1", "strength2", "strength3", "strength4"]

/** Rough estimate: alphabet entropy with penalties for repeats, sequences and common words. */
export function strength(password: string): { bits: number; score: number } {
  if (!password) return { bits: 0, score: 0 }
  const pw = password.replace(COMMON, "~")
  let pool = 0
  if (/[a-z]/.test(pw)) pool += 26
  if (/[A-Z]/.test(pw)) pool += 26
  if (/\d/.test(pw)) pool += 10
  if (/(?!\p{Lu})\p{Script=Cyrillic}/u.test(pw)) pool += 33
  if (/(?=\p{Lu})\p{Script=Cyrillic}/u.test(pw)) pool += 33
  if (/[^a-zA-Z\p{Script=Cyrillic}\d]/u.test(pw)) pool += 30
  let length = 0
  for (let i = 0; i < pw.length; i++) {
    const step = i ? Math.abs(pw.charCodeAt(i) - pw.charCodeAt(i - 1)) : 9
    length += step === 0 ? 0.2 : step === 1 ? 0.35 : 1
  }
  length = Math.min(length, new Set(pw).size * 2.5)
  const bits = Math.round(length * Math.log2(pool))
  return { bits, score: bits < 40 ? 0 : bits < 55 ? 1 : bits < 70 ? 2 : bits < 90 ? 3 : 4 }
}

export const MASTER_MIN_LENGTH = 12
export function masterProblem(pw: string): string | null {
  if (pw.length < MASTER_MIN_LENGTH) return t("errShort", { count: MASTER_MIN_LENGTH })
  if (strength(pw).score < 2) return t("errPredictable")
  return null
}
