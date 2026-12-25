import { useState } from "react"
import { Cover } from "@/components/cover"
import { t } from "@/lib/i18n"
import { cn } from "@/lib/utils"

/** Which of several featured titles is on stage. It moves on by itself until you choose one. */
export function useDeck<T>(list: T[], idOf: (x: T) => string | number) {
  const [id, setId] = useState<string | number>("")
  const [auto, setAuto] = useState(true)
  const at = Math.max(0, list.findIndex((x) => idOf(x) === id))
  return {
    current: list[at] as T | undefined,
    at,
    auto,
    pick: (i: number) => {
      setAuto(false)
      setId(idOf(list[i]))
    },
    next: () => list.length > 1 && setId(idOf(list[(at + 1) % list.length])),
  }
}

/** Small covers under a hero. The line under the current one fills up, and the next title follows when it is full. */
export function Deck({ covers, at, auto, pick, next }: { covers: { cover: string; title: string }[]; at: number; auto: boolean; pick: (i: number) => void; next: () => void }) {
  if (covers.length < 2) return null
  return (
    <div role="group" aria-label={t("featured")} className="wrap mt-9 flex w-full gap-3 overflow-x-auto pt-1 [scrollbar-width:none]">
      {covers.map(({ cover, title }, i) => (
        <button key={`${cover}${i}`} aria-label={title} title={title} aria-pressed={i === at} onClick={() => pick(i)} className="group w-12 shrink-0 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-14">
          <span className={cn("block overflow-hidden rounded-lg transition-[opacity,translate] duration-400 ease-out", i === at ? "-translate-y-1" : "opacity-50 group-hover:opacity-90")}>
            <Cover small src={cover} title="" />
          </span>
          <span aria-hidden="true" className="mt-1 block h-[3px] overflow-hidden rounded-full bg-foreground/20">
            {i === at && <span key={String(auto)} className={cn("block h-full origin-left rounded-full bg-primary", auto && "autoplay")} onAnimationEnd={next} />}
          </span>
        </button>
      ))}
    </div>
  )
}
