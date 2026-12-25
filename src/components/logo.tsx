import { GLYPHS } from "@/lib/glyphs"
import { cn } from "@/lib/utils"

export function Glyph({ name, className }: { name: keyof typeof GLYPHS; className?: string }) {
  return (
    <svg viewBox={GLYPHS[name].box} className={cn("overflow-visible", className)} aria-hidden="true">
      <path d={GLYPHS[name].d} fill="currentColor" />
    </svg>
  )
}

/** The hiragana "tsu", first letter of "tsuzuku" (to be continued), on a sun. */
export const Logo = ({ className = "size-10" }: { className?: string }) => (
  <span className={cn("grid shrink-0 place-items-center rounded-full border-2 border-ink bg-primary text-primary-foreground", className)}>
    <Glyph name="tsu" className="w-[62%]" />
  </span>
)
