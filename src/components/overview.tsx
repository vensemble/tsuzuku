import { BarChart3, Check, Download, Heart, Plus, RefreshCw, ShieldCheck, Trash2, X } from "lucide-react"
import { useMemo, useState } from "react"
import { Busy } from "@/components/busy"
import { CountUp } from "@/components/count-up"
import { Cover } from "@/components/cover"
import { Glyph } from "@/components/logo"
import { PageHeader } from "@/components/page-header"
import { Poster } from "@/components/poster-grid"
import { Sky } from "@/components/sky"
import { ProgressBar, STATUS_ICONS, statusColor } from "@/components/status"
import { TagDot } from "@/components/tags"
import { Button } from "@/components/ui/button"
import { CHECKS, lastResults, runChecks } from "@/lib/checks"
import { t } from "@/lib/i18n"
import { progressText, STATUSES, statusLabel, TYPES, type Item, type ItemType, type Status, type VaultData } from "@/lib/vault"

type Target = "favorite" | "stats" | "trash" | "discover" | "settings" | ItemType | `tag:${string}`

export function Overview({ data, onOpen, onView, onAdd, onPlus, onNewTag }: {
  data: VaultData
  onOpen: (id: string) => void
  onView: (view: Target, status?: Status) => void
  onAdd: () => void
  onPlus: (item: Item) => void
  onNewTag: () => void
}) {
  const { items, tags } = data
  const latest = useMemo(() => [...items].sort((a, b) => b.updatedAt - a.updatedAt), [items])
  const running = latest.filter((i) => i.status === "watching")
  const [first, ...rest] = running
  const recent = latest.filter((i) => i.status !== "watching").slice(0, 6)
  const count = (type: ItemType, status?: Status) => items.reduce((n, i) => n + Number(i.type === type && (!status || i.status === status)), 0)
  return (
    <div className="page mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <PageHeader title={t("overview")} text={t("itemsCount", { count: items.length })}>
        <Button onClick={onAdd}>
          <Plus /> {t("addTitle")}
        </Button>
      </PageHeader>

      {first ? <Hero item={first} onOpen={onOpen} onPlus={onPlus} /> : <Empty fresh={!items.length} onAdd={onAdd} onView={onView} />}

      {rest.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl">{t("upNext")}</h2>
          <ul className="stagger -mx-4 flex gap-4 overflow-x-auto px-4 pt-1 pb-4 sm:-mx-6 sm:px-6">
            {rest.slice(0, 14).map((item) => (
              <li key={item.id} className="w-36 shrink-0 sm:w-40">
                <Poster item={item} onOpen={onOpen} onPlus={onPlus} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="stagger grid gap-5 md:grid-cols-2">
        {TYPES.map((type) => (
          <section key={type} className="panel relative overflow-hidden rounded-2xl p-5">
            <Glyph name={type} className="absolute top-4 right-5 h-9 opacity-10" />
            <button onClick={() => onView(type)} className="rounded text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <h2 className="text-lg">{t(type)}</h2>
              <span className="font-display text-4xl"><CountUp value={count(type)} /></span>
            </button>
            <ul className="mt-4 grid grid-cols-2 gap-2 text-sm">
              {STATUSES.map((status) => {
                const Icon = STATUS_ICONS[status]
                return (
                  <li key={status}>
                    <button onClick={() => onView(type, status)} className="flex w-full items-center gap-2 rounded-lg bg-muted px-3 py-2 text-left transition-colors outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring">
                      <Icon className="size-4 shrink-0" style={{ color: statusColor(status) }} />
                      <span className="min-w-0 flex-1 leading-tight">{t(statusLabel(type, status))}</span>
                      <span className="font-bold tabular-nums">{count(type, status)}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>

      {recent.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl">{t("recent")}</h2>
          <ul className="stagger grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {recent.map((item) => (
              <li key={item.id}>
                <button onClick={() => onOpen(item.id)} className="panel lift flex w-full items-center gap-4 rounded-xl p-2.5 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring">
                  <Cover src={item.cover} title={item.title} className="w-12 shrink-0 rounded-md text-[0]" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{item.title}</span>
                    <span className="block truncate text-sm text-muted-foreground">{t(statusLabel(item.type, item.status))}, {progressText(item)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="stagger grid gap-5 md:grid-cols-2">
        <section className="panel rounded-2xl p-5">
          <div className="flex items-center">
            <h2 className="flex-1 text-lg">{t("tags")}</h2>
            <Button size="icon-sm" variant="ghost" aria-label={t("newTag")} onClick={onNewTag}>
              <Plus />
            </Button>
          </div>
          {tags.length ? (
            <div className="stagger mt-3 flex flex-wrap gap-2">
              {tags.map((tag) => (
                <button key={tag.id} onClick={() => onView(`tag:${tag.id}`)} className="sticker flex max-w-full items-center gap-2 px-3 py-1 text-sm transition-[scale,background-color] duration-200 outline-none hover:scale-105 hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring">
                  <TagDot tag={tag} />
                  <span className="truncate">{tag.name}</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("tagsEmpty")}</p>
          )}
          <div className="mt-5 grid grid-cols-3 gap-2 border-t pt-4 md:hidden">
            {([["favorite", "favorites", Heart], ["stats", "stats", BarChart3], ["trash", "trash", Trash2]] as const).map(([view, label, Icon]) => (
              <button key={view} onClick={() => onView(view)} className="flex flex-col items-center gap-1.5 rounded-lg py-2 text-sm">
                <Icon className="size-5" /> {t(label)}
              </button>
            ))}
          </div>
        </section>
        <Privacy />
      </div>
    </div>
  )
}

/** The title you touched last, as a manga splash panel. */
function Hero({ item, onOpen, onPlus }: { item: Item; onOpen: (id: string) => void; onPlus: (item: Item) => void }) {
  return (
    <section key={item.id} className="rise panel relative isolate overflow-hidden rounded-2xl bg-primary">
      {item.banner && <img src={item.banner} alt="" referrerPolicy="no-referrer" className="arrive absolute inset-0 -z-20 size-full object-cover" />}
      <div aria-hidden="true" className="speed absolute inset-0 -z-10" />
      <div className="flex items-end gap-5 pt-24 sm:gap-7 sm:pt-28">
        <div className="relative flex min-w-0 flex-1 items-center gap-5 border-t-2 border-ink bg-card p-4 sm:mr-10 sm:rounded-tr-2xl sm:border-r-2 sm:p-6">
          <button onClick={() => onOpen(item.id)} aria-label={item.title} className="lift -mt-24 hidden w-32 shrink-0 self-end overflow-hidden rounded-lg border-2 border-ink shadow-[3px_4px_0_var(--shadow)] outline-none focus-visible:ring-3 focus-visible:ring-ring sm:block">
            <Cover src={item.cover} title={item.title} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted-foreground">{t("continueNow")}</p>
            <button onClick={() => onOpen(item.id)} className="mt-1 max-w-full rounded text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <h2 className="line-clamp-2 text-xl leading-tight sm:text-2xl">{item.title}</h2>
            </button>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Button onClick={() => onPlus(item)} aria-label={t("plusOne", { title: item.title })}>
                <Plus /> {t(item.type === "anime" ? "nextEpisode" : "nextChapter")}
              </Button>
              <span className="flex min-w-40 flex-1 items-center gap-3 text-sm font-bold tabular-nums">
                <ProgressBar item={item} className="h-3 max-w-72 flex-1" /> {progressText(item)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function Empty({ fresh, onAdd, onView }: { fresh: boolean; onAdd: () => void; onView: (view: Target) => void }) {
  return (
    <section className="rise panel relative isolate overflow-hidden rounded-2xl px-6 py-14 sm:px-10 sm:py-20">
      <Sky />
      <div className="max-w-md rounded-xl border-2 border-ink bg-card p-6 shadow-[4px_5px_0_var(--shadow)]">
        <h2 className="text-2xl leading-tight text-balance">{t(fresh ? "emptyHome" : "nothingRunning")}</h2>
        <p className="mt-3 leading-relaxed text-pretty text-muted-foreground">{t(fresh ? "emptyHomeText" : "nothingRunningText")}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {fresh ? (
            <>
              <Button onClick={onAdd}>
                <Plus /> {t("addTitle")}
              </Button>
              <Button variant="secondary" onClick={() => onView("settings")}>
                <Download /> {t("fromAniList")}
              </Button>
            </>
          ) : (
            <Button variant="secondary" onClick={() => onView("discover")}>{t("discover")}</Button>
          )}
        </div>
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
    <section className="panel rounded-2xl p-5">
      <h2 className="flex items-center gap-2 text-lg">
        <ShieldCheck className="size-5 text-good" />
        <span className="flex-1">{t("privacyTitle")}</span>
        <Button variant="ghost" size="icon-sm" aria-label={t("checkAgain")} title={t("checkAgain")} disabled={running} onClick={again}>
          {running ? <Busy className="scale-75" /> : <RefreshCw />}
        </Button>
      </h2>
      <ul className="mt-3 space-y-2 text-sm">
        {CHECKS.map(({ id, label }) => (
          <li key={id} className="flex items-start gap-2.5">
            {results[id] ? (
              <Check className="draw mt-0.5 size-4 shrink-0 text-good" />
            ) : results[id] === false ? (
              <X className="mt-0.5 size-4 shrink-0 text-destructive" />
            ) : (
              <span className="mx-1 mt-1.5 size-2 shrink-0 rounded-full bg-muted-foreground/50" />
            )}
            {t(label)}
          </li>
        ))}
      </ul>
      <p className="mt-4 border-t pt-3 text-xs leading-relaxed text-muted-foreground">{t("anilistNote")}</p>
    </section>
  )
}
