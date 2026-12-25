import { useEffect, useState } from "react"
import { Cover } from "@/components/cover"
import { discover, type Media } from "@/lib/anilist"
import { cn } from "@/lib/utils"

const COLUMNS = 5
const ROWS = 5

/**
 * Covers of popular titles behind the entry screens. They are the same for everyone and say nothing about the library,
 * which is still locked. Nothing is requested before the entry checks have passed.
 */
export function Wall({ load, className }: { load: boolean; className?: string }) {
  const [covers, setCovers] = useState<Media[]>([])
  useEffect(() => {
    if (!load) return
    let current = true
    discover("anime").then(
      ({ trending, popular, top }) => {
        const unique = new Map([...trending, ...popular, ...top].filter((m) => m.cover).map((m) => [m.sourceId, m]))
        if (current) setCovers([...unique.values()])
      },
      () => {}, // Offline: the plain tiles stay.
    )
    return () => void (current = false)
  }, [load])
  return (
    <div aria-hidden="true" className={cn("pointer-events-none absolute inset-0 -z-10 overflow-hidden", className)}>
      <div className="absolute inset-y-0 right-0 grid w-full grid-cols-3 gap-2.5 sm:grid-cols-5 lg:w-[72%] lg:gap-4">
        {Array.from({ length: COLUMNS }, (_, c) => (
          <div key={c} className={cn("drift flex flex-col gap-2.5 lg:gap-4", c > 2 && "max-sm:hidden", c % 2 ? "-mt-[42%]" : "-mt-[8%]")} style={{ "--far": c % 2 ? "7%" : "-9%", animationDuration: `${44 + c * 5}s` } as React.CSSProperties}>
            {Array.from({ length: ROWS }, (_, r) => {
              const media = covers.length ? covers[(r * COLUMNS + c) % covers.length] : undefined
              return <Cover key={r} small src={media?.cover ?? ""} title="" className="shrink-0 rounded-xl" />
            })}
          </div>
        ))}
      </div>
      <div className="scrim-entry absolute inset-0" />
    </div>
  )
}
