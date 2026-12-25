import { GLYPHS } from "@/lib/glyphs"
import { cn } from "@/lib/utils"

/** The hiragana "tsu", first letter of "tsuzuku" (to be continued). */
export const Logo = ({ className = "size-9" }: { className?: string }) => (
  <span aria-hidden="true" className={cn("grid shrink-0 place-items-center rounded-[27%] bg-primary text-primary-foreground", className)}>
    <svg viewBox={GLYPHS.tsu.box} className="w-[60%]">
      <path d={GLYPHS.tsu.d} fill="currentColor" />
    </svg>
  </span>
)

export const Wordmark = () => (
  <span className="flex items-center gap-3">
    <Logo />
    <span className="font-display text-[1.75rem] leading-none font-bold">Tsuzuku</span>
  </span>
)
