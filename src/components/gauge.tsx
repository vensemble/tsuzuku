import { cn } from "@/lib/utils"

/** A power bar from a fighting game: blocks fill from the left. */
export const Gauge = ({ value, max = 5, className }: { value: number; max?: number; className?: string }) => (
  <div aria-hidden="true" className={cn("flex -skew-x-12 gap-1.5 rounded-md border-2 border-ink bg-card p-1.5 shadow-[4px_5px_0_var(--shadow)]", className)}>
    {Array.from({ length: max }, (_, i) => (
      <span key={i} className="h-7 flex-1 overflow-hidden bg-muted">
        <span className={cn("block h-full origin-left bg-primary transition-transform duration-300 ease-out", i >= value && "scale-x-0")} />
      </span>
    ))}
  </div>
)
