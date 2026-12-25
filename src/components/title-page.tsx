import { ArrowLeft, ExternalLink, Heart, Minus, Pencil, Plus, RefreshCw, RotateCcw, Star, Trash2 } from "lucide-react"
import { useState } from "react"
import { Busy } from "@/components/busy"
import { Cover } from "@/components/cover"
import { ScorePicker } from "@/components/entry-dialog"
import { ItemHistory } from "@/components/item-history"
import { ProgressBar, StatusBadge, StatusPicker } from "@/components/status"
import { TagChip } from "@/components/tags"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { getLang, t } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { formatLabel, genreLabel, sourceUrl, withStatus, type Change, type Item, type Tag } from "@/lib/vault"

const date = (time: number) => new Date(time).toLocaleDateString(getLang(), { day: "numeric", month: "long", year: "numeric" })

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
  return (
    <article className="page pb-10">
      <div className="relative h-48 overflow-hidden border-b-2 border-ink bg-primary sm:h-64">
        {item.banner || item.cover ? (
          <img key={item.banner || item.cover} src={item.banner || item.cover} alt="" referrerPolicy="no-referrer" className={cn("arrive size-full object-cover", !item.banner && "scale-110 object-[50%_25%] blur-sm")} />
        ) : (
          <div aria-hidden="true" className="speed size-full" />
        )}
        <Button variant="secondary" size="sm" className="absolute top-4 left-4" onClick={onBack}>
          <ArrowLeft /> {t("back")}
        </Button>
      </div>
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="relative -mt-20 flex flex-col gap-5 sm:-mt-24 sm:flex-row sm:gap-7">
          <div className="rise w-36 shrink-0 self-start overflow-hidden rounded-xl border-2 border-ink shadow-[5px_6px_0_var(--shadow)] sm:w-56">
            <Cover src={item.cover} title={item.title} />
          </div>
          <div className="stagger min-w-0 flex-1 sm:pt-28">
            <h1 className="text-2xl leading-tight break-words sm:text-3xl">{item.title}</h1>
            {item.altTitle && <p className="mt-1.5 text-sm text-muted-foreground">{item.altTitle}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <StatusBadge item={item} />
              <span className="text-sm">{[formatLabel(item), item.year || null].filter(Boolean).join(" \u00b7 ")}</span>
              {item.rating > 0 && (
                <span className="flex items-center gap-1 text-sm font-bold" title={t("community")}>
                  <Star className="size-4 fill-sun text-ink" aria-label={t("community")} /> {(item.rating / 10).toFixed(1)}
                </span>
              )}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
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
                    <AlertDialogContent className="rounded-2xl bg-card">
                      <AlertDialogHeader>
                        <AlertDialogTitle>{t("deleteTitle", { title: item.title })}</AlertDialogTitle>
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

        <div className="stagger mt-8 grid items-start gap-5 lg:grid-cols-[1fr_21rem]">
          <div className="stagger space-y-5">
            <section className="panel rounded-2xl p-5 sm:p-6">
              <h2 className="text-lg">{t("synopsis")}</h2>
              <p className={cn("mt-3 leading-relaxed break-words whitespace-pre-wrap", long && !full && "line-clamp-6", !item.synopsis && "text-muted-foreground")}>{item.synopsis || t("noSynopsis")}</p>
              {long && (
                <Button variant="link" className="mt-2 px-0" aria-expanded={full} onClick={() => setFull(!full)}>
                  {t(full ? "showLess" : "showMore")}
                </Button>
              )}
              {item.genres.length > 0 && (
                <ul className="mt-5 flex flex-wrap gap-2">
                  {item.genres.map((genre) => (
                    <li key={genre} className="rounded-full bg-muted px-3 py-1 text-sm">
                      {genreLabel(genre)}
                    </li>
                  ))}
                </ul>
              )}
            </section>
            {item.notes && (
              <section className="panel rounded-2xl p-5 sm:p-6">
                <h2 className="text-lg">{t("notes")}</h2>
                <p className="mt-3 leading-relaxed break-words whitespace-pre-wrap">{item.notes}</p>
              </section>
            )}
            <ItemHistory item={item} onRestore={trashed ? undefined : onRestoreVersion} />
          </div>

          <aside className={cn("stagger space-y-5", trashed && "pointer-events-none opacity-60")} inert={trashed}>
            <section className="panel rounded-2xl p-5">
              <h2 className="text-lg">{t(item.type === "anime" ? "episodes" : "chapters")}</h2>
              <p className="mt-2 font-display text-4xl tabular-nums" data-testid="progress">
                <span key={item.progress} className="unblur inline-block">{item.progress}</span>
                <span className="text-xl text-muted-foreground"> / {item.total || "?"}</span>
              </p>
              <ProgressBar item={item} className="mt-3 h-3" />
              <div className="mt-4 flex gap-2">
                <Button className="flex-1" disabled={!!item.total && item.progress >= item.total} onClick={() => onProgress(1)}>
                  <Plus /> {t(item.type === "anime" ? "nextEpisode" : "nextChapter")}
                </Button>
                <Button variant="secondary" size="icon" aria-label={t("minusOne")} title={t("minusOne")} disabled={!item.progress} onClick={() => onProgress(-1)}>
                  <Minus />
                </Button>
              </div>
            </section>
            <section className="panel space-y-3 rounded-2xl p-5">
              <h2 className="text-lg">{t("status")}</h2>
              <StatusPicker type={item.type} value={item.status} onChange={(status) => onChange(withStatus(item, status))} />
            </section>
            <section className="panel rounded-2xl p-5">
              <h2 className="flex items-baseline justify-between text-lg">
                {t("myScore")} <span className="font-sans text-sm text-muted-foreground">{item.score || t("noScore")}</span>
              </h2>
              <div className="mt-2">
                <ScorePicker value={item.score} onChange={(score) => onChange({ ...item, score })} />
              </div>
            </section>
            {mine.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {mine.map((tag) => (
                  <TagChip key={tag.id} tag={tag} />
                ))}
              </div>
            )}
            <p className="text-xs leading-relaxed text-muted-foreground">{t("dates", { created: date(item.createdAt), updated: date(item.updatedAt) })}</p>
          </aside>
        </div>
      </div>
    </article>
  )
}
