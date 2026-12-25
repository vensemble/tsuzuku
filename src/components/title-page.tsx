import { ArrowLeft, ExternalLink, Heart, Minus, Pencil, Plus, RefreshCw, RotateCcw, Trash2 } from "lucide-react"
import { useState } from "react"
import { Busy } from "@/components/busy"
import { Backdrop, Cover, Glow } from "@/components/cover"
import { Facts } from "@/components/discover"
import { ScorePicker } from "@/components/entry-dialog"
import { ItemHistory } from "@/components/item-history"
import { SectionTitle } from "@/components/page-header"
import { ProgressBar, StatusBadge, StatusPicker } from "@/components/status"
import { TagChip } from "@/components/tags"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { getLang, t, type Key } from "@/lib/i18n"
import { otherTitles, titleOf } from "@/lib/titles"
import { cn } from "@/lib/utils"
import { formatLabel, genreLabel, sourceUrl, withStatus, type Change, type Item, type Tag } from "@/lib/vault"

const date = (time: number) => new Date(time).toLocaleDateString(getLang(), { day: "numeric", month: "short", year: "numeric" })

export function TitlePage({ item, tags, onBack, onEdit, onChange, onProgress, onRefresh, onDelete, onRecover, onRestoreVersion }: {
  item: Item
  tags: Tag[]
  onBack: () => void
  onEdit: () => void
  onChange: (next: Item) => void
  onProgress: (by: number) => void
  onRefresh: () => Promise<void>
  /** Moves the title to the trash, or erases it when it is already there. */
  onDelete: () => void
  onRecover: () => void
  onRestoreVersion: (was: Change["was"]) => void
}) {
  const [refreshing, setRefreshing] = useState(false)
  const [full, setFull] = useState(false)
  const mine = tags.filter((tag) => item.tags.includes(tag.id))
  const link = sourceUrl(item)
  const trashed = !!item.deletedAt
  const long = item.synopsis.length > 420
  const facts = ([
    ["format", formatLabel(item)],
    ["year", item.year],
    ["genreList", item.genres.map(genreLabel).join(", ")],
    ["addedOn", date(item.createdAt)],
    ["changedOn", date(item.updatedAt)],
  ] satisfies [Key, string | number][]).filter(([, value]) => value)
  const isAnime = item.type === "anime"
  const name = titleOf(item)
  const other = otherTitles(item)
  const step = t(isAnime ? "nextEpisode" : "nextChapter")
  return (
    <article className="page pb-14">
      <header data-theme="night" className="relative isolate bg-background pt-24 pb-10 text-foreground lg:pt-36 lg:pb-14">
        <Backdrop banner={item.banner} cover={item.cover} />
        <div className="wrap">
          <button onClick={onBack} className="mb-6 flex items-center gap-1.5 rounded font-semibold text-foreground/85 transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
            <ArrowLeft className="size-4.5" /> {t("back")}
          </button>
          <div className="flex flex-col gap-7 sm:flex-row sm:items-end lg:gap-12">
            <Cover morphId={item.id} src={item.cover} title={name} className="w-44 shrink-0 rounded-2xl shadow-2xl shadow-black/60 sm:w-56 lg:w-68" />
            <div className="stagger min-w-0 flex-1">
              <h1 className="text-5xl leading-[0.9] text-balance break-words sm:text-6xl lg:text-7xl">{name}</h1>
              {other && <p className="mt-3 text-foreground/75">{other}</p>}
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-lg">
                <StatusBadge item={item} />
                <Facts media={item} short />
              </div>
              {!trashed && (
                <div className="mt-6 flex max-w-xl flex-wrap items-center gap-x-5 gap-y-4">
                  <span className="flex gap-2">
                    <Button size="lg" disabled={!!item.total && item.progress >= item.total} onClick={() => onProgress(1)}>
                      <Plus /> {step}
                    </Button>
                    <Button variant="secondary" size="icon-lg" aria-label={t("minusOne")} title={t("minusOne")} disabled={!item.progress} onClick={() => onProgress(-1)}>
                      <Minus />
                    </Button>
                  </span>
                  <span className="flex min-w-44 flex-1 items-center gap-4">
                    <ProgressBar item={item} className="flex-1" />
                    <span className="font-display text-3xl leading-none font-bold tabular-nums" data-testid="progress">
                      <span key={item.progress} className="unblur inline-block">{item.progress}</span> <span className="text-foreground/70">/ {item.total || "?"}</span>
                    </span>
                  </span>
                </div>
              )}
              <div className="mt-6 flex flex-wrap gap-2">
                {trashed ? (
                  <>
                    <Button onClick={onRecover}>
                    <RotateCcw /> {t("restore")}
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" className="text-destructive">
                        <Trash2 /> {t("deleteForever")}
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent className="rounded-2xl bg-popover">
                      <AlertDialogHeader>
                        <AlertDialogTitle>{t("deleteTitle", { title: name })}</AlertDialogTitle>
                        <AlertDialogDescription>{t("deleteForeverText")}</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                        <AlertDialogAction variant="destructive" onClick={onDelete}>
                          {t("deleteForever")}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                  </>
                ) : (
                  <>
                    <Button variant="secondary" size="icon" aria-pressed={item.favorite} aria-label={t("favorite")} title={t("favorite")} onClick={() => onChange({ ...item, favorite: !item.favorite })}>
                    <Heart key={String(item.favorite)} className={item.favorite ? "pop fill-primary text-primary" : ""} />
                  </Button>
                  <Button variant="secondary" size="icon" aria-label={t("edit")} title={t("edit")} onClick={onEdit}>
                    <Pencil />
                  </Button>
                  {item.sourceId > 0 && (
                    <Button
                      variant="secondary"
                      size="icon"
                      aria-label={t("refresh")}
                      title={t("refresh")}
                      disabled={refreshing}
                      onClick={async () => {
                        setRefreshing(true)
                        await onRefresh()
                        setRefreshing(false)
                      }}
                    >
                      {refreshing ? <Busy className="scale-75" /> : <RefreshCw />}
                    </Button>
                  )}
                  {link && (
                    <Button variant="secondary" size="icon" asChild>
                      <a href={link} target="_blank" rel="noopener noreferrer" aria-label={t("openAniList")} title={t("openAniList")}>
                        <ExternalLink />
                      </a>
                    </Button>
                  )}
                  <Button variant="secondary" size="icon" aria-label={t("moveToTrash")} title={t("moveToTrash")} onClick={onDelete}>
                    <Trash2 />
                  </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="wrap relative isolate grid items-start gap-x-14 gap-y-10 pt-10 lg:grid-cols-[1fr_22rem]">
        <Glow src={item.cover} className="top-0" />
        <div className="stagger min-w-0 space-y-10">
          <section>
            <SectionTitle>{t("synopsis")}</SectionTitle>
            <p className={cn("max-w-[70ch] text-lg leading-relaxed break-words whitespace-pre-wrap", long && !full && "line-clamp-6", !item.synopsis && "text-muted-foreground")}>{(long && !full ? item.synopsis.replace(/\s+/g, " ") : item.synopsis) || t("noSynopsis")}</p>
            {long && (
              <Button variant="link" className="mt-1 px-0" aria-expanded={full} onClick={() => setFull(!full)}>
                {t(full ? "showLess" : "showMore")}
              </Button>
            )}
          </section>
          {!trashed && item.total > 1 && item.total <= MAX_CELLS && <Parts item={item} onProgress={onProgress} />}
          {item.notes && (
            <section>
              <SectionTitle>{t("notes")}</SectionTitle>
              <p className="max-w-[70ch] leading-relaxed break-words whitespace-pre-wrap">{item.notes}</p>
            </section>
          )}
          <ItemHistory item={item} onRestore={trashed ? undefined : onRestoreVersion} />
        </div>

        <aside className={cn("panel space-y-7 p-5 sm:p-6", trashed && "pointer-events-none opacity-60")} inert={trashed}>
          <section>
            <h2 className="mb-3 text-2xl leading-none">{t("status")}</h2>
            <StatusPicker type={item.type} value={item.status} onChange={(status) => onChange(withStatus(item, status))} />
          </section>
          <section>
            <h2 className="mb-3 flex items-baseline justify-between text-2xl leading-none">
              {t("myScore")} <span className="font-sans text-base font-normal text-muted-foreground">{item.score || t("noScore")}</span>
            </h2>
            <ScorePicker value={item.score} onChange={(score) => onChange({ ...item, score })} />
          </section>
          <dl className="space-y-3 border-t pt-6">
            {facts.map(([label, value]) => (
              <div key={label} className="grid grid-cols-[7.5rem_1fr] gap-3 leading-snug">
                <dt className="text-muted-foreground">{t(label)}</dt>
                <dd className="font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          {mine.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {mine.map((tag) => (
                <TagChip key={tag.id} tag={tag} />
              ))}
            </div>
          )}
        </aside>
      </div>
    </article>
  )
}

/** Longer runs are counted with the buttons: hundreds of cells help nobody. */
const MAX_CELLS = 100

/** Every episode or chapter as a cell. Pressing one marks everything up to it; pressing the last marked one takes it back. */
function Parts({ item, onProgress }: { item: Item; onProgress: (by: number) => void }) {
  const isAnime = item.type === "anime"
  return (
    <section>
      <SectionTitle>{t(isAnime ? "episodes" : "chapters")}</SectionTitle>
      <p className="-mt-2 mb-4 text-muted-foreground">{t("tapEpisode")}</p>
      <div className="cells grid grid-cols-[repeat(auto-fill,minmax(3rem,1fr))] gap-2">
        {Array.from({ length: item.total }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            style={{ transitionDelay: n > item.progress ? "0ms" : `${Math.min(n, 30) * 8}ms` }}
            aria-label={t(isAnime ? "episodeN" : "chapterN", { n })}
            aria-pressed={n <= item.progress}
            onClick={() => onProgress((n === item.progress ? n - 1 : n) - item.progress)}
            className={cn(
              "h-11 rounded-lg font-semibold tabular-nums transition-[background-color,color,scale] duration-200 outline-none active:scale-92 focus-visible:ring-2 focus-visible:ring-ring",
              n <= item.progress ? "bg-primary text-primary-foreground hover:bg-primary/85" : "bg-card text-muted-foreground hover:bg-foreground/15 hover:text-foreground",
            )}
          >
            {n}
          </button>
        ))}
      </div>
    </section>
  )
}
