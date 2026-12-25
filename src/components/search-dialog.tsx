import { Check, PencilLine, Search, Star } from "lucide-react"
import { useEffect, useState } from "react"
import { Busy } from "@/components/busy"
import { Cover } from "@/components/cover"
import { ErrorText } from "@/components/proof-form"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { searchTitles, type Media } from "@/lib/anilist"
import { t } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { formatLabel, genreLabel, TYPES, type ItemType } from "@/lib/vault"

export function TypeSwitch({ value, onChange, className }: { value: ItemType; onChange: (type: ItemType) => void; className?: string }) {
  return (
    <div role="group" className={cn("relative grid grid-cols-2 rounded-lg border-2 border-ink bg-card p-1", className)}>
      <span aria-hidden="true" className="absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/2)] rounded-md bg-accent transition-transform duration-300 ease-out" style={{ transform: `translateX(${TYPES.indexOf(value) * 100}%)` }} />
      {TYPES.map((type) => (
        <button
          key={type}
          type="button"
          aria-pressed={value === type}
          onClick={() => onChange(type)}
          className={cn("relative rounded-md px-5 py-1.5 text-sm font-bold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring", value === type ? "text-accent-foreground" : "text-muted-foreground hover:text-foreground")}
        >
          {t(type)}
        </button>
      ))}
    </div>
  )
}

/** Finds a title on AniList. Waits for a pause in typing, and drops answers that arrive too late. */
export function SearchDialog({ type: initial, known, onPick, onManual, onClose }: {
  type: ItemType
  known: Set<string>
  onPick: (media: Media) => void
  onManual: (type: ItemType, title: string) => void
  onClose: () => void
}) {
  const [type, setType] = useState(initial)
  const [query, setQuery] = useState("")
  const [found, setFound] = useState<{ key: string; list: Media[]; error?: string } | null>(null)
  const search = query.trim()
  const key = search.length > 1 ? `${type}:${search}` : ""
  useEffect(() => {
    if (!key) return
    const stop = new AbortController()
    const timer = setTimeout(() => {
      searchTitles(type, search, stop.signal).then(
        (list) => !stop.signal.aborted && setFound({ key, list }),
        (e: Error) => !stop.signal.aborted && setFound({ key, list: [], error: e.message }),
      )
    }, 380)
    return () => {
      clearTimeout(timer)
      stop.abort()
    }
  }, [key, type, search])
  const busy = !!key && found?.key !== key
  const list = key ? (found?.list ?? []) : []
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="top-[4dvh] flex max-h-[92dvh] translate-y-0 flex-col rounded-2xl bg-card sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("addTitle")}</DialogTitle>
          <DialogDescription>{t("findStart")}</DialogDescription>
        </DialogHeader>
        <TypeSwitch value={type} onChange={setType} />
        <div className="relative">
          {busy ? <Busy className="absolute top-1/2 left-3 -translate-y-1/2 scale-75 text-primary" /> : <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />}
          <Input autoFocus value={query} maxLength={120} onChange={(e) => setQuery(e.target.value)} placeholder={t("findHint")} aria-label={t("findHint")} autoComplete="off" className="h-12 pl-11" />
        </div>
        {!busy && key && <ErrorText>{found?.error ?? ""}</ErrorText>}
        <ul className={cn("stagger -mx-2 min-h-0 flex-1 overflow-y-auto transition-opacity", busy && "opacity-50")} data-testid="results">
          {list.map((media) => (
            <li key={media.sourceId}>
              <button onClick={() => onPick(media)} className="flex w-full gap-4 rounded-lg p-2 text-left transition-colors outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
                <Cover src={media.cover} title={media.title} className="w-14 shrink-0 rounded-md border-2 border-ink text-[0]" />
                <span className="min-w-0 flex-1 self-center">
                  <span className="line-clamp-2 leading-snug font-bold">{media.title}</span>
                  <span className="mt-0.5 block truncate text-sm opacity-75">{[formatLabel(media), media.year || null, ...media.genres.slice(0, 2).map(genreLabel)].filter(Boolean).join(" \u00b7 ")}</span>
                  {known.has(`${media.type}${media.sourceId}`) && (
                    <span className="mt-1 flex items-center gap-1 text-xs font-bold text-good">
                      <Check className="size-3.5" /> {t("inLibrary")}
                    </span>
                  )}
                </span>
                {media.rating > 0 && (
                  <span className="flex items-center gap-1 self-center text-sm font-bold tabular-nums">
                    <Star className="size-3.5 fill-sun text-ink" /> {(media.rating / 10).toFixed(1)}
                  </span>
                )}
              </button>
            </li>
          ))}
          {key && !busy && !list.length && !found?.error && <li className="py-8 text-center text-muted-foreground">{t("nothingFound")}</li>}
        </ul>
        <Button variant="ghost" className="self-start" onClick={() => onManual(type, search)}>
          <PencilLine /> {t("addByHand")}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
