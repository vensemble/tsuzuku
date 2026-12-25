/**
 * Slows down guessing the master password on this page: from the third miss every try costs a growing wait.
 * The counter survives a reload. It can be cleared by someone who knows how, and does nothing against guessing
 * on a copied file: there, the cost of Argon2id is the protection.
 */
const KEY = "tsuzuku-attempts"
const MAX_WAIT = 300

interface Attempts {
  misses: number
  until: number
}

let state: Attempts = read()

function read(): Attempts {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null")
    if (Number.isInteger(raw?.misses) && Number.isFinite(raw?.until))
      // A clock that was moved must not lock anyone out for longer than the longest wait.
      return { misses: raw.misses, until: Math.min(raw.until, Date.now() + MAX_WAIT * 1000) }
  } catch {
    // Storage is blocked or damaged: count in memory only.
  }
  return { misses: 0, until: 0 }
}

function write(next: Attempts) {
  state = next
  try {
    if (next.misses) localStorage.setItem(KEY, JSON.stringify(next))
    else localStorage.removeItem(KEY)
  } catch {
    // See above.
  }
}

/** Another tab may have counted more misses since this one started. */
function sync() {
  const stored = read()
  if (stored.misses > state.misses) state = stored
}

export function secondsToWait(now = Date.now()) {
  sync()
  return Math.max(0, Math.ceil((state.until - now) / 1000))
}
export const resetAttempts = () => write({ misses: 0, until: 0 })
export function countMiss(now = Date.now()) {
  sync()
  const misses = state.misses + 1
  const wait = misses < 3 ? 0 : Math.min(MAX_WAIT, 5 * 2 ** (misses - 3))
  write({ misses, until: wait && now + wait * 1000 })
}
