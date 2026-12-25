import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import en from "@/locales/en"
import uk from "@/locales/uk"
import { fromBase32, toBase32 } from "./base32"
import { fetchUserList, plainText, toMedia } from "./anilist"
import { BadFileError, decryptWithKey, deriveKey, encryptVault, masterKeys, newKdf, newRecoveryCode, parseFile, passwordKey, WrongPasswordError, type Bytes } from "./crypto"
import { masterProblem, strength } from "./password"
import { VaultSession } from "./session"
import * as disk from "./file"
import { setLang, t } from "./i18n"
import { findByName, fold, isCyrillic, loadTitles, otherTitles, titleOf } from "./titles"
import { newTotpSecret, totp, verifyTotp } from "./totp"
import { countMiss, resetAttempts, secondsToWait } from "./attempts"
import { fromExport, merge, toExport } from "./transfer"
import { emptyVault, HISTORY_LIMIT, imageUrl, matches, newItem, parseVault, recordChange, stats, withProgress, withStatus, type Item, type VaultData } from "./vault"

// The real cost (256 MiB) would make every test wait. The browser scenarios run with the real one.
vi.mock("./kdf-cost", () => ({
  KDF_COST: { memoryKiB: 20480, iterations: 1, parallelism: 1 },
}))
setLang("en")

const openVault = async (bytes: Bytes, password: string) => {
  const file = parseFile(bytes)
  return { value: await decryptWithKey(file, (await masterKeys(file, password)).direct) }
}
const newKey = async () => {
  const kdf = newKdf()
  return passwordKey(await deriveKey(PW, kdf), kdf)
}

const PW = "lunar-Cactus-42-river"

const latin1 = (b: Uint8Array) => new TextDecoder("latin1").decode(b)

describe("crypto", () => {
  it("round-trips and leaves nothing readable in the file", async () => {
    const key = await newKey()
    const bytes = await encryptVault({ secret: "hunter2" }, key)
    expect(latin1(bytes)).not.toMatch(/hunter2|secret|argon2|format/i)
    expect((await openVault(bytes, PW)).value).toEqual({ secret: "hunter2" })
    await expect(openVault(bytes, PW + "x")).rejects.toThrow(WrongPasswordError)
  })

  it("detects a change to any part of the file", async () => {
    const key = await newKey()
    const bytes = await encryptVault({ a: 1 }, key)
    // magic, version, memory, iterations, parallelism, salt, iv, ciphertext, tag
    for (const at of [0, 5, 9, 10, 11, 20, 30, 100, bytes.length - 1]) {
      const copy = bytes.slice()
      copy[at] ^= 1
      await expect(openVault(copy, PW), `byte ${at}`).rejects.toThrow()
    }
    await expect(openVault(bytes.slice(0, -1), PW)).rejects.toThrow()
  })

  it("rejects files that are not vaults or ask for extreme KDF settings", () => {
    for (const text of ["", "oops", "{}", "{", "TSUZU", "{\"version\":1}"])
      expect(() => parseFile(new TextEncoder().encode(text)), text).toThrow(BadFileError)
    const file = new Uint8Array(8000)
    file.set([0x4c, 0x41, 0x54, 0x43, 0x48, 2])
    for (const memory of [8, 0xffffffff]) {
      new DataView(file.buffer).setUint32(6, memory)
      file[10] = file[11] = 1
      expect(() => parseFile(file)).toThrow(BadFileError)
    }
  })

  it("hides the amount of data and never repeats an IV", async () => {
    const key = await newKey()
    const a = await encryptVault("x", key)
    const b = await encryptVault("x".repeat(3000), key)
    expect(a.length).toBe(b.length)
    expect(parseFile(a).iv).not.toEqual(parseFile(await encryptVault("x", key)).iv)
  })

  it("gives the page a key it cannot read", async () => {
    for (const key of Object.values(await deriveKey(PW, newKdf()))) {
      expect(key.extractable).toBe(false)
      await expect(crypto.subtle.exportKey("raw", key)).rejects.toThrow()
    }
  })
})

describe("authenticator codes", () => {
  it("matches the RFC 6238 test vectors", async () => {
    const secret = toBase32(new TextEncoder().encode("12345678901234567890"))
    expect(secret).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ")
    for (const [time, code] of [[59, "287082"], [1111111109, "081804"], [1234567890, "005924"], [20000000000, "353130"]] as const)
      expect(await totp(secret, time * 1000)).toBe(code)
  })
  it("allows one step of clock drift and nothing else", async () => {
    const secret = newTotpSecret()
    const now = 1_700_000_000_000
    for (const [drift, ok] of [[0, true], [-30, true], [30, true], [-90, false], [90, false]] as const)
      expect(await verifyTotp(secret, await totp(secret, now + drift * 1000), now), String(drift)).toBe(ok)
    for (const junk of ["", "12345", "abcdef", "1234567"]) expect(await verifyTotp(secret, junk, now)).toBe(false)
  })
  it("round-trips base32 and forgives how people type it", () => {
    for (const n of [1, 5, 20, 32]) {
      const bytes = crypto.getRandomValues(new Uint8Array(n))
      expect(fromBase32(toBase32(bytes))).toEqual(bytes)
    }
    expect(fromBase32("mfrg-g2 1o")).toEqual(fromBase32("MFRGG2IO"))
  })
})

const vault = (...items: Item[]): VaultData => ({ ...emptyVault(), items })

describe("progress and history", () => {
  const show = (patch: Partial<Item> = {}) => newItem("anime", { title: "Show", total: 12, ...patch })

  it("lets the status follow the counter", () => {
    expect(withProgress(show(), 1)).toMatchObject({ progress: 1, status: "watching" })
    expect(withProgress(show(), 12)).toMatchObject({ progress: 12, status: "completed" })
    expect(withProgress(show(), 99).progress).toBe(12)
    expect(withProgress(show(), -3).progress).toBe(0)
    expect(withProgress(show({ status: "completed", progress: 12 }), 11).status).toBe("watching")
    expect(withProgress(show({ status: "dropped" }), 3).status).toBe("dropped")
    expect(withProgress(show({ total: 0 }), 40)).toMatchObject({ progress: 40, status: "watching" })
    expect(withStatus(show(), "completed").progress).toBe(12)
  })

  it("keeps the previous values of changed fields only, newest first, up to the limit", () => {
    let item = show()
    item = recordChange(item, { ...item, score: 8 }, 1000)
    expect(item).toMatchObject({ updatedAt: 1000, history: [{ at: 1000, was: { score: 0 } }] })
    expect(recordChange(item, { ...item, favorite: true }, 2000).history).toHaveLength(1)
    for (let i = 0; i < 40; i++) item = recordChange(item, { ...item, notes: String(i) }, 3000 + i)
    expect(item.history).toHaveLength(HISTORY_LIMIT)
    expect(item.history[0].was).toEqual({ notes: "38" })
    expect(parseVault(JSON.parse(JSON.stringify(vault(item)))).items[0]).toEqual(item)
  })

  it("counts an evening of episodes as one entry", () => {
    const hour = 3600_000
    let item = show({ status: "watching" })
    for (let n = 1; n <= 5; n++) item = recordChange(item, withProgress(item, n), n * 60_000)
    expect(item.history).toEqual([{ at: 60_000, was: { progress: 0 } }])
    item = recordChange(item, withProgress(item, 6), 3 * hour)
    expect(item.history).toHaveLength(2)
  })

  it("adds up the numbers for the stats page", () => {
    const r = stats([show({ progress: 5, score: 8, genres: ["Drama"] }), show({ progress: 2, score: 7, genres: ["Drama", "Action"], status: "dropped" }), newItem("manga", { progress: 30 })])
    expect(r).toMatchObject({ episodes: 7, chapters: 30, mean: 7.5, genres: [["Drama", 2], ["Action", 1]], byStatus: { anime: [0, 1, 0, 1], manga: [0, 1, 0, 0] } })
    expect(r.scores[7]).toBe(1)
  })
})

describe("export and import", () => {
  const show = (patch: Partial<Item> = {}) => newItem("anime", { title: "Show", ...patch })

  it("empties the trash after 30 days", () => {
    const day = 24 * 3600 * 1000
    const trash = [1, 31].map((d) => ({ ...newItem("manga"), deletedAt: Date.now() - d * day }))
    expect(parseVault({ ...emptyVault(), trash }).trash.map((i) => i.id)).toEqual([trash[0].id])
  })

  it("round-trips everything through readable JSON", async () => {
    const tag = { id: "t1", name: "\u0420\u043e\u0431 & <b>", color: 3 }
    const base = show({ tags: ["t1"], notes: 'line\n"quote" \u{1f511}', cover: "https://s4.anilist.co/file/a.jpg", genres: ["Drama"], sourceId: 5, total: 12 })
    const items = [recordChange(base, { ...base, score: 9, status: "watching" }), newItem("manga", { tags: ["t1"], favorite: true, progress: 7 })]
    const data: VaultData = { ...vault(...items), tags: [tag], trash: [{ ...newItem("manga"), deletedAt: Date.now() }], appCodes: { secret: "A".repeat(32), recovery: "B".repeat(52) } }
    const text = await toExport(data)
    expect(text).toContain('  "exportedAt": "20')
    expect(text).not.toContain("A".repeat(32))
    const back = await fromExport(text)
    const strip = (d: VaultData) => ({ ...d, appCodes: null, tags: d.tags.map((x) => x.name), items: d.items.map((i) => ({ ...i, tags: i.tags.map((id) => d.tags.find((x) => x.id === id)!.name) })) })
    expect(strip(back)).toEqual(strip(data))
  })

  it("refuses damaged, edited and foreign files", async () => {
    const text = await toExport(vault(show({ notes: "first" })))
    await expect(fromExport(text.replace("first", "f1rst"))).rejects.toThrow("damaged or edited")
    await expect(fromExport(text.slice(0, -20))).rejects.toThrow(BadFileError)
    for (const junk of ["null", "[]", "{}", '{"format":"other"}']) await expect(fromExport(junk), junk).rejects.toThrow(BadFileError)
  })

  it("merges without losing or duplicating anything", () => {
    const [a, b, c] = ["a", "b", "c"].map((title) => show({ title }))
    const newer = { ...a, progress: 9, updatedAt: a.updatedAt + 5 }
    const older = { ...b, progress: 1, updatedAt: b.updatedAt - 5 }
    const copyOfB = { ...b, id: "other-id" }
    const current = { ...vault(a, b), tags: [{ id: "x", name: "Work", color: 0 }], trash: [{ ...c, deletedAt: 1 }] }
    const r = merge(current, { ...vault(newer, older, copyOfB, { ...c, tags: ["y"] }), tags: [{ id: "y", name: "work", color: 1 }] })
    expect(r).toMatchObject({ added: 1, updated: 1, same: 2 })
    expect(r.data.items.map((i) => i.progress)).toEqual([9, 0, 0])
    expect(r.data.items[0].history[0].was).toEqual({ progress: 0 })
    expect(r.data.items[2].tags).toEqual(["x"])
    expect(r.data.trash).toEqual([])
    expect(r.data.tags).toHaveLength(1)
  })

  it("recognises a title from another list by its AniList id and keeps what only this library has", () => {
    const mine = show({ title: "My name for it", sourceId: 7, progress: 3, notes: "cozy", tags: ["t"], updatedAt: 1000 })
    const current = { ...vault(mine), tags: [{ id: "t", name: "Fun", color: 0 }] }
    const theirs = (patch: Partial<Item>) => vault(show({ sourceId: 7, ...patch }))
    expect(merge(current, theirs({ progress: 8, status: "watching", updatedAt: 500 }))).toMatchObject({ added: 0, updated: 0, same: 1 })
    const r = merge(current, theirs({ progress: 8, status: "watching", updatedAt: 2000 }))
    expect(r).toMatchObject({ added: 0, updated: 1 })
    expect(r.data.items).toHaveLength(1)
    expect(r.data.items[0]).toMatchObject({ id: mine.id, title: "My name for it", notes: "cozy", tags: ["t"], progress: 8, status: "watching" })
    expect(merge(current, vault(newItem("manga", { title: "x", sourceId: 7 }))).added).toBe(1)
  })
})

describe("AniList", () => {
  const raw = (patch: object = {}) => ({
    id: 5, type: "ANIME", title: { romaji: "Sora", english: "Sky", native: null }, coverImage: { extraLarge: "https://s4.anilist.co/file/x/a-1.jpg" },
    bannerImage: null, description: "One.<br><br>\n<i>Two</i> &amp; &#39;three&#39;", averageScore: 81, episodes: 12, seasonYear: 2024, genres: ["Drama"], format: "TV", ...patch,
  })
  const answer = (status: number, body: unknown) => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })))
  afterEach(() => vi.unstubAllGlobals())

  it("rebuilds an answer from known fields", () => {
    expect(toMedia(raw())).toEqual({
      type: "anime", title: "Sky", altTitle: "Sora", sourceId: 5, synopsis: "One.\n\nTwo & 'three'", cover: "https://s4.anilist.co/file/x/a-1.jpg",
      banner: "", genres: ["Drama"], format: "TV", year: 2024, rating: 81, total: 12,
    })
  })
  it("survives nonsense and keeps outside pictures out", () => {
    const m = toMedia({ id: "x", title: null, episodes: -4, averageScore: 900, genres: "no", coverImage: { extraLarge: "https://evil.example/s4.anilist.co/a.jpg" }, bannerImage: "javascript:alert(1)" })
    expect(m).toMatchObject({ sourceId: 0, title: "", total: 0, rating: 0, genres: [], cover: "", banner: "" })
    for (const bad of ["http://s4.anilist.co/a.jpg", "https://s4.anilist.co.evil.com/a.jpg", "https://s4.anilist.co/a.jpg?u=1", "https://s4.anilist.co@evil.com/a"]) expect(imageUrl(bad), bad).toBe("")
    expect(plainText("a <script>alert(1)</script> &lt;b&gt; 1 < 2")).toBe("a alert(1) <b> 1 < 2")
  })
  it("turns a public profile into library items once each", async () => {
    const entry = { status: "CURRENT", score: 8, progress: 4, notes: null, createdAt: 100, updatedAt: 200, media: raw() }
    answer(200, { data: { anime: { lists: [{ entries: [entry] }, { entries: [entry] }] }, manga: { lists: [{ entries: [{ ...entry, status: "PAUSED", score: 0, media: raw({ type: "MANGA", chapters: 90 }) }] }] } } })
    const items = await fetchUserList("someone")
    expect(items).toHaveLength(2)
    expect(items[0]).toMatchObject({ type: "anime", status: "watching", progress: 4, score: 8, updatedAt: 200_000 })
    expect(items[1]).toMatchObject({ type: "manga", total: 90, status: "watching" })
    expect(parseVault(vault(...items)).items).toEqual(items)
  })
  it("explains failures in words", async () => {
    answer(429, {})
    await expect(fetchUserList("a")).rejects.toThrow("minute")
    answer(404, { data: null })
    await expect(fetchUserList("a")).rejects.toThrow("private")
    answer(500, {})
    await expect(fetchUserList("a")).rejects.toThrow("later")
    vi.stubGlobal("fetch", async () => { throw new TypeError("Failed to fetch") })
    await expect(fetchUserList("a")).rejects.toThrow("connection")
  })
  it("sends the question and nothing else", async () => {
    answer(200, { data: {} })
    await fetchUserList("someone")
    const [url, init] = vi.mocked(fetch).mock.calls[0]
    expect(url).toBe("https://graphql.anilist.co")
    expect(init).toMatchObject({ credentials: "omit" })
    expect(Object.keys(JSON.parse(init!.body as string))).toEqual(["query", "variables"])
    expect(JSON.parse(init!.body as string).variables).toEqual({ user: "someone" })
  })
})

describe("Ukrainian names", () => {
  // Attack on Titan, 16498 on AniList.
  const titan = () => newItem("anime", { title: "Attack on Titan", altTitle: "Shingeki no Kyojin", sourceId: 16498 })
  const name = "\u0410\u0442\u0430\u043a\u0430 \u0442\u0438\u0442\u0430\u043d\u0456\u0432"
  beforeEach(loadTitles)
  afterEach(() => setLang("en"))

  it("finds a title by any part of its name, whatever the spelling", () => {
    expect(findByName("anime", name)[0]).toBe(16498)
    expect(findByName("anime", name.toUpperCase().slice(0, 9))).toContain(16498)
    expect(findByName("anime", name.split(" ").reverse().join("  "))).toContain(16498)
    expect(findByName("anime", "  ")).toEqual([])
    expect(findByName("anime", "\u0449\u0449\u0449")).toEqual([])
    expect(findByName("anime", "\u0430").length).toBeLessThanOrEqual(20)
    expect(fold("\u041c'\u044f\u0447-\u0407\u0436\u0430\u043a!")).toBe(fold("\u043c\u2019\u044f\u0447 \u0457\u0436\u0430\u043a"))
    expect(isCyrillic("Titan")).toBe(false)
  })

  it("shows them only in Ukrainian and keeps the original next to them", () => {
    expect(titleOf(titan())).toBe("Attack on Titan")
    setLang("uk")
    expect(titleOf(titan())).toBe(name)
    expect(otherTitles(titan())).toBe("Attack on Titan \u00b7 Shingeki no Kyojin")
    expect(titleOf(newItem("anime", { title: "Home Video" }))).toBe("Home Video")
    expect(titleOf(newItem("manga", { title: "Other", sourceId: 16498 }))).not.toBe(name)
  })

  it("never replaces a name typed in by hand", () => {
    setLang("uk")
    const mine = recordChange(titan(), { ...titan(), title: "AoT" })
    expect(titleOf(mine)).toBe("AoT")
    const [saved] = parseVault(JSON.parse(JSON.stringify({ ...emptyVault(), items: [mine] }))).items
    expect(titleOf(saved)).toBe("AoT")
    // Files from before this flag existed still have the change in their history.
    const { renamed: _, ...old } = mine
    expect(titleOf(parseVault({ ...emptyVault(), items: [old] }).items[0])).toBe("AoT")
  })

  it("finds library titles in both languages", () => {
    for (const q of ["titan", name.toLowerCase(), "kyojin"]) expect(matches(titan(), q, [])).toBe(true)
    expect(matches(titan(), "\u043d\u0430\u0440\u0443\u0442\u043e", [])).toBe(false)
  })

  it("lists clean data", async () => {
    const { default: data } = await import("@/data/titles-uk.json")
    for (const rows of [data.anime, data.manga]) {
      expect(rows.length).toBeGreaterThan(500)
      expect(new Set(rows.map((r) => r[0])).size).toBe(rows.length)
      for (const [id, name] of rows) {
        expect(Number.isInteger(id)).toBe(true)
        expect(name).not.toMatch(/[\u044b\u044d\u0451\u044a]/i)
      }
    }
  })
})

describe("guess limiter", () => {
  it("waits longer after each miss and resets", async () => {
    resetAttempts()
    countMiss(5000)
    expect(secondsToWait(4000)).toBe(0) // The first misses cost nothing, whatever the clock says.
    resetAttempts()
    const waits = Array.from({ length: 12 }, () => (countMiss(0), secondsToWait(0)))
    expect(waits.slice(0, 5)).toEqual([0, 0, 5, 10, 20])
    expect(waits.at(-1)).toBe(300)
    resetAttempts()
    expect(secondsToWait(0)).toBe(0)
  })
})

describe("vault data", () => {
  const vault = (item: object, extra: object = {}) => ({ ...emptyVault(), items: [{ ...newItem("anime"), ...item }], ...extra })

  it("keeps hostile text as plain text", () => {
    for (const text of ["'; DROP TABLE items; --", "<img src=x onerror=alert(1)>", "${7*7}", "__proto__"])
      expect(parseVault(JSON.parse(JSON.stringify(vault({ title: text })))).items[0].title).toBe(text)
  })
  it("refuses wrong types instead of guessing", () => {
    for (const bad of [{ title: { a: 1 } }, { progress: "5" }, { progress: -1 }, { score: 11 }, { status: "paused" }, { type: "script" }, { id: "" }])
      expect(() => parseVault(vault(bad)), JSON.stringify(bad)).toThrow(BadFileError)
    for (const bad of [null, [], "x", { version: 2, items: [] }, { version: 1 }]) expect(() => parseVault(bad)).toThrow(BadFileError)
    const twin = newItem("manga")
    expect(() => parseVault({ ...emptyVault(), items: [twin, twin] })).toThrow(BadFileError)
  })
  it("ignores unknown fields, dangling tags and prototype tricks", () => {
    const raw = JSON.parse('{"version":1,"__proto__":{"admin":true},"items":[],"settings":{"autoLockMinutes":-5}}')
    raw.items = [{ ...newItem("anime"), tags: ["t1", "ghost", "t1"], evil: "x" }]
    raw.tags = [{ id: "t1", name: "Work", color: 99 }]
    const v = parseVault(raw)
    expect(v.items[0].tags).toEqual(["t1"])
    expect(v.items[0]).not.toHaveProperty("evil")
    expect(v.tags[0].color).toBe(0)
    expect(v.settings.autoLockMinutes).toBe(30)
    expect(({} as { admin?: boolean }).admin).toBeUndefined()
  })
  it("opens vaults saved before tags existed", () => {
    const { tags: _, ...old } = newItem("manga")
    expect(parseVault({ version: 1, items: [old] })).toMatchObject({ tags: [], items: [{ tags: [] }] })
  })
  it("finds items by tag name", () => {
    const item = { ...newItem("manga", { tags: ["t"] }), title: "x" }
    expect(matches(item, "fam", [{ id: "t", name: "Family", color: 0 }])).toBe(true)
  })
})

describe("translations", () => {
  it("use the same placeholders in every language, and no Russian-only letters", () => {
    const holes = (v: unknown) => [...new Set(JSON.stringify(v).match(/\{\w+\}/g))].sort()
    for (const key of Object.keys(en) as (keyof typeof en)[]) expect(holes(uk[key]), key).toEqual(holes(en[key]))
    expect(JSON.stringify(uk)).not.toMatch(/[\u044b\u044d\u0451\u044a]/i)
  })
  it("picks plural forms", () => {
    setLang("uk")
    const forms = [1, 3, 12].map((count) => t("errShort", { count }))
    setLang("en")
    expect(new Set(forms).size).toBe(3)
  })
})

describe("password", () => {
  it("scores", () => {
    expect(strength("password123").score).toBe(0)
    expect(strength("aaaaaaaaaaaaaaaaaaaa").score).toBe(0)
    expect(strength("quiet-Lantern-88-meadow").score).toBeGreaterThanOrEqual(3)
    expect(masterProblem("qwerty123456")).not.toBeNull()
    expect(masterProblem(PW)).toBeNull()
  })
})

describe("session", () => {
  let content = new Uint8Array()
  let failWith: string | null = null
  let corrupt = false
  const handle = {
    name: "t.tsuzuku",
    queryPermission: async () => "granted",
    requestPermission: async () => "granted",
    getFile: async () => ({ size: content.length, arrayBuffer: async () => content.slice().buffer }),
    createWritable: async () => {
      if (failWith) throw new DOMException("", failWith)
      let buf = new Uint8Array()
      return { write: async (b: Uint8Array<ArrayBuffer>) => void (buf = b.slice()), close: async () => void (content = corrupt ? buf.slice(1) : buf), abort: async () => {} }
    },
  } as unknown as FileSystemFileHandle

  beforeEach(() => {
    content = new Uint8Array()
    failWith = null
    vi.restoreAllMocks()
    vi.spyOn(disk, "pickNewFile").mockResolvedValue(handle)
    vi.spyOn(disk, "pickExistingFile").mockResolvedValue(handle)
    vi.stubGlobal("window", { showSaveFilePicker: () => {} })
  })
  const add = (s: VaultSession, title: string) =>
    s.mutate((d) => ({ ...d, items: [...d.items, { ...newItem("manga"), title }] }))
  const titles = (s: VaultSession) => s.getState().data?.items.map((i) => i.title)

  async function opened() {
    // canUseDisk is computed on module load, so import a fresh copy with window stubbed
    vi.resetModules()
    const d = await import("./file")
    vi.spyOn(d, "pickNewFile").mockResolvedValue(handle)
    vi.spyOn(d, "pickExistingFile").mockResolvedValue(handle)
    ;(await import("./i18n")).setLang("en")
    const { VaultSession: Fresh } = await import("./session")
    const s = new Fresh() as VaultSession
    ;(await s.create(PW))()
    return { s, Fresh }
  }

  it("persists rapid edits and reopens", async () => {
    const { s, Fresh } = await opened()
    add(s, "a"); add(s, "b"); add(s, "c")
    await s.lock()
    expect(s.getState()).toMatchObject({ status: "locked", data: null, dirty: false })
    const other = new Fresh()
    await other.pick()
    await expect(other.unlock("wrong-password")).rejects.toThrow("Wrong master")
    await other.unlock(PW)
    expect(titles(other as VaultSession)).toEqual(["a", "b", "c"])
  })

  it("keeps unsaved edits (encrypted) across lock when the disk fails", async () => {
    const { s } = await opened()
    failWith = "NotFoundError"
    add(s, "draft")
    await s.lock()
    expect(s.getState()).toMatchObject({ status: "locked", dirty: true, problem: "missing", data: null })
    failWith = null
    await s.unlock(PW)
    expect(titles(s)).toEqual(["draft"])
    await s.retry()
    expect(s.getState()).toMatchObject({ dirty: false, problem: null })
  })

  it("detects a file changed elsewhere instead of overwriting it", async () => {
    const { s, Fresh } = await opened()
    const other = new Fresh() as VaultSession
    await other.pick()
    await other.unlock(PW)
    add(other, "theirs")
    await other.save()
    add(s, "mine")
    await s.save()
    expect(s.getState().problem).toBe("conflict")
    await s.reloadFromDisk()
    expect(titles(s)).toEqual(["theirs"])
  })

  it("creates in order, verifies the file, and unlocks only when told to", async () => {
    const { Fresh } = await opened()
    const s = new Fresh() as VaultSession
    const steps: string[] = []
    const open = await s.create(PW, async (step) => void steps.push(step))
    expect(steps).toEqual(["key", "encrypt", "write", "verify"])
    expect(s.getState().data).toBeNull()
    open()
    expect(s.getState()).toMatchObject({ status: "unlocked", dirty: false })
  })

  it("reports a problem instead of claiming success when the disk returns something else", async () => {
    const { s } = await opened()
    corrupt = true
    add(s, "x")
    await s.save()
    expect(s.getState()).toMatchObject({ dirty: true, problem: "unknown" })
    corrupt = false
    await s.save(true)
    expect(s.getState()).toMatchObject({ dirty: false, problem: null })
  })

  it("never writes a vault that could not be opened again", async () => {
    const { s } = await opened()
    add(s, "good")
    await s.save()
    const before = content
    s.mutate((d) => ({ ...d, items: [...d.items, d.items[0]] }))
    await s.save()
    expect(s.getState()).toMatchObject({ dirty: true, problem: "unknown" })
    expect(content).toBe(before)
    s.mutate((d) => ({ ...d, items: d.items.slice(0, 1) }))
    await s.save()
    expect(s.getState()).toMatchObject({ dirty: false, problem: null })
  })

  it("locks at once even while a backup drive hangs", async () => {
    const { s } = await opened()
    const hung = { kind: "directory", name: "Slow", queryPermission: () => new Promise(() => {}), requestPermission: async () => "granted" }
    vi.spyOn(await import("./file"), "pickFolder").mockResolvedValue(hung as unknown as FileSystemDirectoryHandle)
    void s.chooseBackupFolder()
    await new Promise((r) => setTimeout(r, 20))
    add(s, "x")
    await s.lock()
    expect(s.getState()).toMatchObject({ status: "locked", data: null })
  })

  it("checks the master password without locking", async () => {
    const { s } = await opened()
    await s.verifyPassword(PW)
    await expect(s.verifyPassword("nope")).rejects.toThrow("Wrong master password")
    expect(s.getState().status).toBe("unlocked")
  })

  it("keeps the ten newest backups, spares other files, and opens them with the current key", async () => {
    const files = new Map<string, Uint8Array<ArrayBuffer>>([["photo.jpg", new Uint8Array(3)], ["t-2001-01-01-000000.tsuzuku", new Uint8Array(9)]])
    const fileHandle = (name: string) => ({
      kind: "file", name,
      getFile: async () => ({ size: files.get(name)!.length, arrayBuffer: async () => files.get(name)!.slice().buffer }),
      createWritable: async () => ({ write: async (b: Uint8Array<ArrayBuffer>) => void files.set(name, b.slice()), close: async () => {}, abort: async () => {} }),
    })
    const dir = {
      kind: "directory", name: "Backups", queryPermission: async () => "granted", requestPermission: async () => "granted",
      getFileHandle: async (name: string) => fileHandle(name),
      removeEntry: async (name: string) => void files.delete(name),
      async *values() { for (const name of [...files.keys()]) yield fileHandle(name) },
    } as unknown as FileSystemDirectoryHandle
    const { s } = await opened()
    vi.spyOn(await import("./file"), "pickFolder").mockResolvedValue(dir)
    add(s, "kept")
    await s.save()
    const { writeBackup } = await import("./backup")
    for (let d = 1; d <= 12; d++) await writeBackup(dir, "t.tsuzuku", content, new Date(2020, 0, d))
    await s.chooseBackupFolder()
    expect(s.getState().backup).toMatchObject({ folder: "Backups", ok: true })
    const list = await s.backups()
    // Ten of ours, plus the unreadable one that is not ours to delete.
    expect(list).toHaveLength(11)
    expect(files.has("photo.jpg") && files.has("t-2001-01-01-000000.tsuzuku")).toBe(true)
    expect(Date.now() - list[0].time).toBeLessThan(120_000)
    const copy = await s.openWithCurrentKey(files.get(list[0].name)!)
    expect(copy?.items.map((i) => i.title)).toEqual(["kept"])
    files.clear()
    await s.save()
    expect(await s.backup()).toBe(true)
    expect(files.size).toBe(0)
  })

  describe("two-step sign-in", () => {
    const device = crypto.getRandomValues(new Uint8Array(32))
    async function withPasskey() {
      const { s, Fresh } = await opened()
      const pk = await import("./passkey")
      const use = vi.spyOn(pk, "usePasskeySecret").mockImplementation(async () => device.slice())
      const code = newRecoveryCode()
      add(s, "secret")
      await s.turnOnPasskey({ id: new Uint8Array([1, 2, 3]), salt: new Uint8Array(32), secret: device.slice() }, code)
      await s.lock()
      return { s, Fresh, use, code }
    }

    it("app: asks for a code and keeps the data out of reach until it matches", async () => {
      const { s } = await opened()
      const secret = newTotpSecret()
      const recovery = newRecoveryCode()
      await s.turnOnApp(secret, recovery)
      await s.lock()
      await s.unlock(PW)
      expect(s.getState()).toMatchObject({ status: "locked", asking: "app", data: null })
      await expect(s.prove({ by: "passkey" })).rejects.toThrow()
      await expect(s.prove({ by: "app", code: "000" })).rejects.toThrow("didn't match")
      await s.prove({ by: "app", code: await totp(secret) })
      expect(s.getState()).toMatchObject({ status: "unlocked", asking: null, method: "app" })
      await s.lock()
      await s.unlock(PW)
      await s.prove({ by: "recovery", code: recovery.toLowerCase().replaceAll("-", " ") })
      expect(s.getState().status).toBe("unlocked")
    })

    it("app: five wrong codes mean starting over", async () => {
      const { s } = await opened()
      await s.turnOnApp(newTotpSecret(), newRecoveryCode())
      await s.lock()
      await s.unlock(PW)
      for (let i = 0; i < 5; i++) await expect(s.prove({ by: "app", code: "x" })).rejects.toThrow()
      expect(s.getState()).toMatchObject({ status: "locked", asking: null })
      await expect(s.prove({ by: "app", code: "x" })).rejects.toThrow("master password again")
    })

    it("app: needs a valid code to turn off", async () => {
      const { s } = await opened()
      const secret = newTotpSecret()
      await s.turnOnApp(secret, newRecoveryCode())
      await expect(s.turnOffSecond({ by: "app", code: "1" })).rejects.toThrow()
      expect(s.getState().method).toBe("app")
      await s.turnOffSecond({ by: "app", code: await totp(secret) })
      await s.lock()
      await s.unlock(PW)
      expect(s.getState().status).toBe("unlocked")
    })

    it("passkey: the password alone can't decrypt the file", async () => {
      const { s, use, code } = await withPasskey()
      expect(latin1(content)).toMatch(/^TSUZU\x02/)
      await expect(openVault(content, PW)).rejects.toThrow(WrongPasswordError)

      await s.unlock(PW)
      expect(s.getState()).toMatchObject({ asking: "passkey", data: null })
      use.mockResolvedValueOnce(new Uint8Array(32))
      await expect(s.prove({ by: "passkey" })).rejects.toThrow("Wrong")
      expect(s.getState().asking).toBeNull()

      await s.unlock("not-the-password")
      await expect(s.prove({ by: "passkey" })).rejects.toThrow("Wrong")
      await s.unlock("not-the-password")
      await expect(s.prove({ by: "recovery", code })).rejects.toThrow("Wrong")

      await s.unlock(PW)
      await s.prove({ by: "passkey" })
      expect(titles(s)).toEqual(["secret"])
      await s.lock()
      await s.unlock(PW)
      await s.prove({ by: "recovery", code })
      expect(titles(s)).toEqual(["secret"])
    })

    it("passkey: edits keep the protection, and turning it off returns to the password", async () => {
      const { s } = await withPasskey()
      await s.unlock(PW)
      await s.prove({ by: "passkey" })
      add(s, "more")
      await s.save()
      expect(content[5]).toBe(2)
      await s.turnOffSecond({ by: "passkey" })
      await s.save()
      expect(content[5]).toBe(1)
      await s.lock()
      await s.unlock(PW)
      expect(titles(s)).toEqual(["secret", "more"])
    })

    it("passkey: detects a change to any part of the header", async () => {
      const { s } = await withPasskey()
      const good = content
      // passkey salt, both slots, id length, id, iv
      for (const at of [30, 70, 130, 181, 183, 190]) {
        content = good.slice()
        content[at] ^= 1
        await expect(s.unlock(PW).then(() => s.prove({ by: "passkey" })), `byte ${at}`).rejects.toThrow()
      }
    })

    it("refuses damaged two-step data instead of treating it as off", () => {
      for (const appCodes of [{}, "x", { secret: "AAAA", recovery: "" }]) expect(() => parseVault({ ...emptyVault(), appCodes })).toThrow(BadFileError)
    })
  })

  it("has no way to change the master password", () => {
    expect("changePassword" in VaultSession.prototype).toBe(false)
  })
})
