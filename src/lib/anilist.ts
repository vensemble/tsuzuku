import { t } from "./i18n"
import { findByName, isCyrillic, loadTitles } from "./titles"
import { imageUrl, MAX_COUNT, newItem, type Details, type Item, type ItemType, type Status } from "./vault"

/**
 * The only module that talks to the network, and AniList is the only address the page may reach (see vite.config.ts).
 * It sends what you search for, ids and a public user name. Nothing from the library file ever goes out.
 */
const API = "https://graphql.anilist.co"
const MEDIA = `id type title{romaji english native} coverImage{extraLarge large} bannerImage description(asHtml:false)
  averageScore episodes chapters format seasonYear startDate{year} genres`

export interface Media extends Details {
  type: ItemType
  title: string
}
type Raw = Record<string, any>

export class AniListError extends Error {}

async function ask(query: string, variables: Raw, signal?: AbortSignal): Promise<Raw> {
  let response: Response
  try {
    response = await fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query, variables }),
      credentials: "omit",
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15_000)]) : AbortSignal.timeout(15_000),
    })
  } catch (e) {
    if (signal?.aborted) throw e
    throw new AniListError(t("errOffline"))
  }
  if (response.status === 429) throw new AniListError(t("errBusy"))
  if (response.status === 404) throw new AniListError(t("errNoUser"))
  const body = await response.json().catch(() => null)
  if (!response.ok || !body?.data) throw new AniListError(t("errAniList"))
  return body.data
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", mdash: "\u2014", ndash: "\u2013", hellip: "\u2026", rsquo: "\u2019", lsquo: "\u2018", rdquo: "\u201d", ldquo: "\u201c" }
/** Synopses come with a little HTML. This keeps the words and the line breaks as plain text. */
export function plainText(html: string): string {
  return html
    .replace(/\r|\n/g, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/&#(\d{1,6});/g, (_, n) => (Number(n) < 0x110000 ? String.fromCodePoint(Number(n)) : ""))
    .replace(/&([a-z]+);/gi, (whole, name) => ENTITIES[name.toLowerCase()] ?? whole)
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, 5000)
}

/** Answers are treated like any other outside data: checked, trimmed and rebuilt. */
export function toMedia(raw: Raw): Media {
  const text = (v: unknown) => (typeof v === "string" ? v.slice(0, 300) : "")
  const count = (v: unknown, max = MAX_COUNT) => (Number.isInteger(v) && (v as number) > 0 && (v as number) <= max ? (v as number) : 0)
  const type = raw.type === "MANGA" ? "manga" : "anime"
  const { romaji, english, native } = raw.title ?? {}
  const title = text(english) || text(romaji) || text(native)
  return {
    type,
    title,
    altTitle: [text(romaji), text(native)].filter((x) => x && x !== title).join(" \u00b7 "),
    sourceId: count(raw.id, Number.MAX_SAFE_INTEGER),
    synopsis: plainText(typeof raw.description === "string" ? raw.description : ""),
    cover: imageUrl(raw.coverImage?.extraLarge) || imageUrl(raw.coverImage?.large),
    banner: imageUrl(raw.bannerImage),
    genres: (Array.isArray(raw.genres) ? raw.genres : []).map(text).filter(Boolean).slice(0, 12),
    format: text(raw.format),
    year: count(raw.seasonYear) || count(raw.startDate?.year),
    rating: count(raw.averageScore, 100),
    total: count(type === "manga" ? raw.chapters : raw.episodes),
  }
}

/** AniList keeps every cover in several sizes. The smaller one is enough for tiles and rows. */
export const thumbnail = (cover: string) => cover.replace("/cover/large/", "/cover/medium/")

const kind = (type: ItemType) => type.toUpperCase()
const list = (page: Raw | undefined): Media[] => (Array.isArray(page?.media) ? page.media : []).map(toMedia).filter((m: Media) => m.sourceId && m.title)

/** Repeated questions are answered from memory for ten minutes, which also keeps clear of AniList's rate limit. */
const cache = new Map<string, { at: number; answer: Promise<any> }>()
function remember<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < 600_000) return hit.answer
  const answer = load()
  cache.set(key, { at: Date.now(), answer })
  answer.catch(() => cache.delete(key))
  if (cache.size > 60) cache.delete(cache.keys().next().value!)
  return answer
}

export const searchTitles = (type: ItemType, search: string, signal: AbortSignal) => {
  const key = `${type}:${search.toLowerCase()}`
  const query = `query($type:MediaType,$search:String){Page(perPage:20){media(type:$type,search:$search,sort:SEARCH_MATCH,isAdult:false){${MEDIA}}}}`
  // AniList doesn't know Ukrainian names. They are looked up here, and AniList is only asked for the ids found.
  if (isCyrillic(search)) {
    const byName = async () => {
      await loadTitles()
      const ids = findByName(type, search)
      if (!ids.length) return []
      const found = list((await ask(`query($type:MediaType,$ids:[Int]){Page(perPage:20){media(type:$type,id_in:$ids,isAdult:false){${MEDIA}}}}`, { type: kind(type), ids }, signal)).Page)
      return found.sort((a, b) => ids.indexOf(a.sourceId) - ids.indexOf(b.sourceId))
    }
    return remember(key, async () => {
      const named = await byName()
      return named.length ? named : list((await ask(query, { type: kind(type), search }, signal)).Page)
    })
  }
  return remember(key, async () => list((await ask(query, { type: kind(type), search }, signal)).Page))
}

export const discover = (type: ItemType) =>
  remember(`discover:${type}`, async () => {
    const page = (sort: string) => `Page(perPage:18){media(type:$type,sort:${sort},isAdult:false){${MEDIA}}}`
    const data = await ask(`query($type:MediaType){trending:${page("TRENDING_DESC")} popular:${page("POPULARITY_DESC")} top:${page("SCORE_DESC")}}`, { type: kind(type) })
    return { trending: list(data.trending), popular: list(data.popular), top: list(data.top) }
  })

export async function fetchTitle(type: ItemType, id: number): Promise<Media> {
  const data = await ask(`query($id:Int,$type:MediaType){Media(id:$id,type:$type){${MEDIA}}}`, { id, type: kind(type) })
  return toMedia(data.Media ?? {})
}

const STATUS: Record<string, Status> = { CURRENT: "watching", REPEATING: "watching", PAUSED: "watching", PLANNING: "planned", COMPLETED: "completed", DROPPED: "dropped" }

/** A public AniList profile as library items. */
export async function fetchUserList(user: string): Promise<Item[]> {
  const part = (type: string) => `MediaListCollection(userName:$user,type:${type}){lists{entries{status score(format:POINT_10) progress notes createdAt updatedAt media{${MEDIA}}}}}`
  const data = await ask(`query($user:String){anime:${part("ANIME")} manga:${part("MANGA")}}`, { user })
  const items = new Map<string, Item>()
  for (const entry of [data.anime, data.manga].flatMap((c) => c?.lists ?? []).flatMap((l: Raw) => l?.entries ?? [])) {
    const media = toMedia(entry.media ?? {})
    if (!media.sourceId || !media.title) continue
    const time = (v: unknown) => (typeof v === "number" && v > 0 ? v * 1000 : Date.now())
    const progress = Number.isInteger(entry.progress) && entry.progress > 0 ? Math.min(entry.progress, MAX_COUNT) : 0
    const score = Number.isFinite(entry.score) ? Math.max(0, Math.min(10, Math.round(entry.score))) : 0
    const updatedAt = time(entry.updatedAt)
    // Custom lists repeat entries, so the id decides.
    items.set(`${media.type}${media.sourceId}`, newItem(media.type, {
      ...media, status: STATUS[entry.status] ?? "planned", progress, score, updatedAt,
      notes: typeof entry.notes === "string" ? entry.notes : "", createdAt: Math.min(time(entry.createdAt), updatedAt),
    }))
  }
  return [...items.values()]
}
