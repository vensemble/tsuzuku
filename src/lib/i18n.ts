import { useSyncExternalStore } from "react"
import en from "@/locales/en"
import uk from "@/locales/uk"

type Forms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string }
export type Key = keyof typeof en
export type Dictionary = { [K in Key]: (typeof en)[K] extends string ? string : Forms }

export const LANGUAGES = { en: "English", uk: "Українська" }
export type Lang = keyof typeof LANGUAGES
const dictionaries: Record<Lang, Dictionary> = { en, uk }
const isLang = (v: unknown): v is Lang => typeof v === "string" && Object.hasOwn(LANGUAGES, v)

function initial(): Lang {
  try {
    const saved = localStorage.getItem("tsuzuku-language")
    if (isLang(saved)) return saved
  } catch {
    // Storage can be blocked; fall through to the browser language.
  }
  const preferred = typeof navigator === "undefined" ? [] : (navigator.languages ?? [])
  return preferred.map((l) => l.slice(0, 2)).find(isLang) ?? "en"
}

let lang = initial()
const listeners = new Set<() => void>()
const applyToPage = () => {
  if (typeof document !== "undefined") document.documentElement.lang = lang
}
applyToPage()

export function setLang(next: Lang) {
  lang = next
  applyToPage()
  try {
    localStorage.setItem("tsuzuku-language", next)
  } catch {
    // The choice then lasts until the tab is closed.
  }
  listeners.forEach((fn) => fn())
}

export const getLang = () => lang
export const useLang = () =>
  useSyncExternalStore((fn) => {
    listeners.add(fn)
    return () => void listeners.delete(fn)
  }, getLang)

/** Looks a message up in the current language. Messages with plural forms pick one by `count`. */
export function t(key: Key, vars: Record<string, string | number> = {}): string {
  const message: string | Forms = dictionaries[lang][key]
  const text =
    typeof message === "string" ? message : (message[new Intl.PluralRules(lang).select(Number(vars.count))] ?? message.other)
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in vars ? String(vars[name]) : whole))
}
