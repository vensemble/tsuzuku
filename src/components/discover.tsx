import { Check, Plus, RefreshCw, Star } from "lucide-react"
import { useCallback, useEffect, useMemo, useState } from "react"
import { Backdrop, Cover } from "@/components/cover"
import { Deck, useDeck } from "@/components/deck"
import { SectionTitle } from "@/components/page-header"
import { ErrorText } from "@/components/proof-form"
import { TypeSwitch } from "@/components/search-dialog"
import { Button } from "@/components/ui/button"
import { discover, type Media } from "@/lib/anilist"
import { t } from "@/lib/i18n"
import { titleOf } from "@/lib/titles"
import { cn } from "@/lib/utils"
import { formatLabel, genreLabel, type ItemType } from "@/lib/vault"

type Shelves = Awaited<ReturnType<typeof discover>>
type Pick = (media: Media) => void
const has = (known: Set<string>, media: Media) => known.has(`${media.type}${media.sourceId}`)
const blank = (n: number) => Array.from({ length: n }, () => null)

export function useShelves(type: ItemType) {
  const [state, setState] = useState<{ type: ItemType; shelves?: Shelves; error?: string } | null>(null)
  const load = useCallback(() => {
    let current = true
    setState(null)
    discover(type).then(
      (shelves) => current && setState({ type, shelves }),
      (e: Error) => current && setState({ type, error: e.message }),
    )
    return () => void (current = false)
  }, [type])
  useEffect(load, [load])
  return { shelves: state?.type === type ? state.shelves : undefined, error: state?.error, load }
}

export function Discover({ known, onPick }: { known: Set<string>; onPick: Pick }) {
  const [type, setType] = useState<ItemType>("anime")
  const { shelves, error, load } = useShelves(type)
  // The most talked-about titles that have wide artwork.
  const stars = useMemo(() => shelves?.trending.filter((m) => m.banner).slice(0, 7) ?? [], [shelves])
  const deck = useDeck(stars, (m) => m.sourceId)
  const star = deck.current ?? shelves?.trending[0]
  return (
    <div className="page pb-14">
      <section data-theme="night" className="relative isolate flex min-h-[30rem] flex-col justify-end bg-background pt-24 pb-10 text-foreground lg:min-h-[36rem]">
        {star && <Backdrop banner={star.banner} cover={star.cover} />}
        <div className="wrap w-full">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-6">
            <div className="max-w-2xl min-w-0">
              <h1 className="text-2xl leading-none text-primary">{t("discover")}</h1>
              {star && (
                <div key={star.sourceId} className="stagger">
                  <p className="mt-3 line-clamp-3 font-display text-5xl leading-[0.92] font-bold text-balance sm:text-7xl">{titleOf(star)}</p>
                  <Facts media={star} className="mt-4" />
                  <p className="mt-3 line-clamp-3 max-w-xl leading-relaxed text-foreground/85">{star.synopsis}</p>
                  <Button size="lg" variant={has(known, star) ? "secondary" : "default"} className="mt-6" onClick={() => onPick(star)}>
                    {has(known, star) ? <Check /> : <Plus />} {t(has(known, star) ? "inLibrary" : star.type === "anime" ? "addAnime" : "addManga")}
                  </Button>
                </div>
              )}
              {!star && <p className="mt-3 text-foreground/80">{t("discoverText")}</p>}
            </div>
            <TypeSwitch value={type} onChange={setType} />
          </div>
        </div>
        <Deck {...deck} covers={stars.map((m) => ({ cover: m.cover, title: titleOf(m) }))} />
      </section>
      {error ? (
        <div className="wrap mt-10">
          <div className="max-w-md space-y-4">
            <ErrorText>{error}</ErrorText>
            <Button variant="secondary" onClick={load}>
              <RefreshCw /> {t("retry")}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-12 pt-10">
          <Shelf title={t("trending")} list={shelves?.trending} known={known} onPick={onPick} />
          <Shelf title={t("popular")} list={shelves?.popular} known={known} onPick={onPick} />
          <section className="reveal wrap" aria-busy={!shelves}>
            <SectionTitle>{t("top")}</SectionTitle>
            <ol className="stagger grid gap-x-10 md:grid-cols-2 xl:grid-cols-3">
              {(shelves?.top.slice(0, 18) ?? blank(9)).map((media, i) => (
                <li key={media?.sourceId ?? i} className="border-b">
                  {media ? (
                    <button onClick={() => onPick(media)} className="group flex w-full items-center gap-4 rounded-lg py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <span className="w-9 shrink-0 text-right font-display text-4xl leading-none font-bold text-muted-foreground tabular-nums transition-colors group-hover:text-primary">{i + 1}</span>
                      <Cover small src={media.cover} title="" className="w-13 shrink-0 rounded-lg" />
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 leading-snug font-bold">{titleOf(media)}</span>
                        <Facts media={media} short className="mt-0.5 text-sm text-muted-foreground" />
                      </span>
                      {has(known, media) ? <Check className="size-5 text-good" aria-label={t("inLibrary")} /> : <Plus className="size-5 text-muted-foreground transition-colors group-hover:text-primary" aria-label={t("add")} />}
                    </button>
                  ) : (
                    <span className="flex h-[6.375rem] items-center"><span className="h-19 w-13 rounded-lg bg-muted" /></span>
                  )}
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}
    </div>
  )
}

export function Facts({ media, short, className }: { media: Shown; short?: boolean; className?: string }) {
  return (
    <span className={cn("flex flex-wrap items-center gap-x-3 gap-y-1", className)}>
      {media.rating > 0 && (
        <span className="flex items-center gap-1 font-bold tabular-nums" title={t("community")}>
          <Star className="size-4 fill-star text-star" aria-label={t("community")} /> {(media.rating / 10).toFixed(1)}
        </span>
      )}
      {[formatLabel(media), media.year || null, ...(short ? [] : media.genres.slice(0, 3).map(genreLabel))].filter(Boolean).map((x) => (
        <span key={x}>{x}</span>
      ))}
    </span>
  )
}
type Shown = { [K in "type" | "format" | "year" | "genres" | "rating"]: Media[K] }

/** A row of covers that runs to the edge of the screen. */
export function Shelf({ title, list, known, onPick, action }: { title: string; list?: Media[]; known: Set<string>; onPick: Pick; action?: React.ReactNode }) {
  return (
    <section className="reveal" aria-busy={!list}>
      <div className="wrap">
        <SectionTitle action={action}>{title}</SectionTitle>
      </div>
      <ul className="stagger wrap flex gap-5 overflow-x-auto pt-1 pb-4 [scrollbar-width:none]">
        {(list ?? blank(9)).map((media, i) => (
          <li key={media?.sourceId ?? i} className="w-36 shrink-0 sm:w-44">
            {media ? <Tile media={media} have={has(known, media)} onPick={onPick} /> : <span className="block aspect-[2/3] rounded-xl bg-muted" />}
          </li>
        ))}
      </ul>
    </section>
  )
}

function Tile({ media, have, onPick }: { media: Media; have: boolean; onPick: Pick }) {
  return (
    <button onClick={() => onPick(media)} className="group block w-full rounded-xl text-left outline-none focus-visible:ring-3 focus-visible:ring-ring">
      <span className="relative block overflow-hidden rounded-xl">
        <Cover src={media.cover} title={titleOf(media)} imgClass="group-hover:scale-105" />
        <span aria-hidden="true" className="sheen" />
        <span aria-hidden="true" className="absolute inset-0 hidden flex-col justify-end bg-linear-to-t from-black/95 via-black/75 to-black/10 p-3 pb-13 text-left text-white opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100 lg:flex">
          <span className="translate-y-3 transition-transform duration-400 ease-out group-hover:translate-y-0 group-focus-visible:translate-y-0">
            <span className="block text-xs font-semibold">{[formatLabel(media), media.year || null].filter(Boolean).join(" \u00b7 ")}</span>
            <span className="mt-1 line-clamp-5 text-xs leading-snug text-white/85">{media.synopsis}</span>
          </span>
        </span>
        {media.rating > 0 && (
          <span className="absolute top-2 left-2 flex items-center gap-1 rounded-md bg-black/75 px-2 py-0.5 text-sm font-semibold text-white">
            <Star className="size-3.5 fill-[#ffc24d] text-[#ffc24d]" aria-label={t("community")} /> {(media.rating / 10).toFixed(1)}
          </span>
        )}
        <span className={cn("absolute right-2 bottom-2 grid size-9 place-items-center rounded-lg transition-[opacity,translate] duration-300", have ? "bg-black/75 text-[#58d08f]" : "bg-[#ff6b61] text-[#2b0805] lg:translate-y-2 lg:opacity-0 lg:group-hover:translate-y-0 lg:group-hover:opacity-100 lg:group-focus-visible:translate-y-0 lg:group-focus-visible:opacity-100")}>
          {have ? <Check className="size-5" aria-label={t("inLibrary")} /> : <Plus className="size-5" aria-label={t("add")} />}
        </span>
      </span>
      <span className="mt-3 line-clamp-2 leading-snug font-bold transition-colors group-hover:text-primary">{titleOf(media)}</span>
    </button>
  )
}

/** Ten covers standing on their places. */
export function TopTen({ list, known, onPick }: { list?: Media[]; known: Set<string>; onPick: Pick }) {
  return (
    <section className="reveal" aria-busy={!list}>
      <div className="wrap">
        <SectionTitle>{t("topTen")}</SectionTitle>
      </div>
      <ol className="stagger wrap flex gap-4 overflow-x-auto pt-1 pb-4 [scrollbar-width:none]">
        {(list?.slice(0, 10) ?? blank(6)).map((media, i) => (
          <li key={media?.sourceId ?? i} className="flex shrink-0 items-end">
            <span aria-hidden="true" className={cn("place -mr-5 font-display leading-[0.72] font-bold tabular-nums select-none", i === 9 && "tracking-[-0.06em]")}>{i + 1}</span>
            {media ? (
              <button onClick={() => onPick(media)} aria-label={`${i + 1}. ${titleOf(media)}`} title={titleOf(media)} className="group relative block w-32 overflow-hidden rounded-xl shadow-xl shadow-black/40 outline-none focus-visible:ring-3 focus-visible:ring-ring sm:w-38">
                <Cover src={media.cover} title={titleOf(media)} imgClass="group-hover:scale-105" />
                <span aria-hidden="true" className="sheen" />
                {has(known, media) && <Check className="absolute right-2 bottom-2 size-8 rounded-lg bg-black/75 p-1.5 text-[#58d08f]" />}
              </button>
            ) : (
              <span className="block aspect-[2/3] w-32 rounded-xl bg-muted sm:w-38" />
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}
