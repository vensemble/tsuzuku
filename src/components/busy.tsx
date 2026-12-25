import { cn } from "@/lib/utils"

/** Three dots that fade in turn: shows work in progress without anything spinning. */
export const Busy = ({ className }: { className?: string }) => (
  <span aria-hidden="true" className={cn("inline-flex items-center gap-1", className)}>
    {[0, 1, 2].map((i) => (
      <span key={i} className="busy-dot size-1.5 rounded-full bg-current" style={{ animationDelay: `${i * 160}ms` }} />
    ))}
  </span>
)
