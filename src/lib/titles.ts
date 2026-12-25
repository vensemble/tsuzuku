import { useSyncExternalStore } from "react"
import { getLang } from "./i18n"
import type { Item, ItemType } from "./vault"

/**
 * Ukrainian names of popular titles. The list is a file of this site (see scripts/titles.mjs), so looking a name up
 * asks nobody. It is fetched when the interface is Ukrainian or somebody searches in Cyrillic.
 */
interface Entry {
  id: number
  name: string
  /** The name, ready to compare. */
  form: string
}
type Rows = [number, string][]
let index: Record<ItemType, Map<number, Entry>> | null = null
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()

/** Small spelling differences don't matter: case, accents, apostrophes, punctuation, \u0491 or \u0433. */
export const fold = (text: string) =>
  text.toLowerCase().normalize("NFD").replace(/[\p{M}'\u2019\u02bc`]/gu, "").replace(/\u0491/g, "\u0433").replace(/[^\p{L}\p{N}]+/gu, " ").trim()

const read = (rows: Rows) => new Map(rows.map(([id, name]) => [id, { id, name, form: fold(name) }]))

export function loadTitles(): Promise<void> {
  loading ??= import("@/data/titles-uk.json").then(
    ({ default: data }) => {
      index = { anime: read(data.anime as Rows), manga: read(data.manga as Rows) }
      listeners.forEach((fn) => fn())
    },
    () => void (loading = null), // No connection: original names stay, and the next call tries again.
  )
  return loading
}
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}
/** Re-renders when the names arrive. */
export const useTitles = () => useSyncExternalStore(subscribe, () => index)

type Named = Pick<Item, "type" | "sourceId" | "title"> & { renamed?: boolean }
const entry = (item: Named) => (item.sourceId ? index?.[item.type].get(item.sourceId) : undefined)

/** The name to show. A name you typed in yourself always wins. */
export const titleOf = (item: Named) => (getLang() === "uk" && !item.renamed && entry(item)?.name) || item.title
/** The other names, with the original first when a translation is shown. */
export const otherTitles = (item: Named & Pick<Item, "altTitle">) => [titleOf(item) === item.title ? "" : item.title, item.altTitle].filter(Boolean).join(" \u00b7 ")

export const isCyrillic = (text: string) => /[\u0400-\u04ff]/.test(text)

/** 0 is the best match, -1 is none. Every word typed has to begin some word of the name. */
function rank(form: string, query: string, words: string[]) {
  if (form === query) return 0
  if (form.startsWith(query)) return 1
  const padded = ` ${form}`
  if (padded.includes(` ${query}`)) return 2
  return words.every((w) => padded.includes(` ${w}`)) ? 3 : -1
}

export function matchesName(item: Named, query: string): boolean {
  const e = entry(item)
  const q = fold(query)
  return !!e && !!q && rank(e.form, q, q.split(" ")) >= 0
}

/** AniList ids of the titles with this Ukrainian name, best first and popular before obscure. */
export function findByName(type: ItemType, query: string, limit = 20): number[] {
  const q = fold(query)
  if (!index || !q) return []
  const words = q.split(" ")
  return [...index[type].values()]
    .map((e) => ({ id: e.id, rank: rank(e.form, q, words) }))
    .filter((x) => x.rank >= 0)
    .sort((a, b) => a.rank - b.rank) // Stable, so popularity decides between equals.
    .slice(0, limit)
    .map((x) => x.id)
}
