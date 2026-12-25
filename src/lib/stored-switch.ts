import { useSyncExternalStore } from "react"

/** An on/off choice kept in this browser and mirrored as an attribute on <html>, so CSS can follow it. On by default. */
export function storedSwitch(key: string, attribute: string, [onValue, offValue]: [string, string]) {
  const listeners = new Set<() => void>()
  let on = true
  try {
    on = localStorage.getItem(key) !== offValue
  } catch {
    // Storage can be blocked; the default stays.
  }
  const apply = () => {
    if (typeof document !== "undefined") document.documentElement.dataset[attribute] = on ? onValue : offValue
  }
  apply()
  const get = () => on
  const set = (next: boolean) => {
    on = next
    apply()
    try {
      if (next) localStorage.removeItem(key)
      else localStorage.setItem(key, offValue)
    } catch {
      // The choice then lasts until the tab is closed.
    }
    listeners.forEach((fn) => fn())
  }
  const subscribe = (fn: () => void) => {
    listeners.add(fn)
    return () => void listeners.delete(fn)
  }
  return { get, set, use: () => useSyncExternalStore(subscribe, get) }
}
