import { Heart, Plus, Star } from "lucide-react"
import { memo, useEffect, useState } from "react"
import { Cover } from "@/components/cover"
import { ProgressBar, STATUS_ICONS, statusColor } from "@/components/status"
import { Button } from "@/components/ui/button"
import { useWindow } from "@/hooks/use-window"
import { t } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { progressText, statusLabel, type Item } from "@/lib/vault"

export const Poster = memo(function Poster({ item, onOpen, onPlus }: { item: Item; onOpen: (id: string) => void; onPlus?: (item: Item) => void }) {
  const Icon = STATUS_ICONS[item.status]
  const status = t(statusLabel(item.type, item.status))
  return (
    <article className="group relative">
      <button onClick={() => onOpen(item.id)} className="block w-full rounded-lg text-left outline-none focus-visible:ring-3 focus-visible:ring-ring">
        <span className="lift relative block overflow-hidden rounded-lg border-2 border-ink shadow-[3px_4px_0_var(--shadow)]">
          <Cover src={item.cover} title={item.title} />
          <span className="absolute top-2 left-2 grid size-7 place-items-center rounded-full border-2 border-ink bg-card" title={status}>
            <Icon className="size-4" style={{ color: statusColor(item.status) }} aria-label={status} />
          </span>
          {item.score > 0 && (
            <span className="absolute right-0 bottom-0 flex items-center gap-1 rounded-tl-lg border-t-2 border-l-2 border-ink bg-sun px-2 py-0.5 text-sm font-bold text-[#191233]" aria-label={`${t("myScore")}: ${item.score}`}>
              <Star className="size-3 fill-current" /> {item.score}
            </span>
          )}
          {item.favorite && <Heart className="pop absolute bottom-2 left-2 size-5 fill-primary text-ink" strokeWidth={2.5} aria-label={t("favorite")} />}
        </span>
        <span className="mt-2.5 line-clamp-2 h-10 text-sm leading-5 font-bold break-words">{item.title}</span>
        <span className="mt-1.5 flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
          <ProgressBar item={item} className="flex-1" /> {progressText(item)}
        </span>
      </button>
      {onPlus && item.status === "watching" && (
        <Button size="icon-sm" className="absolute top-2 right-2 rounded-full" aria-label={t("plusOne", { title: item.title })} title={t(item.type === "anime" ? "nextEpisode" : "nextChapter")} onClick={() => onPlus(item)}>
          <Plus />
        </Button>
      )}
    </article>
  )
})

const GAP = 20
/** Text under a cover plus the space to the next row. */
const TEXT = 74 + GAP

/** Only the rows on screen are in the page, so thousands of covers cost as little as a dozen. */
export function PosterGrid({ items, fresh, onOpen, onPlus, children }: {
  items: Item[]
  /** Changes when a different list is shown: the grid scrolls up and the covers arrive one by one. */
  fresh: string
  onOpen: (id: string) => void
  onPlus?: (item: Item) => void
  children?: React.ReactNode
}) {
  const [box, setBox] = useState<HTMLDivElement | null>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    if (!box) return
    const measure = () => setWidth(box.clientWidth - parseFloat(getComputedStyle(box).paddingLeft) * 2)
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    return () => observer.disconnect()
  }, [box])
  const columns = Math.max(2, Math.floor((width + GAP) / (164 + GAP)))
  const row = Math.round(((width - GAP * (columns - 1)) / columns) * 1.5 + TEXT)
  const rows = useWindow(box, Math.ceil(items.length / columns), width ? row : 340)
  useEffect(() => {
    if (!box) return
    box.scrollTop = 0
    box.dataset.fresh = ""
    const timer = setTimeout(() => delete box.dataset.fresh, 900)
    return () => {
      clearTimeout(timer)
      delete box.dataset.fresh
    }
  }, [box, fresh])
  return (
    <div ref={setBox} className={cn("group/grid flex-1 overflow-y-auto px-4 pt-2 pb-6 sm:px-6")}>
      {items.length > 0 && width > 0 && (
        <ul
          className="cascade grid"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, columnGap: GAP, gridAutoRows: row, paddingTop: rows.before, paddingBottom: rows.after }}
        >
          {items.slice(rows.first * columns, rows.last * columns).map((item) => (
            <li key={item.id}>
              <Poster item={item} onOpen={onOpen} onPlus={onPlus} />
            </li>
          ))}
        </ul>
      )}
      {!items.length && children}
    </div>
  )
}
