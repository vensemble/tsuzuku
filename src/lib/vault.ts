import { BadFileError } from "./crypto"
import { t, type Key } from "./i18n"
import { matchesName } from "./titles"

export const TYPES = ["anime", "manga"] as const
export type ItemType = (typeof TYPES)[number]
export const STATUSES = ["watching", "planned", "completed", "dropped"] as const
export type Status = (typeof STATUSES)[number]

/** Earlier values of the fields that changed at `at`. */
export interface Change {
  at: number
  was: Partial<Tracked>
}
/** The fields a person edits. History covers these; the rest comes from AniList and can be fetched again. */
interface Tracked {
  title: string
  status: Status
  progress: number
  score: number
  notes: string
}
export const TRACKED = ["title", "status", "progress", "score", "notes"] as const satisfies (keyof Tracked)[]

/** What AniList knows about a title. */
export interface Details {
  /** AniList id; 0 for titles added by hand. */
  sourceId: number
  altTitle: string
  synopsis: string
  cover: string
  banner: string
  genres: string[]
  format: string
  year: number
  /** Community score out of 100; 0 when unknown. */
  rating: number
  /** Episodes or chapters; 0 when unknown or still coming out. */
  total: number
}
export interface Item extends Tracked, Details {
  id: string
  type: ItemType
  favorite: boolean
  /** The title was changed by hand, so no translated name replaces it. */
  renamed: boolean
  tags: string[]
  createdAt: number
  updatedAt: number
  /** Newest first. */
  history: Change[]
  /** Set while the title is in the trash. */
  deletedAt?: number
}

export const HISTORY_LIMIT = 20
export const TRASH_DAYS = 30
export const MAX_COUNT = 99_999
const HOUR = 3600 * 1000

/** Saves the old values of every changed field, so nothing that was overwritten is lost. */
export function recordChange(before: Item, after: Item, now = Date.now()): Item {
  const changed = TRACKED.filter((f) => before[f] !== after[f])
  const next = { ...after, updatedAt: now, renamed: after.renamed || before.title !== after.title }
  if (!changed.length) return next
  const last = before.history[0]
  // Clicking +1 through an evening is one entry, not twelve.
  if (last && changed.length === 1 && changed[0] === "progress" && Object.keys(last.was).join() === "progress" && now - last.at < HOUR)
    return { ...next, history: before.history }
  const was = Object.fromEntries(changed.map((f) => [f, before[f]])) as Partial<Tracked>
  return { ...next, history: [{ at: now, was }, ...before.history].slice(0, HISTORY_LIMIT) }
}

/** Moves the counter and lets the status follow: the first episode starts a title, the last one completes it. */
export function withProgress(item: Item, value: number): Item {
  const progress = Math.max(0, Math.min(Math.trunc(value) || 0, item.total || MAX_COUNT))
  let { status } = item
  if (item.total && progress === item.total) status = "completed"
  else if (progress > 0 && (status === "planned" || status === "completed")) status = "watching"
  return { ...item, progress, status }
}
/** Completing a title fills its counter. */
export const withStatus = (item: Item, status: Status): Item => ({
  ...item,
  status,
  progress: status === "completed" && item.total ? item.total : item.progress,
})

export const TAG_COLORS = ["#ff3e6c", "#ff8a3d", "#ffc928", "#3fbf7f", "#23b5d3", "#3b82f6", "#9b5cf6", "#e35bc8"]
export interface Tag {
  id: string
  name: string
  color: number
}

export interface Settings {
  autoLockMinutes: number
  lockOnHide: boolean
}
/** Codes from an authenticator app. `recovery` is a SHA-256 of the recovery code. */
export interface AppCodes {
  secret: string
  recovery: string
}
export interface VaultData {
  version: 1
  items: Item[]
  trash: Item[]
  tags: Tag[]
  settings: Settings
  appCodes: AppCodes | null
}

export const emptyVault = (): VaultData => ({
  version: 1,
  items: [],
  trash: [],
  tags: [],
  settings: { autoLockMinutes: 30, lockOnHide: false },
  appCodes: null,
})

export function newItem(type: ItemType, patch: Partial<Item> = {}): Item {
  const now = Date.now()
  return {
    id: crypto.randomUUID(), type, title: "", altTitle: "", status: "planned", progress: 0, total: 0, score: 0, notes: "",
    synopsis: "", cover: "", banner: "", genres: [], format: "", year: 0, rating: 0, sourceId: 0,
    favorite: false, renamed: false, tags: [], createdAt: now, updatedAt: now, history: [], ...patch,
  }
}

/** Pictures are only ever loaded from AniList. Anything else in an imported file is dropped. */
export const imageUrl = (v: unknown): string => (typeof v === "string" && /^https:\/\/s4\.anilist\.co\/[\w./-]+$/.test(v) ? v : "")
export const sourceUrl = (item: Item) => (item.sourceId ? `https://anilist.co/${item.type}/${item.sourceId}` : null)

type Raw = Record<string, unknown>
const isObject = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v)

/**
 * Rebuilds the library field by field, so only known fields of the right type get into the app.
 * Anything it does not understand is an error: dropping it silently would lose data on the next save.
 */
export function parseVault(value: unknown): VaultData {
  const bad = () => new BadFileError(t("errFormat"))
  if (!isObject(value) || value.version !== 1 || !Array.isArray(value.items)) throw bad()
  const text = (v: unknown) => {
    if (v === undefined) return ""
    if (typeof v !== "string") throw bad()
    return v
  }
  const count = (v: unknown, max = MAX_COUNT) => {
    if (v === undefined) return 0
    if (!Number.isInteger(v) || (v as number) < 0 || (v as number) > max) throw bad()
    return v as number
  }
  const status = (v: unknown) => {
    if (!STATUSES.includes(v as Status)) throw bad()
    return v as Status
  }
  const time = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Date.now())
  const seen = new Set<string>()
  const id = (v: unknown) => {
    const s = text(v)
    if (!s || seen.has(s)) throw bad()
    seen.add(s)
    return s
  }

  const tags = (Array.isArray(value.tags) ? value.tags : []).map((raw: unknown): Tag => {
    if (!isObject(raw)) throw bad()
    const color = raw.color as number
    return { id: id(raw.id), name: text(raw.name), color: Number.isInteger(color) && TAG_COLORS[color] ? color : 0 }
  })
  const known = new Set(tags.map((tag) => tag.id))

  const read: { [K in keyof Tracked]: (v: unknown) => Tracked[K] } = {
    title: text,
    status,
    progress: count,
    score: (v) => count(v, 10),
    notes: text,
  }
  const history = (v: unknown): Change[] => {
    if (v === undefined) return []
    if (!Array.isArray(v)) throw bad()
    return v.slice(0, HISTORY_LIMIT).map((h: unknown) => {
      if (!isObject(h) || !isObject(h.was)) throw bad()
      const { was } = h
      return { at: time(h.at), was: Object.fromEntries(TRACKED.filter((f) => Object.hasOwn(was, f)).map((f) => [f, read[f](was[f])])) }
    })
  }

  const item = (raw: unknown): Item => {
    if (!isObject(raw) || !TYPES.includes(raw.type as ItemType)) throw bad()
    const past = history(raw.history)
    return {
      id: id(raw.id),
      type: raw.type as ItemType,
      title: text(raw.title),
      altTitle: text(raw.altTitle),
      status: status(raw.status),
      progress: count(raw.progress),
      total: count(raw.total),
      score: count(raw.score, 10),
      notes: text(raw.notes),
      synopsis: text(raw.synopsis),
      cover: imageUrl(raw.cover),
      banner: imageUrl(raw.banner),
      genres: (Array.isArray(raw.genres) ? raw.genres : []).map(text),
      format: text(raw.format),
      year: count(raw.year),
      rating: count(raw.rating, 100),
      sourceId: count(raw.sourceId, Number.MAX_SAFE_INTEGER),
      favorite: raw.favorite === true,
      renamed: raw.renamed === true || past.some((h) => h.was.title !== undefined),
      tags: Array.isArray(raw.tags) ? [...new Set(raw.tags as string[])].filter((x) => known.has(x)) : [],
      createdAt: time(raw.createdAt),
      updatedAt: time(raw.updatedAt),
      history: past,
    }
  }
  const items = value.items.map(item)
  const trash = (Array.isArray(value.trash) ? value.trash : [])
    .map((raw: unknown) => ({ ...item(raw), deletedAt: time((raw as Raw).deletedAt) }))
    .filter((i) => Date.now() - i.deletedAt < TRASH_DAYS * 24 * HOUR)

  // Never treat damaged two-step data as "off".
  const codes = value.appCodes ?? null
  if (codes !== null && !(isObject(codes) && /^[A-Z2-7]{32}$/.test(text(codes.secret)) && /^[A-Z2-7]{52}$/.test(text(codes.recovery)))) throw bad()

  const s = isObject(value.settings) ? value.settings : {}
  const minutes = s.autoLockMinutes
  return {
    version: 1,
    items,
    trash,
    tags,
    settings: {
      autoLockMinutes: typeof minutes === "number" && minutes >= 0 && minutes <= 1440 ? minutes : emptyVault().settings.autoLockMinutes,
      lockOnHide: s.lockOnHide === true,
    },
    appCodes: codes && { secret: text((codes as Raw).secret), recovery: text((codes as Raw).recovery) },
  }
}

export const statusLabel = (type: ItemType, status: Status): Key =>
  status === "watching" ? (type === "anime" ? "watching" : "reading") : status === "planned" ? (type === "anime" ? "planWatch" : "planRead") : status
const FORMATS: Record<string, Key> = {
  TV: "fTv", TV_SHORT: "fShort", MOVIE: "fMovie", SPECIAL: "fSpecial", OVA: "fOva", ONA: "fOna", MUSIC: "fMusic",
  MANGA: "fManga", NOVEL: "fNovel", ONE_SHOT: "fOneShot",
}
export const formatLabel = (item: Pick<Item, "format" | "type">) => t(FORMATS[item.format] ?? item.type)
const GENRES: Record<string, Key> = {
  Action: "gAction", Adventure: "gAdventure", Comedy: "gComedy", Drama: "gDrama", Ecchi: "gEcchi", Fantasy: "gFantasy",
  Horror: "gHorror", "Mahou Shoujo": "gMagic", Mecha: "gMecha", Music: "gMusic", Mystery: "gMystery", Psychological: "gPsycho",
  Romance: "gRomance", "Sci-Fi": "gSciFi", "Slice of Life": "gLife", Sports: "gSports", Supernatural: "gSuper", Thriller: "gThriller",
}
export const genreLabel = (genre: string) => (Object.hasOwn(GENRES, genre) ? t(GENRES[genre]) : genre)

export const progressText = (item: Item) => `${item.progress} / ${item.total || "?"}`

export function matches(item: Item, query: string, tags: Tag[]): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const fields = [item.title, item.altTitle, item.notes, ...item.genres, ...item.genres.map(genreLabel), ...tags.filter((tag) => item.tags.includes(tag.id)).map((tag) => tag.name)]
  return fields.some((f) => f.toLowerCase().includes(q)) || matchesName(item, q)
}

export function stats(items: Item[]) {
  const scored = items.filter((i) => i.score)
  const genres = new Map<string, number>()
  for (const i of items) for (const g of i.genres) genres.set(g, (genres.get(g) ?? 0) + 1)
  const sum = (type: ItemType) => items.reduce((n, i) => n + (i.type === type ? i.progress : 0), 0)
  return {
    episodes: sum("anime"),
    chapters: sum("manga"),
    mean: scored.length ? scored.reduce((n, i) => n + i.score, 0) / scored.length : 0,
    scores: Array.from({ length: 10 }, (_, i) => scored.filter((x) => x.score === i + 1).length),
    genres: [...genres].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8),
    byStatus: Object.fromEntries(TYPES.map((type) => [type, STATUSES.map((s) => items.filter((i) => i.type === type && i.status === s).length)])) as Record<ItemType, number[]>,
  }
}
