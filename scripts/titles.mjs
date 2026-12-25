/**
 * Rebuilds src/data/titles-uk.json: Ukrainian names of the most popular titles, by AniList id and in order of popularity.
 * Ids come from AniList, names from Hikka (https://hikka.io). It runs by hand, a few times a year: npm run titles
 * The app only reads the finished file, so a visitor's browser never contacts Hikka.
 */
import { writeFileSync } from "node:fs"

const COUNT = { ANIME: 2500, MANGA: 1500 }
const wait = (ms) => new Promise((done) => setTimeout(done, ms))

async function post(url, body) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body) })
    if (response.ok) return response.json()
    if (response.status !== 429 && response.status < 500) throw new Error(`${url}: ${response.status}`)
    await wait((Number(response.headers.get("retry-after")) || 20) * 1000)
  }
  throw new Error(`${url}: too many failures`)
}

/** Ukrainian names only: other languages in Cyrillic have letters that Ukrainian does not. */
const ukrainian = (name) => typeof name === "string" && /[\u0400-\u04ff]/.test(name) && !/[\u044b\u044d\u0451\u044a]/i.test(name)
const clean = (name) => name.replace(/\s+/g, " ").trim().slice(0, 200)

const result = {}
for (const [type, count] of Object.entries(COUNT)) {
  const ids = []
  for (let page = 1; page <= count / 50; page++) {
    const { data } = await post("https://graphql.anilist.co", { query: `{Page(page:${page},perPage:50){media(type:${type},sort:POPULARITY_DESC,isAdult:false){id idMal}}}` })
    ids.push(...data.Page.media.filter((m) => m.idMal))
    await wait(2100) // AniList allows 30 requests a minute.
  }
  const names = new Map()
  // AniList files novels under manga; Hikka keeps them apart.
  for (const kind of type === "ANIME" ? ["anime"] : ["novel", "manga"]) {
    for (let i = 0; i < ids.length; i += 500) {
      const found = await post(`https://api.hikka.io/integrations/mal/${kind}`, { mal_ids: ids.slice(i, i + 500).map((m) => m.idMal) })
      for (const x of found) {
        if (!x || !ukrainian(x.title_ua)) continue
        names.set(x.mal_id, clean(x.title_ua))
      }
      await wait(1000)
    }
  }
  result[type.toLowerCase()] = ids.filter((m) => names.has(m.idMal)).map((m) => [m.id, names.get(m.idMal)])
  console.log(type, "asked", ids.length, "named", result[type.toLowerCase()].length)
}
const lines = (list) => `[\n${list.map((x) => JSON.stringify(x)).join(",\n")}\n]`
writeFileSync(new URL("../src/data/titles-uk.json", import.meta.url), `{\n"anime": ${lines(result.anime)},\n"manga": ${lines(result.manga)}\n}\n`)
