import { Heart, Plus, Star } from "lucide-react"
import { memo, useEffect, useState } from "react"
import { Cover } from "@/components/cover"
import { STATUS_ICONS, statusColor } from "@/components/status"
import { Button } from "@/components/ui/button"
import { useWindow } from "@/hooks/use-window"
import { t } from "@/lib/i18n"
import { titleOf } from "@/lib/titles"
import { cn } from "@/lib/utils"
import { progressText, statusLabel, type Item } from "@/lib/vault"

export const Poster = memo(function Poster({ item, name, onOpen, onPlus }: { item: Item; name: string; onOpen: (id: string) => void; onPlus?: (item: Item) => void }) {
  const Icon = STATUS_ICONS[item.status]
  const status = t(statusLabel(item.type, item.status))
  const part = item.total ? item.progress / item.total : 0
  return (
    <article className="group relative">
      <button onClick={() => onOpen(item.id)} className="block w-full rounded-xl text-left outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background">
        <span className="relative block overflow-hidden rounded-xl">
          <Cover morphId={item.id} src={item.cover} title={name} imgClass="group-hover:scale-105" />
          <span aria-hidden="true" className="sheen" />
          {item.score > 0 && (
            <span className="absolute top-2 left-2 flex items-center gap-1 rounded-md bg-black/75 px-2 py-0.5 font-semibold text-white" aria-label={`${t("myScore")}: ${item.score}`}>
              <Star className="size-3.5 fill-[#ffc24d] text-[#ffc24d]" /> {item.score}
            </span>
          )}
          <span aria-hidden="true" className={cn("absolute inset-x-0 bottom-0 h-1.5 bg-black/60", !item.total && "hidden")}>
            <span className="block h-full origin-left transition-transform duration-600 ease-out" style={{ background: statusColor(item.status), transform: `scaleX(${part})` }} />
          </span>
        </span>
        <span className="mt-3 line-clamp-2 h-11 leading-[1.375rem] font-bold break-words transition-colors group-hover:text-primary">{name}</span>
        <span className="mt-1 flex h-5 items-center gap-1.5 text-sm text-muted-foreground tabular-nums">
          <Icon className="size-4 shrink-0" style={{ color: statusColor(item.status) }} aria-label={status} />
          <span className="flex-1">{progressText(item)}</span>
          {item.favorite && <Heart className="pop size-4 fill-primary text-primary" aria-label={t("favorite")} />}
        </span>
      </button>
      {onPlus && item.status === "watching" && (
        <Button size="icon" className="absolute top-2 right-2 size-9 shadow-lg shadow-black/40" aria-label={t("plusOne", { title: name })} title={t(item.type === "anime" ? "nextEpisode" : "nextChapter")} onClick={() => onPlus(item)}>
          <Plus className="size-5" />
        </Button>
      )}
    </article>
  )
})

const GAP = 22
/** Text under a cover plus the space to the next row. */
const TEXT = 82 + GAP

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
  const columns = Math.max(2, Math.floor((width + GAP) / (178 + GAP)))
  const row = Math.round(((width - GAP * (columns - 1)) / columns) * 1.5 + TEXT)
  const rows = useWindow(box, Math.ceil(items.length / columns), width ? row : 360)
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
    <div ref={setBox} className="wrap flex-1 overflow-y-auto pt-1 pb-8">
      {items.length > 0 && width > 0 && (
        <ul
          className="cascade grid"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, columnGap: GAP, gridAutoRows: row, paddingTop: rows.before, paddingBottom: rows.after }}
        >
          {items.slice(rows.first * columns, rows.last * columns).map((item) => (
            <li key={item.id}>
              <Poster item={item} name={titleOf(item)} onOpen={onOpen} onPlus={onPlus} />
            </li>
          ))}
        </ul>
      )}
      {!items.length && children}
    </div>
  )
}
