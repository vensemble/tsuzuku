import { BarChart3, Check, Download, Heart, Plus, RefreshCw, Trash2, X } from "lucide-react"
import { useMemo, useState } from "react"
import { Busy } from "@/components/busy"
import { CountUp } from "@/components/count-up"
import { Backdrop, Cover } from "@/components/cover"
import { Deck, useDeck } from "@/components/deck"
import { Facts, Shelf, TopTen, useShelves } from "@/components/discover"
import { MoreLink, SectionTitle } from "@/components/page-header"
import { ProgressBar, STATUS_ICONS, statusColor } from "@/components/status"
import { TagDot } from "@/components/tags"
import { Button } from "@/components/ui/button"
import type { Media } from "@/lib/anilist"
import { CHECKS, lastResults, runChecks } from "@/lib/checks"
import { getLang, t } from "@/lib/i18n"
import { titleOf } from "@/lib/titles"
import { progressText, STATUSES, statusLabel, TYPES, type Item, type ItemType, type Status, type VaultData } from "@/lib/vault"

type Target = "favorite" | "stats" | "trash" | "discover" | "settings" | ItemType | `tag:${string}`
type OnView = (view: Target, status?: Status) => void

export function Overview({ data, known, onOpen, onView, onAdd, onPick, onPlus, onNewTag }: {
  data: VaultData
  known: Set<string>
  onOpen: (id: string) => void
  onView: OnView
  onAdd: () => void
  onPick: (media: Media) => void
  onPlus: (item: Item) => void
  onNewTag: () => void
}) {
  const { items, tags } = data
  const latest = useMemo(() => [...items].sort((a, b) => b.updatedAt - a.updatedAt), [items])
  const running = latest.filter((i) => i.status === "watching")
  const stage = running.slice(0, 7)
  const deck = useDeck(stage, (i) => i.id)
  const first = deck.current
  const rest = running.filter((i) => i !== first)
  const recent = latest.filter((i) => i !== first).slice(0, 6)
  const { shelves, error } = useShelves("anime")
  return (
    <div className="page pb-14">
      <h1 className="sr-only">{t("overview")}</h1>
      {first ? <Hero item={first} onOpen={onOpen} onPlus={onPlus}>
        <Deck {...deck} covers={stage.map((i) => ({ cover: i.cover, title: titleOf(i) }))} />
      </Hero> : <Empty fresh={!items.length} art={shelves?.popular.find((m) => m.banner)} onAdd={onAdd} onView={onView} />}

      <div className="space-y-14 pt-10">
        {rest.length > 0 && (
          <section className="reveal wrap">
            <SectionTitle action={rest.length > 8 && <MoreLink onClick={() => onView("anime", "watching")}>{t("showAll")}</MoreLink>}>{t("upNext")}</SectionTitle>
            <ul className="stagger grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {rest.slice(0, 8).map((item) => (
                <li key={item.id}>
                  <WideCard item={item} onOpen={onOpen} onPlus={onPlus} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {!error && <Shelf title={t("trending")} list={shelves?.trending} known={known} onPick={onPick} action={<MoreLink onClick={() => onView("discover")}>{t("showAll")}</MoreLink>} />}

        {!error && <TopTen list={shelves?.top} known={known} onPick={onPick} />}

        <div className="reveal wrap grid gap-x-12 gap-y-14 lg:grid-cols-[1.25fr_1fr]">
          {recent.length > 0 && (
            <section>
              <SectionTitle>{t("recent")}</SectionTitle>
              <ul className="stagger panel divide-y overflow-hidden">
                {recent.map((item) => (
                  <li key={item.id}>
                    <button onClick={() => onOpen(item.id)} className="group flex w-full items-center gap-4 p-3 text-left transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
                      <Cover small src={item.cover} title="" className="w-11 shrink-0 rounded-md" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold">{titleOf(item)}</span>
                        <span className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-muted-foreground">
                          <Dot status={item.status} /> {t(statusLabel(item.type, item.status))}, {progressText(item)}
                        </span>
                      </span>
                      <time className="shrink-0 pr-1 text-sm text-muted-foreground tabular-nums">{new Date(item.updatedAt).toLocaleDateString(getLang(), { day: "numeric", month: "short" })}</time>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <Shelves items={items} onView={onView} />
        </div>

        <div className="reveal wrap grid gap-x-12 gap-y-14 lg:grid-cols-[1.25fr_1fr]">
          <section>
            <SectionTitle
              action={
                <Button size="sm" variant="ghost" aria-label={t("newTag")} onClick={onNewTag}>
                  <Plus /> {t("newTag")}
                </Button>
              }
            >
              {t("tags")}
            </SectionTitle>
            {tags.length ? (
              <div className="stagger flex flex-wrap gap-2.5">
                {tags.map((tag) => (
                  <button key={tag.id} onClick={() => onView(`tag:${tag.id}`)} className="flex max-w-full items-center gap-2.5 rounded-lg bg-secondary px-4 py-2 font-semibold transition-colors outline-none hover:bg-foreground/18 focus-visible:ring-2 focus-visible:ring-ring">
                    <TagDot tag={tag} />
                    <span className="truncate">{tag.name}</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="leading-relaxed text-muted-foreground">{t("tagsEmpty")}</p>
            )}
            <div className="mt-8 grid grid-cols-3 gap-2.5 lg:hidden">
              {([["favorite", "favorites", Heart], ["stats", "stats", BarChart3], ["trash", "trash", Trash2]] as const).map(([view, label, Icon]) => (
                <button key={view} onClick={() => onView(view)} className="panel flex flex-col items-center gap-2 py-4 text-sm font-semibold">
                  <Icon className="size-5 text-primary" /> {t(label)}
                </button>
              ))}
            </div>
          </section>
          <Privacy />
        </div>
      </div>
    </div>
  )
}

const Dot = ({ status }: { status: Status }) => <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: statusColor(status) }} />

/** The title you touched last, on its own artwork. */
function Hero({ item, onOpen, onPlus, children }: { item: Item; onOpen: (id: string) => void; onPlus: (item: Item) => void; children: React.ReactNode }) {
  const name = titleOf(item)
  return (
    <section data-theme="night" className="relative isolate flex min-h-[34rem] flex-col justify-end bg-background pt-24 pb-10 text-foreground lg:min-h-[min(44rem,82dvh)]">
      <Backdrop banner={item.banner} cover={item.cover} />
      <div className="wrap flex w-full items-end justify-between gap-12">
        <div key={item.id} className="stagger max-w-3xl min-w-0 flex-1">
          <p className="text-lg font-semibold text-foreground/90">{t("continueNow")}</p>
          <button onClick={() => onOpen(item.id)} className="mt-2 max-w-full rounded text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <h2 className="line-clamp-3 text-6xl leading-[0.9] text-balance sm:text-7xl lg:text-8xl">{name}</h2>
          </button>
          <Facts media={item} className="mt-5 text-lg" />
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-4">
            <Button size="lg" onClick={() => onPlus(item)} aria-label={t("plusOne", { title: titleOf(item) })}>
              <Plus /> {t(item.type === "anime" ? "nextEpisode" : "nextChapter")}
            </Button>
            <span className="flex min-w-52 flex-1 items-center gap-4 text-lg font-bold tabular-nums">
              <ProgressBar item={item} className="max-w-64 flex-1" /> {progressText(item)}
            </span>
          </div>
        </div>
        <button key={`cover ${item.id}`} onClick={() => onOpen(item.id)} aria-label={name} className="rise group hidden w-60 shrink-0 overflow-hidden rounded-2xl shadow-2xl shadow-black/60 outline-none focus-visible:ring-3 focus-visible:ring-ring lg:block xl:w-68">
          <Cover morphId={item.id} src={item.cover} title={name} imgClass="group-hover:scale-104" />
        </button>
      </div>
      {children}
    </section>
  )
}

function WideCard({ item, onOpen, onPlus }: { item: Item; onOpen: (id: string) => void; onPlus: (item: Item) => void }) {
  return (
    <article className="group relative overflow-hidden rounded-xl bg-card transition-[translate,box-shadow] duration-300 ease-out hover:-translate-y-1 hover:shadow-xl hover:shadow-black/30">
      <button onClick={() => onOpen(item.id)} className="block w-full rounded-xl text-left outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset">
        <Cover src={item.banner || item.cover} title="" className="aspect-[16/9]" imgClass="object-[50%_28%] group-hover:scale-105" />
        <span className="flex items-center gap-3 p-4 pt-3.5">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-lg leading-tight font-bold transition-colors group-hover:text-primary">{titleOf(item)}</span>
            <span className="mt-2 flex items-center gap-3 text-sm text-muted-foreground tabular-nums">
              <ProgressBar item={item} className="flex-1" /> {progressText(item)}
            </span>
          </span>
          <span className="size-10 shrink-0" />
        </span>
      </button>
      <Button size="icon" variant="secondary" className="absolute right-4 bottom-4 hover:bg-primary hover:text-primary-foreground" aria-label={t("plusOne", { title: titleOf(item) })} title={t(item.type === "anime" ? "nextEpisode" : "nextChapter")} onClick={() => onPlus(item)}>
        <Plus className="size-5" />
      </Button>
    </article>
  )
}

function Empty({ fresh, art, onAdd, onView }: { fresh: boolean; art?: Media; onAdd: () => void; onView: OnView }) {
  return (
    <section data-theme="night" className="relative isolate flex min-h-[34rem] flex-col justify-end bg-background pt-24 pb-14 text-foreground lg:min-h-[min(44rem,82dvh)]">
      {art && <Backdrop banner={art.banner} cover={art.cover} />}
      <div className="wrap w-full">
        <div className="stagger max-w-2xl">
          <h2 className="text-6xl leading-[0.9] text-balance sm:text-8xl">{t(fresh ? "emptyHome" : "nothingRunning")}</h2>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-pretty text-foreground/85">{t(fresh ? "emptyHomeText" : "nothingRunningText")}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            {fresh ? (
              <>
                <Button size="lg" onClick={onAdd}>
                  <Plus /> {t("addTitle")}
                </Button>
                <Button size="lg" variant="secondary" onClick={() => onView("settings")}>
                  <Download /> {t("fromAniList")}
                </Button>
              </>
            ) : (
              <Button size="lg" onClick={() => onView("discover")}>{t("discover")}</Button>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

function Shelves({ items, onView }: { items: Item[]; onView: OnView }) {
  const count = (type: ItemType, status?: Status) => items.reduce((n, i) => n + Number(i.type === type && (!status || i.status === status)), 0)
  return (
    <section>
      <SectionTitle>{t("shelves")}</SectionTitle>
      <div className="grid grid-cols-2 gap-5">
        {TYPES.map((type) => (
          <div key={type} className="panel p-5">
            <button onClick={() => onView(type)} className="group rounded text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="block font-display text-6xl leading-[0.85] font-bold tabular-nums">
                <CountUp value={count(type)} />
              </span>
              <span className="mt-1.5 block font-semibold text-muted-foreground transition-colors group-hover:text-primary">{t(type)}</span>
            </button>
            <ul className="-mx-2 mt-4">
              {STATUSES.map((status) => {
                const Icon = STATUS_ICONS[status]
                return (
                  <li key={status}>
                    <button onClick={() => onView(type, status)} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left leading-tight transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
                      <Icon className="size-4.5 shrink-0" style={{ color: statusColor(status) }} />
                      <span className="min-w-0 flex-1">{t(statusLabel(type, status))}</span>
                      <span className="font-bold tabular-nums">{count(type, status)}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}

/** The same live checks that run on entry, with the option to repeat them. */
function Privacy() {
  const [results, setResults] = useState(lastResults)
  const [running, setRunning] = useState(false)
  const again = async () => {
    setRunning(true)
    await runChecks(120, setResults)
    setRunning(false)
  }
  return (
    <section>
      <SectionTitle
        action={
          <Button variant="ghost" size="icon-sm" aria-label={t("checkAgain")} title={t("checkAgain")} disabled={running} onClick={again}>
            {running ? <Busy className="scale-75" /> : <RefreshCw />}
          </Button>
        }
      >
        {t("privacyTitle")}
      </SectionTitle>
      <ul className="space-y-2.5">
        {CHECKS.map(({ id, label }) => (
          <li key={id} className="flex items-start gap-3">
            {results[id] ? (
              <Check className="draw mt-0.5 size-5 shrink-0 text-good" />
            ) : results[id] === false ? (
              <X className="mt-0.5 size-5 shrink-0 text-destructive" />
            ) : (
              <span className="mx-1.5 mt-2 size-2 shrink-0 rounded-full bg-muted-foreground/50" />
            )}
            {t(label)}
          </li>
        ))}
      </ul>
      <p className="mt-5 text-sm leading-relaxed text-muted-foreground">{t("anilistNote")}</p>
    </section>
  )
}
